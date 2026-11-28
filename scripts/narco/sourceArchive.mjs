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
 *     all of Belize (Z8) and Belize City coastal inset (Z11).
 * Dependencies:
 *   - Node.js built-ins (`node:fs`, `node:path`, `node:crypto`, global `fetch`).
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
  try {
    return JSON.parse(fs.readFileSync(ARCHIVE_INDEX_PATH, 'utf8'));
  } catch {
    return {schemaVersion: '1.0.0', entries: {}};
  }
}

function saveArchiveIndex(index) {
  fs.mkdirSync(ARCHIVE_DIR, {recursive: true});
  fs.writeFileSync(ARCHIVE_INDEX_PATH, JSON.stringify(index, null, 2) + '\n');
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

async function downloadFile(url, destPath, timeoutMs = 45000) {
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
    fs.mkdirSync(path.dirname(destPath), {recursive: true});
    fs.writeFileSync(destPath, buf);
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
  const fullPath = path.join(ARCHIVE_DIR, relPath);
  const existing = index.entries[key];

  if (!forceRedownload && fs.existsSync(fullPath)) {
    const actualSha = sha256File(fullPath);
    const stat = fs.statSync(fullPath);
    if (stat.size > 0 && (!existing || existing.sha256 === actualSha)) {
      if (!existing) {
        index.entries[key] = {
          sourceUrl: url,
          relPath,
          sha256: actualSha,
          byteSize: stat.size,
          acquiredAt: new Date().toISOString(),
        };
      }
      return {
        filePath: fullPath,
        sha256: actualSha,
        byteSize: stat.size,
        reused: true,
        downloaded: false,
        sourceUrl: url,
        acquiredAt: index.entries[key].acquiredAt,
      };
    }
  }

  const buf = await downloadFile(url, fullPath);
  const sha256 = sha256Buffer(buf);
  const acquiredAt = new Date().toISOString();
  index.entries[key] = {
    sourceUrl: url,
    relPath,
    sha256,
    byteSize: buf.length,
    acquiredAt,
  };
  return {
    filePath: fullPath,
    sha256,
    byteSize: buf.length,
    reused: false,
    downloaded: true,
    sourceUrl: url,
    acquiredAt,
  };
}

/**
 * Acquires (or reuses from Layer 1 archive) all authorized source datasets
 * required to construct the complete country of Belize.
 */
export async function acquireBelizeSources({forceRedownload = false} = {}) {
  fs.mkdirSync(ARCHIVE_DIR, {recursive: true});
  const index = loadArchiveIndex();

  const osmResult = await ensureArchivedFile(
    'belize_osm_pbf',
    GEOFABRIK_BELIZE_URL,
    'osm/belize-latest.osm.pbf',
    forceRedownload,
    index
  );

  // National coverage at Z8 (~600m/px) + Belize City coastal inset at Z11 (~75m/px)
  const nationalTiles = listTilesForBounds(BELIZE_BOUNDS, 8);
  const cityTiles = listTilesForBounds(BELIZE_CITY_INSET_BOUNDS, 11);
  const allTiles = [...nationalTiles, ...cityTiles];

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
