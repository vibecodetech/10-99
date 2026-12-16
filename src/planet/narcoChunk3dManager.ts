/**
 * R247 lazy waterway diagnostics consume the candidate's exact owner set. See r247-surface-precision-audit.md.
 * src/planet/narcoChunk3dManager.ts — Owns architectureStream.ts lifecycle and paired chunkGpuCandidate.ts publication for localEnvironment.ts.
 * R221 implemented locally. Reject duplicate prepared door owners before
 * attachment via ./buildingDoorRuntime.ts. Ownership decision, test evidence
 * and pending changelog in artifacts/r221-door-audit.md.
 * Implemented R211. See tests/architecture-stream.ts, r211-map.md, r211-release-audit.md and CHANGELOG.md.
 * File: src/planet/narcoChunk3dManager.ts — L3 detailed physical residency controller.
 * Purpose: reconcile the ready 3x3 regional neighborhood and retain synchronized
 * rendered chunk groups, indexed colliders, doors, debug overlays and revision state.
 * Responsibilities: plan topology/feature ownership, stage replacement bundles,
 * publish prepared physical indexes and door instances, rebase floating origin,
 * retire superseded resources, expose support and occupancy/inspection queries.
 * Non-responsibilities: building/road geometry authoring, source acquisition/admission,
 * permanent world persistence, GPU upload completion, surveyed accuracy.
 * Depends on ../world/narcoWorldRepo.ts (ready immutable source demand),
 * ../world/worldRegistryTypes.ts, ../geospatial/geospatialPipeline.ts,
 * ../geodesy/floatingOrigin.ts, ../geodesy/localWgs84Metric.ts, ../types.ts,
 * ./chunkGpuCandidate.ts, ./chunkGpuResources.ts, ./chunkCorridorTopology.ts,
 * ./residentCorridorCache.ts, ./chunkResidencyPlan.ts, ./chunkRoadOwnership.ts,
 * ./residentAssetSignature.ts (exact split local/shared context identity),
 * ./residentCivilEvidence.ts, ./residentRoadBuildingContext.ts, ./constructionElevationMemo.ts,
 * ./constructionElevationTrace.ts, ./chunkDebugOverlayBuilder.ts,
 * ./chunkGeodeticProjection.ts, ./worldCollisionSystem.ts, ./worldCollisionIndex.ts,
 * ./buildingDoorRuntime.ts, ./worldMaterialLibrary.ts, ./chunkUrbanPropsBuilder.ts,
 * ./chunkBuildingBuilder.ts (inspection type), ./civilCrossingMesh.ts,
 * ./civilGroundReplacement.ts, ./chunkPhysicalOccupancy.ts, ./chunkSurfaceProbe.ts,
 * three. Consumer ./localEnvironment.ts and production scene/developer queries.
 * Public class NarcoChunk3dManager: syncAround, flushGpuCache, dispose,
 * collision, revision/visibility/geometry, diagnostics, door and inspection APIs.
 * Units: WGS84 degrees, ECEF and local metres; existing legacy elevation reference.
 * Deterministic synchronous reconciliation; no network requests from builders.
 * Invariants: retain complete resident physical bundles until all candidates are
 * built/indexed/attached invisibly at one source revision; publish before retiring;
 * no callback-based build step during CPU commit. Guard reentrant reconciliation,
 * door interaction, flush and diagnostic option changes during that transaction.
 * Failure: discard detached candidates, preserve prior publication; rebase to
 * current origin; clear derived construction caches. After successful publication
 * a retirement/diagnostic error is explicit but does not roll back new physics.
 * Limits: ready RAM set only, existing Belize coverage; camera-only detail uses 4500 m bed clearance,
 * actor-owned support bypasses that presentation threshold; staging temporarily
 * retains both neighborhoods; no GPU upload/OOM or arbitrary external mutation
 * rollback. Diagnostics, physical source/LOD acceptance remain independent gates.
 * Tests chunk-replacement-transaction.ts, chunk-ram-cache.ts, building-openings.ts,
 * construction-elevation-dependencies.ts; knowledge unified-construction.md,
 * geodesy-physics.md, persistence.md, complete R87 register and CHANGELOG.md.
 * R95: explicit physical actor demand retains the paired mesh/collider set,
 * not invisible collision. No second neighborhood or global geographic expansion.
 * Depends on localFrameTerrain.ts contract via caller; tests chunk-replacement-transaction.ts.
 * R105: stage repository demand alongside mesh/collision replacement; commit
 * only after successful invisible attachment and revision validation. Failed
 * staging preserves old active RAM pins and retires the candidate reservation.
 * Cache generation/demand revision and the optional destination owner predicate
 * reject stale staging before physical publication.
 * R106: chunkRetirementQueue.ts separates postcommit disposal events from actor
 * admission; getRetirementStats exposes attempted/failed bundle counts. Flush
 * drains pending cleanup before current resources. No guarantee of GPU release.
 * R108 recovery: diagnostic attachment uses the reconciliation guard; owned
 * backing-store accounting via ./chunkBufferAccounting.ts and
 * ../world/streaming/ownedBufferLedger.ts (CPU bytes, not GPU memory).
 * Tests: tests/owned-buffer-ledger.ts and tests/chunk-replacement-transaction.ts.
 * R111: shared co-resident road and footprint access context also invalidates
 * architectural/prop bundles when a neighboring road changes.
 * R110: co-resident building context follows whole-way road ownership;
 * original architecture emission remains with its centre chunk.
 * Tests: tests/resident-building-road-context.ts.
 * R195: retain exact local and shared serialized signature components without
 * duplicating nested context strings per chunk. Tests resident-asset-signature.ts;
 * R196: shared signature assembly is owned by chunkResidencyPlan.ts.
 * KB r195-resident-signature-audit.md, r196-release-audit.md. No change to physical admission order.
 * R197: optional destination-only CPU phase timing via chunkConstructionProfile.ts;
 * no logging/callbacks inside physical publication. Tests chunk-construction-profile.ts.
 * KB r197-entry-profile-audit.md; R199 hosted PASS, live timing unverified.
 * R200 forwards optional profile to detached candidate builder; no normal-frame
 * timing allocation or change to publication. KB r200-construction-breakdown-audit.md.
 */

