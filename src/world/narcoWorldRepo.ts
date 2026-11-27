/**
 * NARCO System B — Layer 2 Persistent World Repository & Layer 3 Streamer
 *
 * Purpose:
 *   Coordinates loading, IndexedDB hydration, integrity verification, and
 *   Layer 3 RAM working-cache streaming of NARCO's permanently constructed
 *   world packages from same-origin `/narco-world/`.
 * Responsibilities:
 *   - Load and persist `manifest.json`, `overview_vectors.json`,
 *     `search_index.json`, binary elevation grids, and baked albedo/relief PNGs.
 *   - Stream deterministic Belize spatial chunks (`bz_r{row}_c{col}`) into a
 *     bounded Layer 3 RAM cache while tracking explicit `RuntimeMemoryState`.
 *   - Guarantee that flushing Layer 3 RAM never deletes Layer 2 data.
 * Dependencies:
 *   - `./worldRegistryTypes.ts`, `./narcoIndexedDb.ts`,
 *     `./narcoRepoStorage.ts`, `./narcoElevationGrid.ts`, `./narcoSearchIndex.ts`.
 * Invariants:
 *   - Zero external geographical URLs anywhere in this module.
 *   - Deterministic chunk addressing by WGS84 `(lat, lon)`.
 * Limitations:
 *   - Regions outside Belize use NARCO's persistent global planetary baseline.
 */

import {
  narcoElevationGrid,
  parseNarcoElevationBinary,
} from './narcoElevationGrid.ts';
import {narcoHydrology} from './narcoHydrology.ts';
import {verifyJsonPayload} from './artifactIntegrity.ts';
import {NarcoIndexedDb, type IndexedDbStats} from './narcoIndexedDb.ts';
import {
  hydrateRegionChunksToIdb,
  loadCachedBinary,
  loadCachedJson,
  loadCachedRaster,
  verifySampledChunksInIdb,
  type IntegrityReport,
} from './narcoRepoStorage.ts';
import {
  findNearestStreetInChunks,
  reverseInspectCoordinate,
  searchInternalIndex,
  type ActiveStreetMatch,
  type InternalInspectResult,
} from './narcoSearchIndex.ts';
import type {
  ChunkRuntimeRecord,
  NarcoChunkData,
  NarcoOverviewData,
  NarcoRegionRegistryEntry,
  NarcoSearchEntry,
  NarcoWorldManifest,
  RuntimeMemoryState,
} from './worldRegistryTypes.ts';

const MAX_LAYER3_RAM_CHUNKS = 36;

class NarcoWorldRepo {
  private readonly idb = new NarcoIndexedDb();
  private manifest: NarcoWorldManifest | null = null;
  private belizeRegion: NarcoRegionRegistryEntry | null = null;
  private overview: NarcoOverviewData | null = null;
  private searchIndex: NarcoSearchEntry[] = [];
  private albedoImage: HTMLImageElement | null = null;
  private reliefImage: HTMLImageElement | null = null;
  private ramChunks = new Map<string, ChunkRuntimeRecord>();
  private inFlightChunks = new Map<string, Promise<NarcoChunkData | null>>();
  private packCache = new Map<string, Record<string, NarcoChunkData>>();
  private inFlightPacks = new Map<string, Promise<Record<string, NarcoChunkData> | null>>();
  private initPromise: Promise<void> | null = null;
  private listeners = new Set<() => void>();
  private lastFlushCount = 0;

  init(): Promise<void> {
    if (!this.initPromise) {
      // Never swallow an initialization error and expose a partial world as ready.
      this.initPromise = this.bootstrap();
    }
    return this.initPromise;
  }

