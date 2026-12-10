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
 *   - Requires a separate --staging-dir; partial chunk publication is disabled.
 *   - Optional --native-ground-review binds complete reviewed native assets
 *     to the exact extracted chunk, OSM archive and DEM archive before writes.
 * Depends also on reviewedGroundAdmission.mjs; tests civil-reviewed-ground.ts.
 * No automatic approval or surveyed-world claim from compiled asset metadata.
 * Catalogue route uses catalogueConstructionOptions.mjs and readNativeConstructionSource.mjs;
 * requires --native-source-catalogue-sha256 from a separately retained receipt.
 * R147 tests catalogue-construction-options.mjs; r147-catalogue-pin-audit.md.
 * Verified local PBF remains a source input;
 * DEM acquisition remains mandatory. No catalogue or generated game assets
 * are promoted here. Existing embedded runtime arrays remain a scalability debt.
 * Limitations: phase 1 covers Belize, actual physical maturity unverified.
 */

import fs from 'node:fs';
import path from 'node:path';
import {CHUNK_DEG, extractBelizeOsm} from './belizeOsmExtractor.mjs';
import {parseCatalogueConstructionOptions} from './catalogueConstructionOptions.mjs';
import {bakeBelizeElevationAndRasters} from './elevationBaker.mjs';
import {attachReviewedGround,assertStagingGroundReviewInventory,groundSha} from './reviewedGroundAdmission.mjs';
import {
  BELIZE_BOUNDS,
  acquireBelizeSources,
  sha256Buffer,
  sha256File,
} from './sourceArchive.mjs';

