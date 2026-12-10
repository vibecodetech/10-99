/**
 * NARCO System A — Layer 1 Source Archive Manager
 *
 * Purpose:
 *   Acquires authorized geographical source datasets ONCE during System A world
 *   construction and stores them durably in `narco-source-archive/` with
 *   SHA-256 checksums and provenance metadata.
 * Responsibilities:
 *   - Enforce Idempotency Gate 1: check local Layer 1 archive + SHA-256 before
 *     issuing any external HTTP request.
 *   - Acquire Geofabrik Belize `.osm.pbf` extract (ODbL).
 *   - Acquire open Mapzen/AWS Terrarium SRTM + GEBCO elevation tiles covering
 *     all of Belize (Z8) and Belize City coastal inset (Z13 delivered samples).
 *     Actual native measurement resolution is separate from tile zoom.
 *   - Preserve every refreshed source byte revision and prior index metadata.
 *     Verify indexed legacy bytes; never silently adopt or overwrite unknown
 *     files. One-tile halo supports cross-boundary interpolation.
 * Dependencies:
 *   - Node.js built-ins (`node:fs`, `node:path`, `node:crypto`, global `fetch`).
 *   - sourceArchiveSnapshot.mjs, catalogueArtifactBytes.mjs and elevationDetailPolicy.mjs; consumers
 *     belizeWorldBuilder.mjs and elevationBaker.mjs. Tests terrain-source-detail.mjs.
 *     Local verified catalogue PBF can bypass OSM download; exact bytes
 *     rechecked by bounded regular-file descriptor hash, user provenance retained, DEM acquisition still mandatory.
 *     R149: returned source pathname is not a persistent descriptor lease.
 *     Knowledge world-reconstruction.md; staged, no release version change.
 * Invariants:
 *   - Never invoked at runtime (System B); strictly build/import-time only.
 *   - Re-running System A with valid archived sources performs ZERO downloads.
 * Limitations:
 *   - Requires outbound HTTPS only on initial acquisition when archive files are
 *     absent; if offline during acquisition, reports honest acquisition status.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {archivePath,verifySourceSnapshot,storeSourceSnapshot,recordSourceRevision} from './sourceArchiveSnapshot.mjs';
import {verifyArtifactFile} from './catalogueArtifactBytes.mjs';
import {NATIONAL_TERRARIUM_ZOOM,CITY_TERRARIUM_ZOOM,withTileHalo} from './elevationDetailPolicy.mjs';

export const BELIZE_BOUNDS = {
  minLat: 15.70,
  maxLat: 18.60,
  minLon: -89.35,
  maxLon: -87.35,
};

export const BELIZE_CITY_INSET_BOUNDS = {
  minLat: 17.44,
  maxLat: 17.56,
  minLon: -88.26,
  maxLon: -88.14,
};

export const ARCHIVE_DIR = path.resolve(process.cwd(), 'narco-source-archive');
const ARCHIVE_INDEX_PATH = path.join(ARCHIVE_DIR, 'archive_index.json');

const GEOFABRIK_BELIZE_URL =
  'https://download.geofabrik.de/central-america/belize-latest.osm.pbf';
const TERRARIUM_BASE_URL =
  'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';

export function sha256Buffer(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

export function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function loadArchiveIndex() {
  if (!fs.existsSync(ARCHIVE_INDEX_PATH)) {
    return {schemaVersion: '1.0.0', entries: {}};
  }
  // A damaged index is a provenance failure, not an empty archive.
  const index=JSON.parse(fs.readFileSync(ARCHIVE_INDEX_PATH,'utf8'));
  if(index.schemaVersion!=='1.0.0'||!index.entries||typeof index.entries!=='object'||Array.isArray(index.entries))throw Error('Invalid source archive index');
  return index;
}

function saveArchiveIndex(index) {
  fs.mkdirSync(ARCHIVE_DIR, {recursive: true});
  // Atomic index replacement cannot erase immutable prior source objects.
  const temp=ARCHIVE_INDEX_PATH+'.'+crypto.randomUUID()+'.tmp';
  try{
    fs.writeFileSync(temp,JSON.stringify(index,null,2)+'\n',{flag:'wx'});
    fs.renameSync(temp,ARCHIVE_INDEX_PATH);
  }finally{if(fs.existsSync(temp))fs.unlinkSync(temp);}
}

export function latLonToSlippyTile(lat, lon, zoom) {
  const n = 2 ** zoom;
  const x = Math.floor(((lon + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n
  );
  return {
    x: Math.max(0, Math.min(n - 1, x)),
    y: Math.max(0, Math.min(n - 1, y)),
  };
}

export function listTilesForBounds(bounds, zoom) {
  const nw = latLonToSlippyTile(bounds.maxLat, bounds.minLon, zoom);
  const se = latLonToSlippyTile(bounds.minLat, bounds.maxLon, zoom);
  const tiles = [];
  for (let x = nw.x; x <= se.x; x++) {
    for (let y = nw.y; y <= se.y; y++) {
      tiles.push({z: zoom, x, y});
    }
  }
  return tiles;
}

async function downloadFile(url, timeoutMs = 45000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'NARCO-WorldBuilder/1.0 (Persistent-Earth-Pipeline)',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} downloading ${url}`);
    }
    const arrayBuf = await res.arrayBuffer();
    const buf = Buffer.from(arrayBuf);
    // Publication is delegated to the immutable source object archive.
    if(!buf.length)throw Error('Empty source download '+url);
    return buf;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Ensures a Layer 1 archived file exists and matches its recorded SHA-256.
 * Returns `{filePath, sha256, byteSize, reused, downloaded, sourceUrl, acquiredAt}`.
 */