import {ArchitectureStream,type ArchitecturePlan} from './architectureStream.ts';
import * as THREE from 'three';

import {FloatingOrigin} from '../geodesy/floatingOrigin.ts';
import {localWgs84Metric} from '../geodesy/localWgs84Metric.ts';
import {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import type {
  GeodeticCoord,
  InfrastructureDebugOptions,
  WalkableBridgeDeck,
} from '../types.ts';
import {narcoWorldRepo} from '../world/narcoWorldRepo.ts';
import type {NarcoChunkData} from '../world/worldRegistryTypes.ts';
import {
  type BuildingInspectRecord,
} from './chunkBuildingBuilder.ts';
import {
  type ResolvedChunkCorridor,
} from './chunkCorridorTopology.ts';
import {
  buildChunkDebugOverlays,
  createInfraDebugMaterials,
  type InfraDebugMaterials,
} from './chunkDebugOverlayBuilder.ts';
// Exact render-frame conversion preserves the source coordinates used by collision.
import {ChunkGeodeticProjection} from './chunkGeodeticProjection.ts';
import {probeChunkSurface} from './chunkSurfaceProbe.ts';
import {assignWaterwayOwners, residentChunkAssetSignature} from './chunkResidencyPlan.ts';
import {sameResidentAssetSignature,type ResidentAssetSignature} from './residentAssetSignature.ts';
import type {ChunkConstructionProfile} from './chunkConstructionProfile.ts';
import {mergeResidentCivilEvidence} from './residentCivilEvidence.ts';
import {mergeResidentRoadBuildings,mergeResidentAccessRoads,residentAccessRoadsForChunk} from './residentRoadBuildingContext.ts';
import type {CivilCrossingAudit} from './civilCrossingMesh.ts';
import type {CivilGroundAudit} from './civilGroundReplacement.ts';
import {isChunkPointOccupied} from './chunkPhysicalOccupancy.ts';
import {ResidentCorridorCache} from './residentCorridorCache.ts';
import {RevisionElevationMemo} from './constructionElevationMemo.ts';
import {elevationTraceChanged} from './constructionElevationTrace.ts';
import {assignRoadOwners} from './chunkRoadOwnership.ts';
import {
  createSharedUrbanFoliageGeos,
  type SharedUrbanFoliageGeos,
} from './chunkUrbanPropsBuilder.ts';
import {
  WorldCollisionSystem,
} from './worldCollisionSystem.ts';
import {createWorldMaterialSet, type WorldMaterialSet} from './worldMaterialLibrary.ts';
import {BuildingDoorRuntime} from './buildingDoorRuntime.ts';
import {buildChunkGpuCandidate,type LoadedChunkGpu} from './chunkGpuCandidate.ts';
import {releaseChunkResources,releaseChunkDebugOverlays} from './chunkGpuResources.ts';
import {ChunkRetirementQueue} from './chunkRetirementQueue.ts';
import {OwnedBufferLedger} from '../world/streaming/ownedBufferLedger.ts';
import {collectChunkBuffers} from './chunkBufferAccounting.ts';
import {buildSpatialIndex,type IndexedChunk} from './worldCollisionIndex.ts';

export class NarcoChunk3dManager extends THREE.Group {
  readonly collision = new WorldCollisionSystem();
  private readonly loaded = new Map<string, LoadedChunkGpu>();
  private readonly doorRuntime=new BuildingDoorRuntime();
  private readonly tempQuat = new THREE.Quaternion();
  private readonly materials: WorldMaterialSet;
  private readonly debugMats: InfraDebugMaterials;
  private readonly foliage: SharedUrbanFoliageGeos;
  private debugOptions: InfrastructureDebugOptions = {
    collisionOverlay: false,
    topologyOverlay: false,
    roadWireframe: false,
    waterwayOverlay: false,
  };
  private revision = 0;
  private reconciling=false;
  private readonly bufferLedger=new OwnedBufferLedger<LoadedChunkGpu>();
  private readonly retirement=new ChunkRetirementQueue<LoadedChunkGpu>(entry=>this.disposeEntry(entry));
  private ownershipSignature = '';
  private readonly assetSignatures = new Map<string, ResidentAssetSignature>();
  private sourceInputs=new Map<string,NarcoChunkData>();
  private readonly constructionElevation:RevisionElevationMemo;
  private readonly architecture=new ArchitectureStream();
  private readonly publishedMasks=new Map<string,string>();
  private readonly corridorCache=new ResidentCorridorCache();

  constructor(
    private readonly pipeline: GeospatialPipeline,
    private readonly isSoftwareGl = false
  ) {
    super();
    this.name = 'NarcoPersistentChunks3D';
    this.constructionElevation=new RevisionElevationMemo(pipeline);
    this.materials = createWorldMaterialSet();
    this.debugMats = createInfraDebugMaterials();
    this.foliage = createSharedUrbanFoliageGeos();
    // Revisions describe emitted infrastructure, not unrelated repository
    // notifications. syncAround observes the actual ready neighborhood.
  }

  setInfraDebugOptions(next: Partial<InfrastructureDebugOptions>): void {
    if(this.reconciling||this.retirement.isDraining)throw Error("Debug options during chunk reconciliation");
    // Attachment can dispatch user listeners; protect the owning physical registry.
    this.reconciling=true;
    try{
    this.debugOptions = {...this.debugOptions, ...next};
    this.materials.asphaltMat.wireframe = this.materials.unpavedMat.wireframe = this.materials.concreteRoadMat.wireframe = this.debugOptions.roadWireframe;
    this.materials.curbMat.wireframe = this.debugOptions.roadWireframe;
    this.materials.yellowCurbMat.wireframe = this.debugOptions.roadWireframe;
    for (const entry of this.loaded.values()) {
      this.applyDebugOverlaysToEntry(entry);
    }
    }finally{this.reconciling=false;}
  }

  getInfraDebugOptions(): InfrastructureDebugOptions {
    return {...this.debugOptions};
  }

  private applyDebugOverlaysToEntry(entry: LoadedChunkGpu): void {
    const anyOverlay =
      this.debugOptions.collisionOverlay ||
      this.debugOptions.topologyOverlay ||
      this.debugOptions.waterwayOverlay;
    if (!anyOverlay && !entry.debugOverlays) return;

    if (anyOverlay && !entry.debugOverlays) {
      const debug = buildChunkDebugOverlays(
        entry.collisionBundle,
        entry.corridor,
        entry.anchorLat,
        entry.anchorLon,
        entry.metersPerLat,
        entry.metersPerLon,
        this.debugMats,
        // Existing fixture entries can omit this field. Real candidates always publish it.
        entry.ownedWaterwayIds? id=>entry.ownedWaterwayIds!.has(id):undefined
      );
      try{
        // Keep diagnostics detached until every projection has succeeded.
        const projection=new ChunkGeodeticProjection(entry.anchorLat,entry.anchorLon,entry.metersPerLat,entry.metersPerLon);
        for(const geo of debug.geometries)projection.geometry(geo);
        entry.group.add(debug.collisionGroup,debug.topologyGroup,debug.waterwayGroup);
        entry.debugOverlays=debug;
        this.bufferLedger.refresh(entry,collectChunkBuffers(entry));
      }catch(error){
        entry.debugOverlays=null;
        try{releaseChunkDebugOverlays(debug);}catch(cleanup){throw new AggregateError([error,cleanup],'Diagnostic construction and cleanup failed');}
        throw error;
      }
    }
    if (entry.debugOverlays) {
      entry.debugOverlays.collisionGroup.visible = this.debugOptions.collisionOverlay;
      entry.debugOverlays.topologyGroup.visible = this.debugOptions.topologyOverlay;
      entry.debugOverlays.waterwayGroup.visible = this.debugOptions.waterwayOverlay;
    }
  }

  /** Sample actual visible infrastructure triangles, never the analytical collider. */
  probeVisibleSupport(coord: GeodeticCoord, origin: FloatingOrigin): number | null {
    if (!this.visible) return null;
    return probeChunkSurface([...this.loaded.values()].filter(e => e.group.visible).map(e => e.group), coord, origin);
  }

  /** Expose actual resident crossing construction reports for developer
   * inspection. No assertion of surveyed or complete crossing coverage. */
  getCivilCrossingAudits():ReadonlyArray<{chunkId:string;audit:CivilCrossingAudit}>{
    return [...this.loaded.values()].filter(e=>e.group.visible).map(e=>({chunkId:e.id,audit:e.civilCrossingAudit}));
  }

  /** Native ground admission is explicit; an absent or blocked review is
   * not an implemented physical replacement. Read-only active diagnostics. */
  getCivilGroundAudits():ReadonlyArray<{chunkId:string;audit:CivilGroundAudit}>{
    return [...this.loaded.values()].filter(e=>e.group.visible).map(e=>({chunkId:e.id,audit:e.civilGroundAudit}));
  }

  /** Only mask terrain where an actual visible channel mesh has been emitted. */
  getVisibleCanalSegments():ResolvedChunkCorridor['waterwaySegments']{
    if(!this.visible)return [];
    return [...this.loaded.values()].filter(e=>e.group.visible).flatMap(e=>e.ownedCanals);
  }

  hasActiveGeometry(): boolean {
    if (!this.visible) return false;
    for (const entry of this.loaded.values()) {
      if (entry.group.visible) return true;
    }
    return false;
  }

  getRevision(): number {
    return this.revision;
  }

  /** Preparation runs outside synchronous registry mutation. */
  prepareArchitecture(chunks:readonly NarcoChunkData[],lat:number,lon:number):Promise<void>{
    return this.architecture.prepare(chunks,this.pipeline.getElevationRevision(),lat,lon);
  }

  syncAround(
    latDeg: number,
    lonDeg: number,
    origin: FloatingOrigin,
    cameraClearanceM: number,
    requirePhysicalSupport: boolean,
    canPublish:()=>boolean=()=>true,
    profile?:ChunkConstructionProfile
  ): void {
    if(!Number.isFinite(cameraClearanceM)||cameraClearanceM<0)throw new RangeError("Invalid chunk camera clearance");
    if(typeof requirePhysicalSupport!=='boolean')throw new TypeError("Explicit physical residency demand required");
    if(this.reconciling||this.retirement.isDraining)throw Error("Reentrant chunk residency reconciliation");
    this.reconciling=true;
    try{
      // Drain at most one older batch before staging; the current batch must
      // not dispatch callbacks inside its own synchronous actor handoff.
      this.retirement.drain();
      // Rebase old physical support before any fallible source/build step.
      for(const entry of this.loaded.values())origin.ecefToLocal(entry.anchorEcef,entry.group.position);
      this.reconcileAround(latDeg,lonDeg,origin,cameraClearanceM,requirePhysicalSupport,canPublish,profile);
    }catch(error){
      // A failed plan may have cached samples from a superseded revision.
      profile?.enter('cleanup');
      this.constructionElevation.clear();this.corridorCache.clear();throw error;
    }finally{this.reconciling=false;}
  }

  private reconcileAround(latDeg:number,lonDeg:number,origin:FloatingOrigin,cameraClearanceM:number,requirePhysicalSupport:boolean,canPublish:()=>boolean,profile?:ChunkConstructionProfile):void{
    // Physical actors retain the same bounded visible/physical neighborhood even
    // if their camera is high. Keep door, raycast and collision ownership paired.
    const show =
      (requirePhysicalSupport || cameraClearanceM < 4_500) && narcoWorldRepo.isInsideBelize(latDeg, lonDeg);
    const visibilityChanged=this.visible!==show;
    if (!show) {
      // Parent visibility alone does not hide data from physical queries.
      // Keep warm GPU bundles but deactivate every child and the RAM demand.
      if(visibilityChanged){
        // A cancelled destination outside detail coverage must not hide old physics.
        if(!canPublish())throw Error("Chunk publication superseded");
        narcoWorldRepo.releaseActiveDemand();
        this.visible=false;
        for(const [id,entry] of this.loaded){entry.group.visible=false;this.collision.setChunkActive(id,false);}
        this.revision++;
      }
      return;
    }

    // Keep the physical neighborhood stable during vertical flight; a 3x3
    // to 5x5 synchronous rebuild at 900 m caused an avoidable workload burst.
    // Distant city detail needs a separate coarse render representation.
    const radiusCells = 1;
    // Physical residency is identical for hardware and software rendering.
    // Software mode reduces optional decoration and shadows, not collision coverage.
    const demand=narcoWorldRepo.stageActiveChunksAround(latDeg,lonDeg,radiusCells);
    try{
      const architecture=this.architecture?.resolve(demand.chunks,this.pipeline.getElevationRevision(),
        latDeg,lonDeg,profile!==undefined);
      this.reconcileReadyChunks(demand.chunks,origin,visibilityChanged,()=>{
        // Three.js attachment listeners can retire the destination synchronously.
        // Validate ownership while all new groups remain invisible and reversible.
        if(!canPublish())throw Error('Chunk publication superseded');
        demand.commit();
      },profile,architecture);
    }finally{profile?.enter('cleanup');demand.release();}
  }

  /** Prepare render/physics registries against a pinned ready snapshot. RAM
   * demand is committed at the same publication boundary, before retirement. */
  private reconcileReadyChunks(chunks:readonly NarcoChunkData[],origin:FloatingOrigin,visibilityChanged:boolean,commitDemand:()=>void,profile?:ChunkConstructionProfile,architecture?:ArchitecturePlan):void{

    // Reconcile only chunks already available in the RAM cache. Feature ownership
    // is deterministic within this active set and transfers synchronously when
    // chunks load or leave, so every visible road has one owner.
    profile?.setReady(chunks.length);profile?.enter('context');
    const activeIds = new Set(chunks.map((c) => c.id));
    const elevationRevision=this.pipeline.getElevationRevision();
    const signature = [...activeIds].sort().join('|') + ':' + elevationRevision;
    // Verified source records are immutable; replacement identity must trigger
    // reconciliation even if IDs and elevation revision do not change.
    // Track actual building membership rather than rebuilding on a camera cell alone.
    const changed=(id:string)=>architecture!==undefined&&architecture.masks.get(id)!==this.publishedMasks.get(id);
    if (chunks.some(c=>changed(c.id))||signature !== this.ownershipSignature||chunks.some(c=>this.sourceInputs.get(c.id)!==c)) {
      const corridors = new Map<string, ResolvedChunkCorridor>();
      const roadOwners = assignRoadOwners(chunks);
      // Evidence follows the active road owner even if the tagged crossing
      // originally belongs to another resident source chunk.
      const civilEvidence=mergeResidentCivilEvidence(chunks);
      // Whole-way road ownership must see buildings from every ready source chunk.
      const roadBuildings=mergeResidentRoadBuildings(chunks);
      // The inverse dependency matters too: a neighboring way can occupy an
      // entrance without changing this building owner's own source record.
      const accessRoads=mergeResidentAccessRoads(chunks);
      const roadBuildingSignature=JSON.stringify(roadBuildings),accessRoadSignature=JSON.stringify(accessRoads);
      const junctionOwners = new Map<string, string>();
      const junctionScores = new Map<string, number>();
      const ordered = [...chunks].sort((a, b) => a.id.localeCompare(b.id));
      // Source identity and actual sampled elevation dependencies, not
      // active-set changes alone, determine whether topology needs rebuilding.
      profile?.enter('topology');
      this.corridorCache.retain(activeIds);
      for (const chunk of ordered) {
        const corridor=this.corridorCache.resolve(chunk,elevationRevision,this.constructionElevation,roadBuildings);
        corridors.set(chunk.id, corridor);
        for (const node of corridor.junctions.values()) {
          if (node.count < 2 || node.maxHalfW < 2 || node.insideRoundabout) continue;
          // Prefer the chunk with the most complete intersection topology.
          const score = node.count * 100 + node.maxHalfW;
          if (score > (junctionScores.get(node.key) ?? -Infinity)) {
            junctionScores.set(node.key, score);
            junctionOwners.set(node.key, chunk.id);
          }
        }
      }
      // Retain unchanged mesh/collider bundles. Rebuild only owners or inputs that
      // actually change; all topology is resolved before touching active assets.
      profile?.enter('signature');
      const waterOwners = assignWaterwayOwners(ordered, corridors);
      const next = new Map<string, ResidentAssetSignature>();
      for (const chunk of ordered) {
        const corridor = corridors.get(chunk.id)!;
        // A road-only chunk has no entrance or milepost dependency on foreign
        // roads. Keep its retained bundle when only unrelated road demand leaves.
        const access=residentAccessRoadsForChunk(chunk,accessRoads);
        // Factor the exact shared strings out of the local JSON signature. A fixed
        // placeholder retains every other field; tuple equality is lossless.
        next.set(chunk.id,residentChunkAssetSignature(chunk,corridor,roadOwners,junctionOwners,waterOwners,this.constructionElevation,civilEvidence,
          roadBuildingSignature,access===accessRoads?accessRoadSignature:JSON.stringify(access)));
      }
      // Build and index the entire next neighborhood before touching resident state.
      profile?.enter('retention');
      const retained=new Map<string,LoadedChunkGpu>();
      for(const [id,entry] of this.loaded){
        if(!changed(id)&&sameResidentAssetSignature(next.get(id),this.assetSignatures.get(id))&&
           (entry.elevationRevision===elevationRevision||!elevationTraceChanged(entry.elevationTrace,this.constructionElevation)))retained.set(id,entry);
      }
      profile?.setRetained(retained.size);
      const staged:LoadedChunkGpu[]=[];
      const prepared:IndexedChunk[]=[];
      try{
        for(const chunk of ordered){
          if(retained.has(chunk.id))continue;
          profile?.enter('mesh');
          const entry=this.buildChunkGpu(chunk,corridors.get(chunk.id),
            id=>roadOwners.get(id)===chunk.id,key=>junctionOwners.get(key)===chunk.id,
            id=>waterOwners.get(id)===chunk.id,civilEvidence,roadBuildings,residentAccessRoadsForChunk(chunk,accessRoads),profile,
            architecture?{mask:architecture.masks.get(chunk.id)!,packet:architecture.packets.get(chunk.id)}:undefined);
          staged.push(entry);profile?.builtOne();profile?.enter('accounting');
          this.bufferLedger.set(entry,'staged',collectChunkBuffers(entry));
          this.applyDebugOverlaysToEntry(entry);
          profile?.enter('index');
          prepared.push(buildSpatialIndex(entry.collisionBundle));profile?.indexedOne();
          profile?.enter('accounting');
          origin.ecefToLocal(entry.anchorEcef,entry.group.position);
        }
        // Packet checks cannot see synchronous fallback leaves. Check the exact
        // proposed set before attachment, while all staged work can roll back.
        this.doorRuntime.assertUniqueOwners([...retained.values(),...staged].map(entry=>entry.doorResident));
        // New children remain invisible during attachment (Three.js emits events).
        profile?.enter('attachment');
        for(const entry of staged)this.add(entry.group);
        if(this.pipeline.getElevationRevision()!==elevationRevision)throw Error('Elevation revision changed during chunk construction');
        // No fallible geometry work follows this admission before CPU publication.
        profile?.enter('publication');
        commitDemand();
      }catch(error){
        profile?.enter('cleanup');
        const failures:unknown[]=[error];
        for(const entry of staged)try{this.disposeEntry(entry);}catch(cleanup){failures.push(cleanup);}
        if(failures.length>1)throw new AggregateError(failures,'Chunk staging and cleanup failed');
        throw error;
      }
      // Commit uses only prepared registries and synchronous assignments, with
      // no builder, projection or event callbacks between ownership changes.
      const retired=[...this.loaded.values()].filter(entry=>!retained.has(entry.id));
      for(const entry of retired){this.bufferLedger.transition(entry,'retired');entry.group.visible=false;this.collision.unregisterChunk(entry.id);this.doorRuntime.unregister(entry.id);this.loaded.delete(entry.id);}
      for(let i=0;i<staged.length;i++){
        const entry=staged[i];this.bufferLedger.transition(entry,'resident');this.collision.installPrepared(prepared[i]);
        this.doorRuntime.installPrepared(entry.id,entry.doorResident);this.loaded.set(entry.id,entry);
      }
      for(const entry of this.loaded.values())entry.elevationRevision=elevationRevision;
      this.assetSignatures.clear();for(const [id,value] of next)this.assetSignatures.set(id,value);
      this.sourceInputs=new Map(chunks.map(c=>[c.id,c]));
      // Only publish detail identity after geometry, doors and collision commit.
      this.publishedMasks?.clear();
      if(architecture)for(const [id,mask] of architecture.masks)this.publishedMasks.set(id,mask);
      this.ownershipSignature=signature;
      this.revision++;
      this.visible=true;
      for(const [id,entry] of this.loaded){entry.group.visible=true;this.collision.setChunkActive(id,true);}
      // Registry publication is complete; defer fallible disposal events until
      // the synchronous caller has finished the corresponding actor handoff.
      this.retirement.enqueue(retired);
    }else{
      // Even unchanged ready geometry may have a changed missing-record demand.
      profile?.setRetained(chunks.length);profile?.enter('publication');
      commitDemand();
      if(visibilityChanged)this.revision++;
    }
    this.visible=true;
    for (const [id, entry] of this.loaded) {
      const isActive = activeIds.has(id);
      entry.group.visible = isActive;
      this.collision.setChunkActive(id, isActive);

    }
  }

  private buildChunkGpu(...args:Parameters<typeof buildChunkGpuCandidate>):LoadedChunkGpu {
    return buildChunkGpuCandidate.call({pipeline:this.pipeline,constructionElevation:this.constructionElevation,
      isSoftwareGl:this.isSoftwareGl,tempQuat:this.tempQuat,materials:this.materials,foliage:this.foliage,doorRuntime:this.doorRuntime},...args);
  }

  /** Read-only counts of deferred and attempted postcommit cleanup. */
  getRetirementStats(){return this.retirement.stats();}

  /** Read-only logical returned CPU backing bytes; excludes driver memory. */
  getBufferStats(){return this.bufferLedger.stats();}

  /** Retire a detached/superseded bundle without removing a same-ID replacement. */
  private disposeEntry(entry:LoadedChunkGpu):void {
    try{releaseChunkResources(entry.group,entry.geometries,entry.signBatches,entry.debugOverlays);}
    finally{this.bufferLedger.release(entry);}
  }

  /** Complete the door pose and physical index before refreshing diagnostics. */
  interactDoor(player:GeodeticCoord):string{
    if(this.reconciling||this.retirement.isDraining)throw Error('Door interaction during chunk reconciliation');
    if(!this.visible)return 'No physical door within reach.';
    this.reconciling=true;
    try{
      let changed:LoadedChunkGpu|undefined;
      const result=this.doorRuntime.interact(player,(id,barriers)=>{
        const entry=this.loaded.get(id);
        if(!entry?.group.visible)throw Error('Door chunk no longer active');
        const bundle={...entry.collisionBundle,barriers};
        // A failed index construction must not mutate the old bundle or pose.
        const index=buildSpatialIndex(bundle);
        this.collision.installPrepared(index);entry.collisionBundle=bundle;changed=entry;
      });
      // The runtime has now applied the validated pose and persisted session state.
      // Diagnostic failures must not interrupt that physical transaction.
      if(changed){
        const entry:LoadedChunkGpu=changed;
        const stale=entry.debugOverlays;entry.debugOverlays=null;
        if(stale)try{releaseChunkDebugOverlays(stale);}
        finally{this.bufferLedger.refresh(entry,collectChunkBuffers(entry));}
        this.applyDebugOverlaysToEntry(entry);
      }
      return result;
    }finally{this.reconciling=false;}
  }

  getWalkableBridges(): WalkableBridgeDeck[] {
    if(!this.visible)return [];
    const decks: WalkableBridgeDeck[] = [];
    for (const entry of this.loaded.values()) {
      if (!entry.group.visible) continue;
      for (const d of entry.walkableBridges) decks.push(d);
    }
    return decks;
  }

  inspectNearestBuilding(lat: number, lon: number, maxRadiusM = 85): BuildingInspectRecord | null {
    if(!this.visible||this.loaded.size===0)return null;
    const {metersPerLat:mLat,metersPerLon:mLon}=localWgs84Metric(lat);
    let best: BuildingInspectRecord | null = null;
    let bestDist = maxRadiusM;
    for (const entry of this.loaded.values()) {
      if (!entry.group.visible) continue;
      for (const rec of entry.buildingRecords) {
        const d = Math.hypot((rec.lon - lon) * mLon, (rec.lat - lat) * mLat);
        if (d < bestDist) {
          bestDist = d;
          best = rec;
        }
      }
    }
    return best ? {...best, distanceM: bestDist} : null;
  }

  /** Query active physical occupancy; native reviewed surfaces supersede raw
   * road-width heuristics. The pure query owns neither GPU nor L2 state. */
  isPointOccupied(lat: number, lon: number): boolean {
    if(!this.visible||this.loaded.size===0)return false;
    const {metersPerLat:mLat,metersPerLon:mLon}=localWgs84Metric(lat);
    for(const entry of this.loaded.values()){
      if(entry.group.visible&&isChunkPointOccupied(entry,lat,lon,mLat,mLon))return true;
    }
    return false;
  }

  flushGpuCache(): void {
    if(this.reconciling||this.retirement.isDraining)throw Error("Flush during chunk reconciliation");
    this.reconciling=true;
    try{
    this.retirement.drain();
    const retired=[...this.loaded.values()];
    for(const entry of retired){this.bufferLedger.transition(entry,'retired');entry.group.visible=false;this.doorRuntime.unregister(entry.id);}
    this.loaded.clear();
    this.architecture?.clear();this.publishedMasks?.clear();
    this.ownershipSignature = '';
    this.assetSignatures.clear();
    this.sourceInputs.clear();
    this.constructionElevation.clear();
    this.corridorCache.clear();
    this.collision.clear();
    this.revision++;
    const failures:unknown[]=[];
    for(const entry of retired)try{this.disposeEntry(entry);}catch(error){failures.push(error);}
    if(failures.length)throw new AggregateError(failures,"Chunk flush cleanup failed");
    }finally{this.reconciling=false;}
  }

  dispose(): void {
    this.flushGpuCache();
    this.doorRuntime.clear();
    this.materials.dispose();
    this.debugMats.dispose();
    this.foliage.dispose();
  }
}
