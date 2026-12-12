/**
 * R189: bootstrapMirrorBatch.ts keeps verified artifact admission independent
 * of optional browser mirror writes; accepted offline manifest follows all writes.
 * Tests bootstrap-mirror-readiness.ts; KB r189-bootstrap-mirror-audit.md.
 * R99: deferredChunkMirror.ts separates verified RAM readiness from bounded optional L2 writes.
 * Tests deferred-chunk-mirror.ts; persistence.md. Browser acceptance pending.
 * File: src/world/narcoWorldRepo.ts — Layer 2 persistent repository & Layer 3 streamer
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
 *   - Delegate request generations, demand, retry and LRU to chunkRamCache.ts and sectorPackCache.ts.
 * R97: getStorageStats exposes generation-independent chunk/pack admission counts
 * from streaming/workLeasePool.ts; current resident counts are separate.
 * R98: conditional pack invalidation uses the exact source object; a delayed
 * integrity rejection cannot withdraw a newer same-key pack.
 * R100: expose readonly verified native search records to the title destination catalogue.
 * R99: map inspection uses bounded warm prefetch without replacing actor demand;
 * optional mirror and inspection work counters expose separate admission.
 * Destination reservation is a bounded RAM lease, not active geometry; spawnPreparation.ts consumer via earthSceneScript.ts.
 *   - Inspection is read-only; preload does not modify active demand.
 * Layer: L2 artifact coordination; L3 transient cache composition. Units: WGS84 degrees, bytes, ms.
 * Consumers: src/planet/narcoChunk3dManager.ts, earthSceneScript.ts and Atlas/HUD.
 * Public: narcoWorldRepo singleton, initialization, staged demand/preload, query and flush APIs.
 * R105: stageActiveChunksAround exposes a reserved ready snapshot and one-use
 * demand commit to narcoChunk3dManager.ts; no early actor demand replacement.
 * Tests chunk-replacement-transaction.ts and chunk-inspection-demand.ts.
 * Tests: tests/chunk-ram-cache.ts; knowledge persistence.md; CHANGELOG.md (0.1.12-alpha).
 * Status: implemented, validation pending. Pending IO can finish, but stale publication is rejected.
 * Dependencies:
 *   - `./worldRegistryTypes.ts`, `./narcoIndexedDb.ts`,
 *     `./narcoRepoStorage.ts`, `./narcoElevationGrid.ts`, `./narcoSearchIndex.ts`.
 * Invariants:
 *   - Zero external geographical URLs anywhere in this module.
 *   - Deterministic chunk addressing by WGS84 `(lat, lon)`.
 * Limitations:
 *   - Regions outside Belize use NARCO's persistent global planetary baseline.
 */