  subscribe(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private emit(): void {
    for (const cb of this.listeners) cb();
  }

  private async bootstrap(): Promise<void> {
    // Stage every required artifact before publishing a coherent world snapshot.
    let manifest: NarcoWorldManifest | null = null;
    const previous = await this.idb.get<NarcoWorldManifest>('manifests', 'root_manifest');
    try {
      const res = await fetch('/narco-world/manifest.json', {cache: 'no-cache'});
      if (res.ok) manifest = await res.json() as NarcoWorldManifest;
    } catch {
      // The last accepted manifest remains available for offline startup.
    }
    const candidates = [manifest, previous?.payload].filter((m): m is NarcoWorldManifest => Boolean(m && typeof m.buildId === 'string' && Array.isArray(m.regions)));
    const tried = new Set<string>();
    let failure: unknown = new Error('No world manifest available.');
    for (const candidate of candidates) {
      if (tried.has(candidate.buildId)) continue;
      tried.add(candidate.buildId);
      const reg = candidate.regions.find(r => r.geographicalCoverage.iso3 === 'BLZ');
      if (!reg || reg.constructionStatus !== 'READY') continue;
      const base = reg.artifacts.basePath;
      const a = reg.artifacts;
      const version = candidate.buildId;
      const key = (name: string) => version + ':' + name;
      try {
        const [overview, search, national, city, albedo, relief] = await Promise.all([
          loadCachedJson<NarcoOverviewData>(this.idb, 'manifests', key('belize_overview'), base + a.overviewVectors.file, version, a.overviewVectors.sha256),
          loadCachedJson<NarcoSearchEntry[]>(this.idb, 'search_index', key('belize_search'), base + a.searchIndex.file, version, a.searchIndex.sha256),
          loadCachedBinary(this.idb, key('belize_dem_national'), base + a.nationalElevation.file, version, a.nationalElevation.sha256),
          loadCachedBinary(this.idb, key('belize_dem_city'), base + a.cityInsetElevation.file, version, a.cityInsetElevation.sha256),
          loadCachedRaster(this.idb, key('belize_albedo'), base + a.bakedAlbedo.file, version, a.bakedAlbedo.sha256),
          loadCachedRaster(this.idb, key('belize_relief'), base + a.bakedRelief.file, version, a.bakedRelief.sha256),
        ]);
        const nationalGrid = national && parseNarcoElevationBinary('belize_national', national);
        const cityGrid = city && parseNarcoElevationBinary('belize_city', city);
        if (!overview || !search || !nationalGrid || !cityGrid || !albedo || !relief) throw new Error('Required world artifact missing or invalid: ' + version);
        narcoElevationGrid.setNationalGrid(nationalGrid);
        narcoElevationGrid.setCityInsetGrid(cityGrid);
        narcoHydrology.ingestOverview(overview);
        this.overview = overview;
        this.searchIndex = search;
        this.albedoImage = albedo;
        this.reliefImage = relief;
        this.manifest = candidate;
        this.belizeRegion = reg;
        // Only the fully loaded version becomes the last accepted manifest.
        await this.idb.put('manifests', {key:'root_manifest', buildId:version, byteSize:JSON.stringify(candidate).length, storedAt:Date.now(), payload:candidate});
        this.emit();
        return;
      } catch (err) {
        failure = err;
      }
    }
    throw failure;
  }

  getManifest(): NarcoWorldManifest | null {
    return this.manifest;
  }

  getBelizeRegion(): NarcoRegionRegistryEntry | null {
    return this.belizeRegion;
  }

  getOverview(): NarcoOverviewData | null {
    return this.overview;
  }

  getBakedRaster(kind: 'albedo' | 'relief'): HTMLImageElement | null {
    return kind === 'albedo' ? this.albedoImage : this.reliefImage;
  }

  isInsideBelize(lat: number, lon: number): boolean {
    const b = this.belizeRegion?.geographicalCoverage.bounds;
    if (!b) return false;
    return lat >= b.minLat && lat <= b.maxLat && lon >= b.minLon && lon <= b.maxLon;
  }

  getChunkIdForLatLon(lat: number, lon: number): string | null {
    const reg = this.belizeRegion;
    if (!reg) return null;
    const {bounds, chunkSizeDeg} = reg.geographicalCoverage;
    if (lat < bounds.minLat || lat > bounds.maxLat || lon < bounds.minLon || lon > bounds.maxLon) {
      return null;
    }
    const row = Math.floor((lat - bounds.minLat) / chunkSizeDeg);
    const col = Math.floor((lon - bounds.minLon) / chunkSizeDeg);
    const id = `bz_r${row}_c${col}`;
    return reg.chunks[id] ? id : null;
  }

  getNeighborhoodChunkIds(lat: number, lon: number, radiusCells = 1): string[] {
    const reg = this.belizeRegion;
    if (!reg) return [];
    const {bounds, chunkSizeDeg} = reg.geographicalCoverage;
    if (
      lat < bounds.minLat - chunkSizeDeg ||
      lat > bounds.maxLat + chunkSizeDeg ||
      lon < bounds.minLon - chunkSizeDeg ||
      lon > bounds.maxLon + chunkSizeDeg
    ) {
      return [];
    }
    const centerRow = Math.floor((lat - bounds.minLat) / chunkSizeDeg);
    const centerCol = Math.floor((lon - bounds.minLon) / chunkSizeDeg);
    const ids: string[] = [];
    for (let dr = -radiusCells; dr <= radiusCells; dr++) {
      for (let dc = -radiusCells; dc <= radiusCells; dc++) {
        const id = `bz_r${centerRow + dr}_c${centerCol + dc}`;
        if (reg.chunks[id]) ids.push(id);
      }
    }
    return ids;
  }

  getActiveChunksAround(lat: number, lon: number, radiusCells = 1): NarcoChunkData[] {
    const ids = this.getNeighborhoodChunkIds(lat, lon, radiusCells);
    const activeSet = new Set(ids);
    const result: NarcoChunkData[] = [];

    for (const [id, rec] of this.ramChunks) {
      if (rec.data) rec.memoryState = activeSet.has(id) ? 'ACTIVE' : 'INACTIVE';
    }

    for (const id of ids) {
      const cached = this.ramChunks.get(id);
      if (cached?.data) {
        cached.lastUsedMs = performance.now();
        cached.memoryState = 'ACTIVE';
        result.push(cached.data);
      } else {
        void this.ensureChunkLoaded(id);
      }
    }
    return result;
  }

  async ensureChunkLoaded(chunkId: string): Promise<NarcoChunkData | null> {
    const existing = this.ramChunks.get(chunkId);
    if (existing?.data) {
      existing.lastUsedMs = performance.now();
      return existing.data;
    }
    const inflight = this.inFlightChunks.get(chunkId);
    if (inflight) return inflight;

    const reg = this.belizeRegion;
    const manifest = this.manifest;
    if (!reg || !manifest || !reg.chunks[chunkId]) return null;

    const record: ChunkRuntimeRecord = {
      id: chunkId,
      memoryState: 'LOADING',
      data: null,
      lastUsedMs: performance.now(),
      source: 'none',
    };
    this.ramChunks.set(chunkId, record);

    const promise = (async () => {
      try {
        const entry = reg.chunks[chunkId];
        const cached = await this.idb.get<NarcoChunkData>('baseline_chunks', chunkId);
        if (cached && cached.buildId === manifest.buildId && cached.sha256 === entry.sha256 && cached.payload?.id === chunkId && await verifyJsonPayload(cached.payload, entry.sha256)) {
          narcoHydrology.ingestChunk(cached.payload);
          record.data = cached.payload;
          record.memoryState = 'ACTIVE';
          record.source = 'indexeddb';
          record.lastUsedMs = performance.now();
          this.enforceLayer3Cap();
          this.emit();
          return cached.payload;
        }

        let data: NarcoChunkData | null = null;
        let byteLen = entry.bytes ?? 0;
        if (entry.pack) {
          const packData = await this.fetchSectorPack(reg.artifacts.basePath, entry.pack);
          data = packData?.[chunkId] ?? null;
          if (data) byteLen = JSON.stringify(data).length;
        }
        if (!data) {
          const res = await fetch(`${reg.artifacts.basePath}chunks/${chunkId}.json`);
          if (!res.ok) {
            this.ramChunks.delete(chunkId);
            return null;
          }
          const text = await res.text();
          byteLen = text.length;
          data = JSON.parse(text) as NarcoChunkData;
        }
        // A sector pack is only a transport container; validate the individual record.
        if (data.id !== chunkId || !await verifyJsonPayload(data, entry.sha256)) throw new Error('Chunk integrity failure: ' + chunkId);
        narcoHydrology.ingestChunk(data);
        await this.idb.put('baseline_chunks', {
          key: chunkId,
          buildId: manifest.buildId,
          sha256: entry.sha256,
          byteSize: byteLen,
          storedAt: Date.now(),
          payload: data,
        });
        record.data = data;
        record.memoryState = 'ACTIVE';
        record.source = 'narco-repo';
        record.lastUsedMs = performance.now();
        this.enforceLayer3Cap();
        this.emit();
        return data;
      } catch {
        this.ramChunks.delete(chunkId);
        return null;
      } finally {
        this.inFlightChunks.delete(chunkId);
      }
    })();

    this.inFlightChunks.set(chunkId, promise);
    return promise;
  }

  private async fetchSectorPack(
    basePath: string,
    packId: string
  ): Promise<Record<string, NarcoChunkData> | null> {
    const cached = this.packCache.get(packId);
    if (cached) return cached;
    const pending = this.inFlightPacks.get(packId);
    if (pending) return pending;
    const req = (async () => {
      try {
        const res = await fetch(`${basePath}chunk_packs/${packId}.json`);
        if (!res.ok) return null;
        const parsed = (await res.json()) as Record<string, NarcoChunkData>;
        if (this.packCache.size > 12) {
          const oldest = this.packCache.keys().next().value;
          if (oldest) this.packCache.delete(oldest);
        }
        this.packCache.set(packId, parsed);
        return parsed;
      } catch {
        return null;
      } finally {
        this.inFlightPacks.delete(packId);
      }
    })();
    this.inFlightPacks.set(packId, req);
    return req;
  }

  private enforceLayer3Cap(): void {
    if (this.ramChunks.size <= MAX_LAYER3_RAM_CHUNKS) return;
    const victims = [...this.ramChunks.values()]
      .filter((r) => r.memoryState === 'INACTIVE')
      .sort((a, b) => a.lastUsedMs - b.lastUsedMs);

    while (this.ramChunks.size > MAX_LAYER3_RAM_CHUNKS && victims.length > 0) {
      const victim = victims.shift()!;
      victim.memoryState = 'UNLOADING';
      this.ramChunks.delete(victim.id);
    }
  }

  flushLayer3RamCache(): number {
    const count = this.ramChunks.size;
    this.ramChunks.clear();
    this.lastFlushCount = count;
    this.emit();
    return count;
  }

  async hydrateAllBelizeToIndexedDb(
    onProgress?: (done: number, total: number) => void
  ): Promise<{hydrated: number; total: number}> {
    await this.init();
    if (!this.belizeRegion || !this.manifest) return {hydrated: 0, total: 0};
    const res = await hydrateRegionChunksToIdb(
      this.idb,
      this.manifest,
      this.belizeRegion,
      onProgress
    );
    this.emit();
    return res;
  }

  async validatePersistedIntegrity(): Promise<IntegrityReport> {
    await this.init();
    const reg = this.belizeRegion;
    const manifest = this.manifest;
    if (!reg || !manifest) {
      return {
        manifestValid: false,
        buildId: 'unavailable',
        elevationLoaded: false,
        rastersLoaded: false,
        verifiedChunks: 0,
        mismatchedChunks: 0,
        notes: 'Manifest not loaded.',
      };
    }

    const {verifiedChunks, mismatchedChunks} = await verifySampledChunksInIdb(
      this.idb,
      reg,
      [...this.ramChunks.keys()]
    );

    return {
      manifestValid: reg.constructionStatus === 'READY',
      buildId: manifest.buildId,
      elevationLoaded: narcoElevationGrid.isLoaded(),
      rastersLoaded: Boolean(this.albedoImage && this.reliefImage),
      verifiedChunks,
      mismatchedChunks,
      notes:
        mismatchedChunks > 0 ? `${mismatchedChunks} chunk checksum mismatch(es) detected.`
          : verifiedChunks > 0 ? `${verifiedChunks} sampled chunk checksums verified; full region not verified.`
          : 'No persisted chunk checksum verified.',
    };
  }

  async getStorageStats(): Promise<{
    idb: IndexedDbStats;
    ramCounts: Record<RuntimeMemoryState, number>;
    ramTotal: number;
    lastFlushCount: number;
  }> {
    const idb = await this.idb.getStats();
    const ramCounts: Record<RuntimeMemoryState, number> = {
      UNLOADED: Math.max(0, (this.belizeRegion?.counts.chunks ?? 0) - this.ramChunks.size),
      LOADING: 0,
      ACTIVE: 0,
      INACTIVE: 0,
      UNLOADING: 0,
    };
    for (const rec of this.ramChunks.values()) ramCounts[rec.memoryState]++;
    return {
      idb,
      ramCounts,
      ramTotal: this.ramChunks.size,
      lastFlushCount: this.lastFlushCount,
    };
  }

  searchInternal(query: string, limit = 10): NarcoSearchEntry[] {
    return searchInternalIndex(this.searchIndex, query, limit);
  }

  queryActiveStreet(lat: number, lon: number): ActiveStreetMatch | null {
    return findNearestStreetInChunks(this.getActiveChunksAround(lat, lon, 1), lat, lon);
  }

  reverseInspectInternal(lat: number, lon: number): InternalInspectResult {
    return reverseInspectCoordinate(
      this.searchIndex,
      this.queryActiveStreet(lat, lon),
      this.isInsideBelize(lat, lon),
      this.getChunkIdForLatLon(lat, lon),
      lat,
      lon
    );
  }
}

export const narcoWorldRepo = new NarcoWorldRepo();
export type {ActiveStreetMatch, IntegrityReport, InternalInspectResult};
