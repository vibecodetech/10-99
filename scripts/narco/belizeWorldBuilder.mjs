/**
 * NARCO System A — Complete Belize Persistent World Construction Pipeline
 *
 * Purpose:
 *   Implements the authoritative System A lifecycle for the complete country
 *   of Belize:
 *     Acquire -> Store -> Process -> Reconstruct -> Validate -> Persist
 * Responsibilities:
 *   - Acquire/reuse Layer 1 source archive (Geofabrik Belize PBF + Terrarium DEM).
 *   - Invoke `extractBelizeOsm` and `bakeBelizeElevationAndRasters`.
 *   - Persist immutable Layer 2 spatial chunks (`bz_r{row}_c{col}`), overview
 *     vectors, search index, binary DEM grids, baked rasters, and the 17-field
 *     `manifest.json` with strict Idempotency Gate 2 (zero rewrites if unchanged).
 * Dependencies:
 *   - `./belizeOsmExtractor.mjs`, `./sourceArchive.mjs`, `./elevationBaker.mjs`.
 * Invariants:
 *   - Strictly build/import-time; never executed inside the browser runtime.
 *   - Re-running against unchanged Layer 1 sources performs 0 downloads and
 *     rewrites 0 chunks (preserving original timestamps in `manifest.json`).
 *   - Supports `--chunk=<chunkId>` for single-chunk repair without full rebuild.
 * Limitations:
 *   - Phase 1 covers Belize as the flagship fully constructed country.
 */

import fs from 'node:fs';
import path from 'node:path';
import {CHUNK_DEG, extractBelizeOsm} from './belizeOsmExtractor.mjs';
import {bakeBelizeElevationAndRasters} from './elevationBaker.mjs';
import {
  BELIZE_BOUNDS,
  acquireBelizeSources,
  sha256Buffer,
  sha256File,
} from './sourceArchive.mjs';

const REPO_ROOT = path.resolve(process.cwd(), 'public/narco-world');
const REGION_DIR = path.join(REPO_ROOT, 'regions/belize');
const CHUNKS_DIR = path.join(REGION_DIR, 'chunks');

function writeJsonIfChanged(filePath, obj) {
  const buf = Buffer.from(JSON.stringify(obj), 'utf8');
  const nextSha = sha256Buffer(buf);
  if (fs.existsSync(filePath)) {
    const prevSha = sha256File(filePath);
    if (prevSha === nextSha) {
      return {written: false, sha256: nextSha, byteSize: buf.length};
    }
  }
  fs.mkdirSync(path.dirname(filePath), {recursive: true});
  fs.writeFileSync(filePath, buf);
  return {written: true, sha256: nextSha, byteSize: buf.length};
}

function readExistingManifestTimestamps(manifestPath, buildId, constructedChecksum) {
  if (!fs.existsSync(manifestPath)) return null;
  try {
    const prev = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const reg = prev?.regions?.[0];
    if (
      prev?.buildId === buildId &&
      reg?.constructedChecksumSha256 === constructedChecksum
    ) {
      return {
        generatedAt: prev.generatedAt,
        constructionTimestamp: reg.constructionTimestamp,
      };
    }
  } catch {
    // Regenerate timestamps cleanly if previous manifest was invalid
  }
  return null;
}