import {BootstrapMirrorBatch} from './bootstrapMirrorBatch.ts';
import {DeferredChunkMirror} from './deferredChunkMirror.ts';
import {
  narcoElevationGrid,
  parseNarcoElevationBinary,
} from './narcoElevationGrid.ts';
import {narcoHydrology} from './narcoHydrology.ts';
import {ChunkRamCache,type ChunkLoadFailure,type ChunkDemandStage} from './chunkRamCache.ts';
import {SectorPackCache} from './sectorPackCache.ts';
import {ChunkInspectionView,type InspectionWorkStats} from './streaming/chunkInspectionView.ts';
import type {WorkLeaseStats} from './streaming/workLeasePool.ts';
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
  private readonly ramChunks = new ChunkRamCache(MAX_LAYER3_RAM_CHUNKS);
  private readonly packCache = new SectorPackCache(12);
  // At most four map reads, leaving 18 available read slots for two 3x3
  // required neighborhoods when admitted; this does not preempt old required IO.
  private readonly inspection = new ChunkInspectionView(this.ramChunks,4,18);
  // Optional mirrors cannot consume read slots or retain unlimited pending payloads.
  private readonly mirror = new DeferredChunkMirror(12);
  private initPromise: Promise<void> | null = null;
  private listeners = new Set<() => void>();
  private lastFlushCount = 0;

  init(): Promise<void> {
    if (!this.initPromise) {
      // Never swallow an initialization error and expose a partial world as ready.
      // A transient network or storage failure must not poison future attempts.
      this.initPromise = this.bootstrap().catch(error=>{this.initPromise=null;throw error;});
    }
    return this.initPromise;
  }

  subscribe(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private emit(): void {
    // One diagnostic/UI subscriber must not invalidate verified world data.
    for (const cb of this.listeners){try{cb();}catch(error){console.error('World repository subscriber failed',error);}}
  }

  private async bootstrap(): Promise<void> {
    // Stage every required artifact before publishing a coherent world snapshot.
    let manifest: NarcoWorldManifest | null = null;
    // Read the offline fallback concurrently with the authoritative manifest.
    const previousRead = this.idb.get<NarcoWorldManifest>('manifests', 'root_manifest');
    try {
      const res = await fetch('/narco-world/manifest.json', {cache: 'no-cache'});
      if (res.ok) manifest = await res.json() as NarcoWorldManifest;
    } catch {
      // The last accepted manifest remains available for offline startup.
    }
    const previous=await previousRead;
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
      // Only a fully verified and decoded candidate may dispatch its mirrors.
      const mirrors=new BootstrapMirrorBatch(6);
      try {
        const [overview, search, national, city, albedo, relief] = await Promise.all([
          loadCachedJson<NarcoOverviewData>(this.idb, 'manifests', key('belize_overview'), base + a.overviewVectors.file, version, a.overviewVectors.sha256, mirrors.stage),
          loadCachedJson<NarcoSearchEntry[]>(this.idb, 'search_index', key('belize_search'), base + a.searchIndex.file, version, a.searchIndex.sha256, mirrors.stage),
          loadCachedBinary(this.idb, key('belize_dem_national'), base + a.nationalElevation.file, version, a.nationalElevation.sha256, mirrors.stage),
          loadCachedBinary(this.idb, key('belize_dem_city'), base + a.cityInsetElevation.file, version, a.cityInsetElevation.sha256, mirrors.stage),
          loadCachedRaster(this.idb, key('belize_albedo'), base + a.bakedAlbedo.file, version, a.bakedAlbedo.sha256, mirrors.stage),
          loadCachedRaster(this.idb, key('belize_relief'), base + a.bakedRelief.file, version, a.bakedRelief.sha256, mirrors.stage),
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
        // Runtime readiness requires every verified artifact, not an optional
        // mirror transaction. The durable fallback pointer still advances last.
        mirrors.schedule(()=>this.idb.put('manifests', {key:'root_manifest', buildId:version, byteSize:JSON.stringify(candidate).length, storedAt:Date.now(), payload:candidate}));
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

  /** Reserve the prospective physical neighborhood, preserving published RAM
   * demand until the mesh/collision owner explicitly commits its staged plan. */
  stageActiveChunksAround(lat:number,lon:number,radiusCells=1):ChunkDemandStage&{readonly chunks:readonly NarcoChunkData[]}{
    const ids=this.getNeighborhoodChunkIds(lat,lon,radiusCells);
    const stage=this.ramChunks.stageDemand(ids);
    try{
      const chunks:NarcoChunkData[]=[];
      // Snapshot ready records; missing records may finish for a future frame.
      // Reads start under the candidate reservation, not an early active demand.
      for(const id of ids){
        const data=this.ramChunks.peek(id);
        if(data)chunks.push(data);
        else void this.ensureChunkLoaded(id);
      }
      return {...stage,chunks};
    }catch(error){stage.release();throw error;}
  }

  /** Map views can warm missing detail without replacing physical actor demand. */
  getInspectionChunksAround(lat:number,lon:number,radiusCells=1):NarcoChunkData[]{
    return this.inspection.collect(this.getNeighborhoodChunkIds(lat,lon,radiusCells),(id,retained)=>this.ensureChunkLoaded(id,retained));
  }

  /** No detailed GPU world is active; retain only inactive warm records. */
  releaseActiveDemand():void{this.ramChunks.setDemand([]);}

  /** Protect destination records during async preparation, independently of current render demand. */
  reserveSpawnChunks(ids:readonly string[]):()=>void{return this.ramChunks.reserve(ids);}

  /** Preload a verified record without changing the player's active demand. */
  ensureChunkLoaded(chunkId:string,retainedDuringAdmission?:ReadonlySet<string>):Promise<NarcoChunkData|null>{
    const reg=this.belizeRegion,manifest=this.manifest;
    if(!reg||!manifest||!reg.chunks[chunkId])return Promise.resolve(null);
    return this.ramChunks.load(chunkId,async current=>{
      const requireCurrent=()=>{if(!current())throw Error('Chunk request invalidated: '+chunkId);};
      requireCurrent();
      const entry=reg.chunks[chunkId];
      const cached=await this.idb.get<NarcoChunkData>('baseline_chunks',chunkId);
      requireCurrent();
      if(cached&&cached.buildId===manifest.buildId&&cached.sha256===entry.sha256&&cached.payload?.id===chunkId&&await verifyJsonPayload(cached.payload,entry.sha256)){
        requireCurrent();
        return {data:cached.payload,source:'indexeddb'};
      }
      requireCurrent();
      let data:NarcoChunkData|null=null;
      let sourcePack:Record<string,NarcoChunkData>|null=null;
      if(entry.pack){
        // A pack is a transport container, not an integrity authority.
        const pack=await this.packCache.get(entry.pack,async()=>{
          const res=await fetch(reg.artifacts.basePath+'chunk_packs/'+entry.pack+'.json',{signal:AbortSignal.timeout(12000)});
          return res.ok?await res.json() as Record<string,NarcoChunkData>:null;
        });
        requireCurrent();
        data=pack?.[chunkId]??null;
        // Retain identity only when the pack actually supplied this record.
        if(data)sourcePack=pack;
      }
      if(!data){
        const res=await fetch(reg.artifacts.basePath+'chunks/'+chunkId+'.json',{signal:AbortSignal.timeout(12000)});
        requireCurrent();
        if(!res.ok)throw Error('Chunk HTTP '+res.status+': '+chunkId);
        data=await res.json() as NarcoChunkData;
      }
      requireCurrent();
      const verified=data.id===chunkId&&await verifyJsonPayload(data,entry.sha256);
      requireCurrent();
      if(!verified){
        // Never retry against the same corrupted parsed transport container.
        if(entry.pack&&sourcePack)this.packCache.invalidate(entry.pack,sourcePack);
        throw Error('Chunk integrity failure: '+chunkId);
      }
      requireCurrent();
      // Verified RAM residency must not wait for the optional persistent mirror.
      // Capture immutable verified data; defer serialization and IDB transaction.
      const verifiedData=data;
      this.mirror.schedule(current,()=>this.idb.put('baseline_chunks',{
        key:chunkId,buildId:manifest.buildId,sha256:entry.sha256,
        byteSize:new TextEncoder().encode(JSON.stringify(verifiedData)).byteLength,
        storedAt:Date.now(),payload:verifiedData,
      }),reason=>console.warn('Verified chunk mirror omitted or failed: '+chunkId,reason));
      return {data,source:'narco-repo'};
    },data=>narcoHydrology.ingestChunk(data),failure=>console.warn('Chunk load failed; retry cooldown',failure),()=>this.emit(),retainedDuringAdmission);
  }

  /** Read the last load failure without initiating a request. */
  getChunkLoadFailure(id:string):ChunkLoadFailure|undefined{return this.ramChunks.getFailure(id);}

  flushLayer3RamCache():number{
    // Invalidate both request generations; old network completions cannot
    // publish RAM, hydrology or notifications. Permanent IndexedDB is untouched.
    const count=this.ramChunks.flush();
    this.packCache.flush();
    this.lastFlushCount=count;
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
    parsedPackCount:number;
    chunkWork:WorkLeaseStats;
    packWork:WorkLeaseStats;
    mirrorWork:WorkLeaseStats;
    inspectionWork:InspectionWorkStats;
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
      parsedPackCount:this.packCache.size,
      chunkWork:this.ramChunks.getWorkStats(),
      packWork:this.packCache.getWorkStats(),
      mirrorWork:this.mirror.getWorkStats(),
      inspectionWork:this.inspection.getWorkStats(),
      lastFlushCount: this.lastFlushCount,
    };
  }

  /** Read-only reference to the verified native index; no loading, copy or demand mutation. */
  getNativeDestinationIndex(): readonly NarcoSearchEntry[] { return this.searchIndex; }

  searchInternal(query: string, limit = 10): NarcoSearchEntry[] {
    return searchInternalIndex(this.searchIndex, query, limit);
  }

  queryActiveStreet(lat: number, lon: number): ActiveStreetMatch | null {
    // Remote map inspection is read-only: never displace player demand or
    // start requests just to answer a HUD/Atlas proximity query.
    const chunks=this.getNeighborhoodChunkIds(lat,lon,1).map(id=>this.ramChunks.peek(id)).filter((c):c is NarcoChunkData=>c!==null);
    return findNearestStreetInChunks(chunks,lat,lon);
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
