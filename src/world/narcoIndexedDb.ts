/**
 * File: src/world/narcoIndexedDb.ts — Layer 2 browser IndexedDB mirror
 *
 * Purpose:
 *   Persists NARCO's immutable world manifest, Belize spatial chunks, binary
 *   elevation grids, overview vectors, internal search index, and baked
 *   regional rasters locally in IndexedDB (`narco_world_repo_v1`) so revisits
 *   and reloads operate with zero latency and zero external requests.
 * Responsibilities:
 *   - Maintain strict isolation between imported baseline world stores
 *     (`baseline_chunks`, `elevation_grids`, `baked_rasters`, `manifests`) and
 *     the reserved `gameplay_overlays` store for future phases.
 *   - Provide typed async read/write/count/byte-size inspection methods.
 *   - Degrade gracefully if IndexedDB is unavailable or blocked; aborted transactions settle.
 * Consumers: narcoWorldRepo.ts, narcoRepoStorage.ts, artifactIntegrity.ts.
 * Public: NarcoIndexedDb, PersistedRecord, IndexedDbStats, sha256HexBrowser.
 * Units: bytes, milliseconds; lifecycle: one cached connection, close on version change.
 * No deletion on L3 flush. Knowledge persistence.md; CHANGELOG.md (0.1.12-alpha).
 * Status: implemented; blocked/abort browser behavior not yet independently verified.
 * Dependencies:
 *   - Browser `indexedDB` API only.
 * Invariants:
 *   - Flushing Layer 3 RAM cache NEVER deletes any store in this database.
 *   - Keyed by deterministic geographic IDs (`bz_r{row}_c{col}`) and artifact IDs.
 * Limitations:
 *   - Browser quota limits apply; Belize complete package fits comfortably
 *     within standard IndexedDB storage allowances (< 35 MB).
 */

const DB_NAME = 'narco_world_repo_v1';
const DB_VERSION = 1;

export type NarcoStoreName =
  | 'manifests'
  | 'region_states'
  | 'baseline_chunks'
  | 'gameplay_overlays'
  | 'elevation_grids'
  | 'search_index'
  | 'baked_rasters';

const ALL_STORES: NarcoStoreName[] = [
  'manifests',
  'region_states',
  'baseline_chunks',
  'gameplay_overlays',
  'elevation_grids',
  'search_index',
  'baked_rasters',
];

export interface PersistedRecord<T = unknown> {
  key: string;
  buildId: string;
  sha256?: string;
  byteSize: number;
  storedAt: number;
  payload: T;
}

export interface IndexedDbStats {
  available: boolean;
  persistedChunkCount: number;
  persistedElevationCount: number;
  persistedRasterCount: number;
  gameplayOverlayCount: number;
  estimatedBytes: number;
}

export class NarcoIndexedDb {
  private dbPromise: Promise<IDBDatabase | null> | null = null;

  private open(): Promise<IDBDatabase | null> {
    if (this.dbPromise) return this.dbPromise;
    if (typeof indexedDB === 'undefined') {
      this.dbPromise = Promise.resolve(null);
      return this.dbPromise;
    }

    this.dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          for (const store of ALL_STORES) {
            if (!db.objectStoreNames.contains(store)) {
              db.createObjectStore(store, {keyPath: 'key'});
            }
          }
        };
        let blocked=false;
        // A separate tab holding an old schema must not block all startup.
        req.onblocked=()=>{blocked=true;console.warn('World IndexedDB upgrade blocked; using verified network artifacts');resolve(null);};
        req.onsuccess = () => {
          const db=req.result;
          if(blocked){db.close();return;}
          db.onversionchange=()=>{db.close();this.dbPromise=null;};
          resolve(db);
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    return this.dbPromise;
  }

  async get<T>(
    storeName: NarcoStoreName,
    key: string
  ): Promise<PersistedRecord<T> | null> {
    const db = await this.open();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).get(key);
        req.onsuccess = () =>
          resolve((req.result as PersistedRecord<T> | undefined) ?? null);
        req.onerror = () => resolve(null);
        tx.onabort=()=>resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  async put<T>(
    storeName: NarcoStoreName,
    record: PersistedRecord<T>
  ): Promise<boolean> {
    const db = await this.open();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).put(record);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        tx.onabort=()=>resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  async count(storeName: NarcoStoreName): Promise<number> {
    const db = await this.open();
    if (!db) return 0;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).count();
        req.onsuccess = () => resolve(req.result ?? 0);
        req.onerror = () => resolve(0);
        tx.onabort=()=>resolve(0);
      } catch {
        resolve(0);
      }
    });
  }

  async sumBytes(storeName: NarcoStoreName): Promise<number> {
    const db = await this.open();
    if (!db) return 0;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).openCursor();
        let total = 0;
        req.onsuccess = () => {
          const cursor = req.result;
          if (cursor) {
            const val = cursor.value as PersistedRecord;
            total += val?.byteSize ?? 0;
            cursor.continue();
          } else {
            resolve(total);
          }
        };
        req.onerror = () => resolve(total);
        tx.onabort=()=>resolve(total);
      } catch {
        resolve(0);
      }
    });
  }

  async getStats(): Promise<IndexedDbStats> {
    const db = await this.open();
    if (!db) {
      return {
        available: false,
        persistedChunkCount: 0,
        persistedElevationCount: 0,
        persistedRasterCount: 0,
        gameplayOverlayCount: 0,
        estimatedBytes: 0,
      };
    }

    const [
      persistedChunkCount,
      persistedElevationCount,
      persistedRasterCount,
      gameplayOverlayCount,
      chunkBytes,
      elevBytes,
      rasterBytes,
      searchBytes,
      manifestBytes,
    ] = await Promise.all([
      this.count('baseline_chunks'),
      this.count('elevation_grids'),
      this.count('baked_rasters'),
      this.count('gameplay_overlays'),
      this.sumBytes('baseline_chunks'),
      this.sumBytes('elevation_grids'),
      this.sumBytes('baked_rasters'),
      this.sumBytes('search_index'),
      this.sumBytes('manifests'),
    ]);

    return {
      available: true,
      persistedChunkCount,
      persistedElevationCount,
      persistedRasterCount,
      gameplayOverlayCount,
      estimatedBytes:
        chunkBytes + elevBytes + rasterBytes + searchBytes + manifestBytes,
    };
  }
}

export async function sha256HexBrowser(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return '';
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  const bytes = new Uint8Array(digest);
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}