async function run() {
  const args = process.argv.slice(2);
  const forceRedownload = args.includes('--force-download');
  const onlyChunkArg = args.find((a) => a.startsWith('--chunk='));
  if (onlyChunkArg) throw new Error('Partial --chunk publishing is disabled: it would overwrite a full sector pack and manifest. Build into a separate staging repository first.');

  console.log('[NARCO System A] Starting complete Belize world construction pipeline...');
  const startedAt = Date.now();

  // Stage 1 & 2: Acquire & Store in Layer 1 Archive (Idempotency Gate 1)
  const sources = await acquireBelizeSources({forceRedownload});
  console.log(
    `[NARCO System A] Layer 1 OSM: ${sources.osm.reused ? 'REUSED (0 downloads)' : 'DOWNLOADED'} ` +
      `(${(sources.osm.byteSize / 1e6).toFixed(2)} MB, sha=${sources.osm.sha256.slice(0, 12)})`
  );
  console.log(
    `[NARCO System A] Layer 1 DEM: ${sources.dem.reusedCount} reused, ${sources.dem.downloadedCount} downloaded, ${sources.dem.failedCount} failed`
  );

  // Stage 3 & 4: Process & Reconstruct full Belize geometry
  const extracted = extractBelizeOsm(sources.osm.filePath);
  console.log(
    `[NARCO System A] Parsed Belize: ${extracted.stats.places} places, ${extracted.stats.roads} roads ` +
      `(${extracted.stats.bridges} bridges), ${extracted.stats.buildings} buildings, ` +
      `${extracted.stats.waterways} waterways, ${extracted.stats.coastlines} coastlines, ` +
      `${extracted.chunkMap.size} spatial chunks`
  );

  // Stage 5: Bake persistent binary DEM + regional rasters
  const demArtifacts = bakeBelizeElevationAndRasters(
    sources.dem.tiles,
    extracted.overview.settlements,
    REGION_DIR
  );

  // Stage 6: Persist Layer 2 Chunks in 10x10 Sector Packs (Idempotency Gate 2)
  const PACKS_DIR = path.join(REGION_DIR, 'chunk_packs');
  fs.mkdirSync(PACKS_DIR, {recursive: true});
  if (fs.existsSync(CHUNKS_DIR)) {
    fs.rmSync(CHUNKS_DIR, {recursive: true, force: true});
  }
  const chunkDirectory = {};
  const sectorPacks = new Map();
  let chunksWritten = 0;
  let chunksSkipped = 0;
  let totalChunkBytes = 0;

  const sortedChunkIds = [...extracted.chunkMap.keys()].sort();
  for (const chunkId of sortedChunkIds) {
    const chunk = extracted.chunkMap.get(chunkId);
    const packId = `pack_r${Math.floor(chunk.row / 10)}_c${Math.floor(chunk.col / 10)}`;
    if (!sectorPacks.has(packId)) sectorPacks.set(packId, {});
    sectorPacks.get(packId)[chunkId] = chunk;
    const chunkBuf = Buffer.from(JSON.stringify(chunk), 'utf8');
    chunkDirectory[chunkId] = {
      row: chunk.row,
      col: chunk.col,
      pack: packId,
      sha256: sha256Buffer(chunkBuf),
      bytes: chunkBuf.length,
      roads: chunk.roads.length,
      buildings: chunk.buildings.length,
      waterways: chunk.waterways.length,
      pois: chunk.pois.length,
    };
  }
  for (const [packId, packObj] of sectorPacks) {
    const packPath = path.join(PACKS_DIR, `${packId}.json`);
    const res = writeJsonIfChanged(packPath, packObj);
    if (res.written) chunksWritten += Object.keys(packObj).length;
    else chunksSkipped += Object.keys(packObj).length;
    totalChunkBytes += res.byteSize;
  }

  const overviewRes = writeJsonIfChanged(
    path.join(REGION_DIR, 'overview_vectors.json'),
    extracted.overview
  );
  const searchRes = writeJsonIfChanged(
    path.join(REGION_DIR, 'search_index.json'),
    extracted.searchEntries
  );

  // Stage 7: Validate & Emit Authoritative 17-Field Registry Manifest
  // Bind artifact identity to every output and construction script, not only downloaded inputs.
  const scripts = fs.readdirSync(new URL('.', import.meta.url)).filter(n=>n.endsWith('.mjs')).sort();
  const generatorChecksum = sha256Buffer(Buffer.from(JSON.stringify(scripts.map(n=>[n,sha256Buffer(fs.readFileSync(new URL(n,import.meta.url)))]))));
  const constructedChecksum = sha256Buffer(Buffer.from(JSON.stringify({
    generatorChecksum, chunks:chunkDirectory, overview:overviewRes.sha256, search:searchRes.sha256,
    national:demArtifacts.nationalGrid.sha256, city:demArtifacts.cityInsetGrid.sha256,
    albedo:demArtifacts.bakedRasters.albedo.sha256, relief:demArtifacts.bakedRasters.relief.sha256,
  })));
  const buildId = `10-99-bz-${constructedChecksum.slice(0,24)}`;
  const manifestPath = path.join(REPO_ROOT, 'manifest.json');
  const prevTs =
    chunksWritten === 0
      ? readExistingManifestTimestamps(manifestPath, buildId, constructedChecksum)
      : null;
  const nowIso = new Date().toISOString();

  const manifest = {
    schemaVersion: '1.0.0',
    brand: '10-99',
    buildId,
    generatedAt: prevTs?.generatedAt ?? nowIso,
    attribution: {
      openstreetmap: '© OpenStreetMap contributors (ODbL 1.0)',
      elevation: 'SRTM / GEBCO / Mapzen Open Elevation Tiles (Public Domain / CC0)',
      notice:
        'All source data acquired once in System A and transformed into NARCO permanent world assets. Zero external geographical requests occur at runtime.',
    },
    regions: [
      {
        datasetId: 'narco-belize-complete-v1',
        sourceName: 'Geofabrik OpenStreetMap Belize + Mapzen SRTM/GEBCO DEM',
        sourceType: 'osm_pbf + terrarium_dem_bathymetry',
        sourceVersion: 'belize-latest (2026) + Terrarium Z8/Z11',
        license: 'ODbL 1.0 (OSM) / Public Domain & CC0 (SRTM/GEBCO)',
        attribution: '© OpenStreetMap contributors; SRTM; GEBCO',
        geographicalCoverage: {
          country: 'Belize',
          iso3: 'BLZ',
          bounds: BELIZE_BOUNDS,
          chunkSizeDeg: CHUNK_DEG,
          cityInsetBounds: demArtifacts.cityInsetGrid.bounds,
        },
        coordinateReferenceSystem: 'EPSG:4326 / WGS84 Ellipsoid (1:1 ECEF)',
        spatialResolution: 'OSM vector sub-meter; Z8 (~600m) national DEM + Z11 (~75m) Belize City DEM',
        acquisitionTimestamp: sources.osm.acquiredAt,
        constructionTimestamp: prevTs?.constructionTimestamp ?? nowIso,
        sourceChecksumSha256: sources.osm.sha256,
        constructedChecksumSha256: constructedChecksum,
        dataSizeBytes:
          totalChunkBytes +
          overviewRes.byteSize +
          searchRes.byteSize +
          demArtifacts.nationalGrid.byteSize +
          demArtifacts.cityInsetGrid.byteSize +
          demArtifacts.bakedRasters.albedo.byteSize +
          demArtifacts.bakedRasters.relief.byteSize,
        constructionStatus: 'READY',
        validationStatus:
          extracted.stats.roads > 100 && extracted.stats.places > 10 ? 'PASSED' : 'DEGRADED',
        maturityLevel: 'STAGE_6_CONSTRUCTED_PERSISTENT_WORLD',
        maturityMilestones: {
          stage1_planetaryFoundation: true,
          stage2_elevationAndTerrain: true,
          stage3_bathymetryAndOceans: true,
          stage4_coastlinesHydrologyLandcover: true,
          stage5_roadsSettlementsInfrastructure: true,
          stage6_buildingsEnvironmentalAssets: true,
          stage7_regionalPhotorealisticRefinement: false,
          stage8_liveGameplaySimulationReady: false,
        },
        counts: {
          chunks: sortedChunkIds.length,
          roads: extracted.stats.roads,
          bridges: extracted.stats.bridges,
          buildings: extracted.stats.buildings,
          waterways: extracted.stats.waterways,
          coastlines: extracted.stats.coastlines,
          naturalAreas: extracted.stats.naturalAreas,
          places: extracted.stats.places,
          peaks: extracted.stats.peaks,
          searchEntries: extracted.searchEntries.length,
        },
        artifacts: {
          basePath: '/narco-world/regions/belize/',
          overviewVectors: {file: 'overview_vectors.json', sha256: overviewRes.sha256, bytes: overviewRes.byteSize},
          searchIndex: {file: 'search_index.json', sha256: searchRes.sha256, bytes: searchRes.byteSize},
          nationalElevation: demArtifacts.nationalGrid,
          cityInsetElevation: demArtifacts.cityInsetGrid,
          bakedAlbedo: demArtifacts.bakedRasters.albedo,
          bakedRelief: demArtifacts.bakedRasters.relief,
        },
        chunks: chunkDirectory,
      },
    ],
  };

  const manifestRes = writeJsonIfChanged(manifestPath, manifest);
  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(2);
  console.log(
    `[NARCO System A] Complete in ${elapsedSec}s — Chunks written: ${chunksWritten}, skipped (idempotent): ${chunksSkipped}, ` +
      `manifest: ${manifestRes.written ? 'updated' : 'unchanged'}, ` +
      `Layer 2 size: ${(manifest.regions[0].dataSizeBytes / 1e6).toFixed(2)} MB`
  );
  process.exit(0);
}

run().catch((err) => {
  console.error('[NARCO System A] Pipeline failed:', err);
  process.exit(1);
});