async function ensureArchivedFile(key, url, relPath, forceRedownload, index) {
  const existing=index.entries[key];
  if(existing){
    // Validate prior bytes even before refresh; never erase a corrupt archive.
    const filePath=verifySourceSnapshot(ARCHIVE_DIR,existing,url);
    if(!forceRedownload)return {...existing,filePath,reused:true,downloaded:false};
  }else if(fs.existsSync(archivePath(ARCHIVE_DIR,relPath))){
    throw Error('Unindexed legacy source requires provenance review: '+relPath);
  }
  const bytes=await downloadFile(url);
  const extension=relPath.endsWith('.osm.pbf')?'.osm.pbf':'.png';
  const snapshot=storeSourceSnapshot(ARCHIVE_DIR,bytes,extension);
  const current=recordSourceRevision(index,key,{sourceUrl:url,relPath:snapshot.relPath,sha256:snapshot.sha256,byteSize:snapshot.byteSize,acquiredAt:new Date().toISOString()});
  // Identical bytes retain the original acquisition identity and timestamp.
  const filePath=verifySourceSnapshot(ARCHIVE_DIR,current,url);
  return {...current,filePath,reused:false,downloaded:true};
}

/**
 * Acquires (or reuses from Layer 1 archive) all authorized source datasets
 * required to construct the complete country of Belize.
 */
export async function acquireBelizeSources({forceRedownload = false,localOsm=null} = {}) {
  fs.mkdirSync(ARCHIVE_DIR, {recursive: true});
  const index = loadArchiveIndex();

  // The catalogue reader verified its immutable PBF and all table records.
  // Recheck exact bytes before use; never rewrite the provider archive index
  // with a user-supplied source falsely attributed to a network download.
  if(localOsm){
    if(forceRedownload||typeof localOsm.filePath!=='string'||!localOsm.filePath||!Number.isSafeInteger(localOsm.byteSize)||localOsm.byteSize<=0)throw Error('Invalid pinned local OSM source');
    // Pin the actual descriptor, not a stat/read pair that can follow a substituted path.
    const sourcePath=path.resolve(localOsm.filePath);
    verifyArtifactFile(path.dirname(sourcePath),{file:path.basename(sourcePath),bytes:localOsm.byteSize,sha256:localOsm.sha256});
  }
  const osmResult = localOsm?{...localOsm,reused:true,downloaded:false}:await ensureArchivedFile(
    'belize_osm_pbf',
    GEOFABRIK_BELIZE_URL,
    'osm/belize-latest.osm.pbf',
    forceRedownload,
    index
  );

  // Deliver city samples below nominal 30m source spacing without claiming
  // finer native terrain accuracy. Halo supplies actual adjacent pixels.
  const nationalTiles=withTileHalo(listTilesForBounds(BELIZE_BOUNDS,NATIONAL_TERRARIUM_ZOOM));
  const cityTiles=withTileHalo(listTilesForBounds(BELIZE_CITY_INSET_BOUNDS,CITY_TERRARIUM_ZOOM));
  const allTiles=[...nationalTiles,...cityTiles];

  const demTiles = [];
  let demDownloaded = 0;
  let demReused = 0;
  let demFailed = 0;

  for (const tile of allTiles) {
    const key = `terrarium_${tile.z}_${tile.x}_${tile.y}`;
    const url = `${TERRARIUM_BASE_URL}/${tile.z}/${tile.x}/${tile.y}.png`;
    const relPath = `dem/terrarium_${tile.z}_${tile.x}_${tile.y}.png`;
    try {
      const res = await ensureArchivedFile(key, url, relPath, forceRedownload, index);
      if (res.downloaded) demDownloaded++;
      else demReused++;
      demTiles.push({...tile, ...res});
    } catch (err) {
      demFailed++;
      console.warn(`[System A] DEM tile ${tile.z}/${tile.x}/${tile.y} failed: ${err.message}`);
    }
  }

  saveArchiveIndex(index);

  const demCombinedSha = sha256Buffer(
    Buffer.from(demTiles.map((t) => `${t.z}/${t.x}/${t.y}:${t.sha256}`).join('\n'))
  );

  return {
    osm: osmResult,
    dem: {
      tiles: demTiles,
      totalCount: allTiles.length,
      downloadedCount: demDownloaded,
      reusedCount: demReused,
      failedCount: demFailed,
      combinedSha256: demCombinedSha,
      acquiredAt: demTiles[0]?.acquiredAt ?? new Date().toISOString(),
    },
  };
}