// Candidate source imports must remain separate from the published L2 tree.
const LIVE_ROOT=path.resolve(process.cwd(),'public/narco-world');
const STAGING_ARG=process.argv.slice(2).find(arg=>arg.startsWith('--staging-dir='));
const REPO_ROOT=STAGING_ARG?path.resolve(STAGING_ARG.slice('--staging-dir='.length)):LIVE_ROOT;
const REGION_DIR = path.join(REPO_ROOT, 'regions/belize');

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
        acquisitionTimestamp:reg.acquisitionTimestamp,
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
  // This batch introduces evidence not yet consumed by every runtime planner.
  // Construct in a separately reviewed staging directory, never publish here.
  const inside=(a,b)=>a===b||a.startsWith(b+path.sep);
  const archive=path.resolve(process.cwd(),'narco-source-archive');
  const stagingBase=path.resolve(process.cwd(),'.10-99-staging');
  if(!STAGING_ARG||!STAGING_ARG.slice('--staging-dir='.length)||!REPO_ROOT.startsWith(stagingBase+path.sep)||inside(REPO_ROOT,LIVE_ROOT)||inside(LIVE_ROOT,REPO_ROOT)||inside(REPO_ROOT,archive)||inside(archive,REPO_ROOT))throw Error('Use --staging-dir=.10-99-staging/<candidate>; published world and L1 archive are protected');
  // A lexical scratch path cannot redirect writes to live data by symlink.
  let current=process.cwd();
  for(const part of path.relative(current,REPO_ROOT).split(path.sep)){
    current=path.join(current,part);
    try{if(fs.lstatSync(current).isSymbolicLink())throw Error('Staging symlink: '+current);}
    catch(error){if(error.code!=='ENOENT')throw error;}
  }
  const onlyChunkArg = args.find((a) => a.startsWith('--chunk='));
  if (onlyChunkArg) throw new Error('Partial --chunk publishing is disabled: it would overwrite a full sector pack and manifest. Build into a separate staging repository first.');

  console.log('[NARCO System A] Starting complete Belize world construction pipeline...');
  const startedAt = Date.now();

  // A verified local catalogue is an alternative to decoding downloaded PBF.
  // Retain source identity without falsely labeling user-supplied bytes as a download.
  const catalogueOptions=parseCatalogueConstructionOptions(args);
  const catalogue=catalogueOptions?await (await import('./readNativeConstructionSource.mjs')).readNativeConstructionSource(catalogueOptions.root,null,catalogueOptions.expectedManifestSha256):null;
  // Stage 1 & 2: Acquire or reuse immutable inputs.
  const sources = await acquireBelizeSources({forceRedownload,...(catalogue?{localOsm:catalogue.osm}: {})});
  console.log(
    `[NARCO System A] Layer 1 OSM: ${sources.osm.reused ? 'REUSED (0 downloads)' : 'DOWNLOADED'} ` +
      `(${(sources.osm.byteSize / 1e6).toFixed(2)} MB, sha=${sources.osm.sha256.slice(0, 12)})`
  );
  console.log(
    `[NARCO System A] Layer 1 DEM: ${sources.dem.reusedCount} reused, ${sources.dem.downloadedCount} downloaded, ${sources.dem.failedCount} failed`
  );

  // Do not bake fabricated elevation or silently claim complete coverage.
  if(sources.dem.failedCount!==0||sources.dem.tiles.length!==sources.dem.totalCount)throw Error('Incomplete required elevation source acquisition');

  // Stage 3 & 4: Process & Reconstruct full Belize geometry
  const extracted = catalogue?.extracted??extractBelizeOsm(sources.osm.filePath);
  // Explicit reviewed asset admission, never inferred from raw map evidence.
  // Validate the entire review before baking or persisting candidate artifacts.
  const reviews=args.filter(a=>a.startsWith('--native-ground-review='));
  if(reviews.length>1||reviews.some(a=>!a.slice('--native-ground-review='.length)))throw Error('Invalid native ground review argument');
  if(reviews.length){
    const bundle=JSON.parse(fs.readFileSync(reviews[0].slice('--native-ground-review='.length),'utf8'));
    const count=attachReviewedGround(extracted.chunkMap,bundle,sources.osm.sha256,sources.dem.combinedSha256);
    console.log('[10-99] Source-bound native ground reviews attached: '+count+'; actual legacy coverage and visual acceptance remain pending');
  }
  // An omitted review argument must not erase a previous reviewed candidate.
  const previousManifest=path.join(REPO_ROOT,'manifest.json');
  if(fs.existsSync(previousManifest))assertStagingGroundReviewInventory(JSON.parse(fs.readFileSync(previousManifest,'utf8')),extracted.chunkMap,sources.osm.sha256,sources.dem.combinedSha256);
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
  // Existing loose chunks, if any, are retained. New manifest owns only
  // the freshly constructed pack records; no permanent data deletion.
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
      civilFeatures: chunk.civilFeatures.length,
      siteFeatures:chunk.siteFeatures.length,
      ...(chunk.nativeGroundAssembly?{nativeGroundSha256:groundSha(chunk.nativeGroundAssembly)}:{}),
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
    generatorChecksum, sources:{osm:sources.osm.sha256,dem:sources.dem.combinedSha256,...(catalogue?{catalogue:catalogue.manifestSha256}:{})}, chunks:chunkDirectory, overview:overviewRes.sha256, search:searchRes.sha256,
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
        sourceName: catalogue?'User-supplied OpenStreetMap Belize PBF + Mapzen SRTM/GEBCO DEM':'Geofabrik OpenStreetMap Belize + Mapzen SRTM/GEBCO DEM',
        sourceType: 'osm_pbf + terrarium_dem_bathymetry',
        sourceVersion: catalogue?'Verified local catalogue '+catalogue.manifestSha256+' + Terrarium Z8/Z13':'Geofabrik source checksum + Terrarium Z8/Z13',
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
        spatialResolution: 'Native OSM coordinate precision (not measured accuracy); Z8 national and Z13 city delivered DEM samples; nominal global SRTM input ~30m, local accuracy unverified',
        acquisitionTimestamp: catalogue?(prevTs?.acquisitionTimestamp??nowIso):sources.osm.acquiredAt,
        constructionTimestamp: prevTs?.constructionTimestamp ?? nowIso,
        sourceChecksumSha256: sources.osm.sha256,
        demSourceChecksumSha256:sources.dem.combinedSha256,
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
        // Source catalogue admission is not physical reconstruction acceptance.
        validationStatus: catalogue?'DEGRADED':extracted.stats.roads > 100 && extracted.stats.places > 10 ? 'PASSED' : 'DEGRADED',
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
          civilSourceRecords: extracted.stats.civilSourceRecords,
          civilIncompleteRecords: extracted.stats.civilIncompleteRecords,
          civilUnlocatedRecords: extracted.stats.civilUnlocatedRecords,
          roadPartialWays: extracted.stats.roadPartialWays,
          siteSourceRecords:extracted.stats.siteSourceRecords,
          siteIncompleteRecords:extracted.stats.siteIncompleteRecords,
          siteUnlocatedRecords:extracted.stats.siteUnlocatedRecords,
          buildingIncompleteOutlines:extracted.stats.buildingIncompleteOutlines,
          naturalIncompleteAreas:extracted.stats.naturalIncompleteAreas,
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
