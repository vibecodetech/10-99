/**
 * 10-99 System B — Layer 3 GPU Chunk & Physical Collision Manager
 *
 * Purpose:
 *   Streams permanently persisted Layer 2 spatial chunks from `narcoWorldRepo`
 *   into 3D Three.js chunk groups anchored on the WGS84 curved tangent frame,
 *   while registering 1:1 synchronized physical colliders in
 *   `WorldCollisionSystem` and enforcing bounded GPU memory disposal.
 * Responsibilities:
 *   - Maintain up to 16 resident GPU chunk groups around the active camera.
 *   - Resolve unified corridor topology once per chunk (`resolveChunkCorridorTopology`)
 *     without legacy median diagnostics; dividerEdgeCells.ts supplies physical areas.
 *     and feed it to both `chunkRoadBuilder` and `chunkUrbanPropsBuilder`.
 *   - Register, activate/deactivate, evict, and flush `ChunkCollisionBundle`s
 *     in strict lockstep with rendered chunk visibility.
 *   - Provide toggleable 3D Infrastructure Diagnostic Overlays (collision,
 *     topology centerlines, road wireframe, waterway boundaries).
 * Dependencies:
 *   - `three`, `../geodesy/floatingOrigin.ts`, `../geodesy/wgs84.ts`,
 *     `../geospatial/geospatialPipeline.ts`, `../types.ts`,
 *     `../world/narcoWorldRepo.ts`, `./worldMaterialLibrary.ts`,
 *     `./chunkCorridorTopology.ts`, `./chunkRoadBuilder.ts`,
 *     `./chunkBuildingBuilder.ts`, `./chunkUrbanPropsBuilder.ts`,
 *     `./chunkDebugOverlayBuilder.ts`, `./worldCollisionSystem.ts`.
 * Invariants:
 *   - ZERO external geographical network calls.
 *   - All geometries, overlays, sign atlas materials/textures and colliders are cleaned up on eviction/flush.
 * v0.1.49 concrete carriageways join the physical probe, visibility, wireframe and disposal lifecycle.
 * v0.1.84 yellowCurb uses the same physical mesh probe and disposal path as curb;
 * shared material owned by worldMaterialLibrary.ts. Existing size debt unchanged.
 * v0.1.42 registers explicit unpaved road geometry in the same physical probe and disposal lifecycle.
 * v0.1.43 chunkMilepostBuilder.ts contributes source-backed signs and solid collision.
 * File: src/planet/narcoChunk3dManager.ts; L3 GPU and active collider ownership.
 * Pending nativeGroundClearance.ts / chunkPhysicalOccupancy.ts own finite
 * foliage occupancy and preserve legacy water/building clearance.
 * Native assembly admission audit and geometry clearance are per residency;
 * no permanent world mutation. Tests civil-native-occupancy.ts; uncommitted.
 * New dependencies: buildingNameSigns.ts, propBuildingClearance.ts; full resolved corridor passed to prop clearance.
 * Cached polygon clearance also protects generic biome foliage in visible resident chunks.
 * Units: WGS84 degrees, ECEF and chunk local metres. Tests: urban-detail-repair.ts.
 * CHANGELOG.md (0.1.13-alpha); interior floor and wall registration from building constructor; source nameplates provisional.
 * buildingDoorRuntime.ts owns door pose/session state; manager owns GPU resources and exact collision refresh.
 * Physical glazing uses interiorGlassMat; tests/building-openings.ts, CHANGELOG.md v0.1.17-alpha.
 * Revision tracks actual visible geometry/ownership transitions, not repository events.
 * Tests: tests/chunk-ram-cache.ts; knowledge persistence.md.
 * Limitations:
 *   - Active 3D street/building streaming operates below 4,500 m camera ASL.
  * v0.1.33: constructionElevationMemo.ts shares exact samples; constructionElevationTrace.ts
 * captures builder/projection dependencies and revalidates on DEM/hydrology revision.
 * Source object replacement also triggers reconciliation; no change to L2 storage.
 * v0.1.108 ResidentCorridorCache reuses exact unchanged active topology;
 * turf participates in independent visible support alongside its physical triangles.
 * Tests construction-elevation-dependencies.ts. Runtime timing not yet measured.
 * v0.1.34: detailed topology, mesh construction and local inspection use
 * localWgs84Metric.ts; preserves source coordinates, not surveyed dimensions.
 * Tests: tests/world-metric-scale.ts; legacy fallback and polar charts remain open.
 */

import * as THREE from 'three';
import {WGS84_MEAN_RADIUS} from '../constants.ts';

import {FloatingOrigin} from '../geodesy/floatingOrigin.ts';
import {geodeticToEcef} from '../geodesy/wgs84.ts';
// Renderer ENU orientation uses geodesy/enuQuaternion.ts; numerical WGS84 math stays in wgs84.ts.
import {setEnuQuaternion} from '../geodesy/enuQuaternion.ts';
import {localWgs84Metric} from '../geodesy/localWgs84Metric.ts';
import {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import type {
  EcefVec3,
  GeodeticCoord,
  InfrastructureDebugOptions,
  WalkableBridgeDeck,
} from '../types.ts';
import {narcoWorldRepo} from '../world/narcoWorldRepo.ts';
import type {NarcoChunkData} from '../world/worldRegistryTypes.ts';
import {
  buildChunkBuildingsGeometry,
  type BuildingInspectRecord,
} from './chunkBuildingBuilder.ts';
import {
  resolveChunkCorridorTopology,
  type ResolvedChunkCorridor,
} from './chunkCorridorTopology.ts';
import {
  buildChunkDebugOverlays,
  createInfraDebugMaterials,
  type ChunkDebugOverlays,
  type InfraDebugMaterials,
} from './chunkDebugOverlayBuilder.ts';
import {buildChunkLandmarks} from './chunkLandmarkBuilder.ts';
import {buildChunkMileposts} from './chunkMilepostBuilder.ts';
import {buildBuildingSignBatches,type BuildingSignBatch} from './buildingNameSigns.ts';
import {buildPropBuildingClearance} from './propBuildingClearance.ts';
import {buildChunkRoadsGeometry} from './chunkRoadBuilder.ts';
// Exact render-frame conversion preserves the source coordinates used by collision.
import {ChunkGeodeticProjection} from './chunkGeodeticProjection.ts';
import {probeChunkSurface} from './chunkSurfaceProbe.ts';
import {assignWaterwayOwners, chunkAssetSignature} from './chunkResidencyPlan.ts';
import {mergeResidentCivilEvidence} from './residentCivilEvidence.ts';
import type {CivilSourceEvidence} from '../world/civilSourceEvidence.ts';
import type {CivilCrossingAudit} from './civilCrossingMesh.ts';
import type {CivilGroundAudit} from './civilGroundReplacement.ts';
import {createNativeGroundClearance,type NativeGroundClearance} from './nativeGroundClearance.ts';
import {isChunkPointOccupied} from './chunkPhysicalOccupancy.ts';
import {ResidentCorridorCache} from './residentCorridorCache.ts';
import {RevisionElevationMemo} from './constructionElevationMemo.ts';
import {createConstructionElevationTrace,elevationTraceChanged,type ElevationTrace} from './constructionElevationTrace.ts';
import {assignRoadOwners} from './chunkRoadOwnership.ts';
import {
  buildChunkUrbanProps,
  createSharedUrbanFoliageGeos,
  type SharedUrbanFoliageGeos,
} from './chunkUrbanPropsBuilder.ts';
import {
  WorldCollisionSystem,
  type ChunkCollisionBundle,
} from './worldCollisionSystem.ts';
import {createWorldMaterialSet, type WorldMaterialSet} from './worldMaterialLibrary.ts';
import {BuildingDoorRuntime} from './buildingDoorRuntime.ts';

interface LoadedChunkGpu {
  id: string;
  data: NarcoChunkData;
  elevationTrace:ElevationTrace;
  elevationRevision:number;
  group: THREE.Group;
  anchorLat: number;
  anchorLon: number;
  metersPerLat: number;
  metersPerLon: number;
  anchorEcef: EcefVec3;
  walkableBridges: WalkableBridgeDeck[];
  buildingRecords: BuildingInspectRecord[];
  corridor: ResolvedChunkCorridor;
  ownedCanals: ResolvedChunkCorridor['waterwaySegments'];
  /** Native crossing evidence diagnostics, not a new permanent world asset. */
  civilCrossingAudit:CivilCrossingAudit;
  civilGroundAudit:CivilGroundAudit;
  nativeGroundClear?:NativeGroundClearance;
  collisionBundle: ChunkCollisionBundle;
  debugOverlays: ChunkDebugOverlays | null;
  geometries: THREE.BufferGeometry[];
  signBatches:BuildingSignBatch[];
  buildingClear:ReturnType<typeof buildPropBuildingClearance>;
}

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
  private ownershipSignature = '';
  private readonly assetSignatures = new Map<string, string>();
  private sourceInputs=new Map<string,NarcoChunkData>();
  private readonly constructionElevation:RevisionElevationMemo;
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
    this.debugOptions = {...this.debugOptions, ...next};
    this.materials.asphaltMat.wireframe = this.materials.unpavedMat.wireframe = this.materials.concreteRoadMat.wireframe = this.debugOptions.roadWireframe;
    this.materials.curbMat.wireframe = this.debugOptions.roadWireframe;
    this.materials.yellowCurbMat.wireframe = this.debugOptions.roadWireframe;
    for (const entry of this.loaded.values()) {
      this.applyDebugOverlaysToEntry(entry);
    }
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
      entry.debugOverlays = buildChunkDebugOverlays(
        entry.collisionBundle,
        entry.corridor,
        entry.anchorLat,
        entry.anchorLon,
        entry.metersPerLat,
        entry.metersPerLon,
        this.debugMats
      );
      // Debug geometry must use the same exact frame as the visible infrastructure.
      const projection=new ChunkGeodeticProjection(entry.anchorLat,entry.anchorLon,entry.metersPerLat,entry.metersPerLon);
      for(const geo of entry.debugOverlays.geometries)projection.geometry(geo);
      entry.group.add(
        entry.debugOverlays.collisionGroup,
        entry.debugOverlays.topologyGroup,
        entry.debugOverlays.waterwayGroup
      );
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

  syncAround(
    latDeg: number,
    lonDeg: number,
    origin: FloatingOrigin,
    cameraAltMeters: number
  ): void {
    const show =
      cameraAltMeters < 4_500 && narcoWorldRepo.isInsideBelize(latDeg, lonDeg);
    const visibilityChanged=this.visible!==show;
    this.visible = show;
    if (!show) {
      // Parent visibility alone does not hide data from physical queries.
      // Keep warm GPU bundles but deactivate every child and the RAM demand.
      if(visibilityChanged){
        narcoWorldRepo.releaseActiveDemand();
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
    const chunks = narcoWorldRepo.getActiveChunksAround(latDeg, lonDeg, radiusCells);

    // Reconcile only chunks already available in the RAM cache. Feature ownership
    // is deterministic within this active set and transfers synchronously when
    // chunks load or leave, so every visible road has one owner.
    const activeIds = new Set(chunks.map((c) => c.id));
    const elevationRevision=this.pipeline.getElevationRevision();
    const signature = [...activeIds].sort().join('|') + ':' + elevationRevision;
    // Verified source records are immutable; replacement identity must trigger
    // reconciliation even if IDs and elevation revision do not change.
    if (signature !== this.ownershipSignature||chunks.some(c=>this.sourceInputs.get(c.id)!==c)) {
      const corridors = new Map<string, ResolvedChunkCorridor>();
      const roadOwners = assignRoadOwners(chunks);
      // Evidence follows the active road owner even if the tagged crossing
      // originally belongs to another resident source chunk.
      const civilEvidence=mergeResidentCivilEvidence(chunks);
      const junctionOwners = new Map<string, string>();
      const junctionScores = new Map<string, number>();
      const ordered = [...chunks].sort((a, b) => a.id.localeCompare(b.id));
      // Source identity and actual sampled elevation dependencies, not
      // active-set changes alone, determine whether topology needs rebuilding.
      this.corridorCache.retain(activeIds);
      for (const chunk of ordered) {
        const corridor=this.corridorCache.resolve(chunk,elevationRevision,this.constructionElevation);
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
      const waterOwners = assignWaterwayOwners(ordered, corridors);
      const next = new Map<string, string>();
      for (const chunk of ordered) {
        const corridor = corridors.get(chunk.id)!;
        next.set(chunk.id, chunkAssetSignature(chunk, corridor, roadOwners, junctionOwners, waterOwners, this.constructionElevation,civilEvidence));
      }
      for (const [id, entry] of this.loaded) {
        // The signature covers the resolved topology and source/ownership.
        // Actual off-centre builder dependencies cover foundations, entrances,
        // foliage and bridge samples omitted by centre-only signatures.
        if(next.has(id)&&next.get(id)===this.assetSignatures.get(id)&&
           (entry.elevationRevision===elevationRevision||!elevationTraceChanged(entry.elevationTrace,this.constructionElevation))){
          entry.elevationRevision=elevationRevision;
          continue;
        }
        this.disposeEntry(entry);
        this.loaded.delete(id);
        this.assetSignatures.delete(id);
      }
      for (const chunk of ordered) {
        if (this.loaded.has(chunk.id)) continue;
        this.buildChunkGpu(
          chunk, corridors.get(chunk.id),
          (id) => roadOwners.get(id) === chunk.id,
          (key) => junctionOwners.get(key) === chunk.id,
          (id) => waterOwners.get(id) === chunk.id,
          civilEvidence,
        );
        this.assetSignatures.set(chunk.id, next.get(chunk.id)!);
      }
      this.sourceInputs=new Map(chunks.map(c=>[c.id,c]));
      this.ownershipSignature = signature;
      this.revision++;
    }else if(visibilityChanged){
      // Re-entering an unchanged warm neighborhood changes visible support.
      this.revision++;
    }
    for (const [id, entry] of this.loaded) {
      const isActive = activeIds.has(id);
      entry.group.visible = isActive;
      this.collision.setChunkActive(id, isActive);
      if (isActive) origin.ecefToLocal(entry.anchorEcef, entry.group.position);
    }
  }

  private buildChunkGpu(
    chunk: NarcoChunkData,
    preResolved?: ResolvedChunkCorridor,
    ownsRoad: (id: string) => boolean = () => true,
    ownsJunction: (key: string) => boolean = () => true,
    ownsWaterway: (id: string) => boolean = () => true,
    civilEvidence: readonly CivilSourceEvidence[] = chunk.civilFeatures??[],
  ): void {
    const anchorLat = (chunk.bounds.minLat + chunk.bounds.maxLat) * 0.5;
    const anchorLon = (chunk.bounds.minLon + chunk.bounds.maxLon) * 0.5;
    const anchorEcef: EcefVec3 = {x: 0, y: 0, z: 0};
    geodeticToEcef(anchorLat, anchorLon, 0, anchorEcef);

    // Authored offsets are physical metres; invert through the same local metric.
    const {metersPerLat,metersPerLon}=localWgs84Metric(anchorLat);

    const group = new THREE.Group();
    group.name = `NarcoChunk_${chunk.id}`;
    setEnuQuaternion(anchorLat, anchorLon, this.tempQuat);
    group.quaternion.copy(this.tempQuat);

    // Preserve source WGS84 positions across the whole chunk rather than treating
    // approximate builder offsets as exact ENU coordinates.
    const projection=new ChunkGeodeticProjection(anchorLat,anchorLon,metersPerLat,metersPerLon);
    const geometries: THREE.BufferGeometry[] = [];
    const addMesh = (
      geo: THREE.BufferGeometry | null,
      mat: THREE.Material,
      castShadow: boolean,
      receiveShadow = true,
      walkableProbe = false,
    ): void => {
      if (!geo) return;
      projection.geometry(geo);
      geometries.push(geo);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.userData.walkableProbe = walkableProbe;
      mesh.castShadow = castShadow && !this.isSoftwareGl;
      mesh.receiveShadow = receiveShadow;
      group.add(mesh);
    };

    const addInstanced = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      matrices: readonly THREE.Matrix4[],
      castShadow: boolean
    ): void => {
      if (matrices.length === 0) return;
      const inst = new THREE.InstancedMesh(geo, mat, matrices.length);
      const projected=new THREE.Matrix4();
      for (let i = 0; i < matrices.length; i++) inst.setMatrixAt(i, projection.matrix(matrices[i],projected));
      inst.instanceMatrix.needsUpdate = true;
      inst.castShadow = castShadow && !this.isSoftwareGl;
      inst.receiveShadow = true;
      group.add(inst);
    };

    // 1. Resolve topology once; trace actual builder samples including the
    // bridge/roundabout projection closure, not just the building centres.
    const trace=createConstructionElevationTrace(this.constructionElevation);
    const corridor = preResolved ?? resolveChunkCorridorTopology(
      chunk, anchorLat, anchorLon, metersPerLat, metersPerLon, this.constructionElevation
    );
    const tracedCorridor:ResolvedChunkCorridor={...corridor,toLocalRaw:(lat,lon)=>{
      const p=corridor.toLocalRaw(lat,lon);trace.record(lat,lon,p.rawElev);return p;
    }};

    // 2. Build synchronized road/sidewalk/median/culvert/bridge meshes & colliders
    const roads = buildChunkRoadsGeometry(
      chunk, anchorLat, anchorLon, metersPerLat, metersPerLon, trace, tracedCorridor, ownsRoad, ownsJunction,civilEvidence
    );
    // Index the actual accepted ground triangles once per GPU residency,
    // not the obsolete mapped centerline or a separate speculative shape.
    const nativeGroundClear=roads.civilGroundAudit.status==='replaced'?
      createNativeGroundClearance(roads.strips.flatMap(s=>s.triangles??[]),
        {lat:anchorLat,lon:anchorLon,my:metersPerLat,mx:metersPerLon,radiusM:WGS84_MEAN_RADIUS}):undefined;
    addMesh(roads.asphalt, this.materials.asphaltMat, false, true, true);
    addMesh(roads.unpaved, this.materials.unpavedMat, false, true, true);
    addMesh(roads.concreteRoad,this.materials.concreteRoadMat,false,true,true);
    addMesh(roads.curb, this.materials.curbMat, false, true, true);
    addMesh(roads.redCurb, this.materials.redCurbMat, false, true, true);
    // Painted median retains identical visible-support and residency ownership.
    addMesh(roads.yellowCurb, this.materials.yellowCurbMat, false, true, true);
    addMesh(roads.laneWhite, this.materials.laneWhiteMat, false, true);
    addMesh(roads.laneYellow, this.materials.laneYellowMat, false, true);
    addMesh(roads.bridgeWalkways, this.materials.concreteStructMat, true, true, true);
    addMesh(roads.yellowGuardrail, this.materials.guardrailYellowMat, true, true);
    addMesh(roads.concrete, this.materials.concreteStructMat, true, true);
    addMesh(roads.steel, this.materials.steelTrussMat, true, true);
    addMesh(roads.pedestrianRail, this.materials.pedestrianRailMat, true, true);
    addMesh(roads.pedestrianFence, this.materials.pedestrianFenceMat, false, true);
    // Median/roundabout turf already owns physical support triangles; the
    // independent visible mesh probe must include the corresponding top.
    addMesh(roads.turf, this.materials.roundaboutTurfMat, false, true, true);
    addMesh(roads.flagCloth, this.materials.flagClothMat, true, false);

    // 3. Build 1:1 architectural buildings
    const buildings = buildChunkBuildingsGeometry(
      chunk, anchorLat, anchorLon, metersPerLat, metersPerLon, trace
    );
    addMesh(buildings.walls, this.materials.buildingWallMat, true, true);
    addMesh(buildings.roofs, this.materials.buildingRoofMat, true, true, true);
    addMesh(buildings.windows, this.materials.buildingWindowMat, false, false);
    addMesh(buildings.doorsTrim, this.materials.doorTrimMat, false, true);
    addMesh(buildings.accentPainted, this.materials.accentPaintedMat, false, true);
    addMesh(buildings.concreteSteps, this.materials.concreteStructMat, false, true);
    // Interior floors participate in the same visible-support query as roads.
    addMesh(buildings.interiorFloors,this.materials.concreteStructMat,false,true,true);
    addMesh(buildings.interiorGlass,this.materials.interiorGlassMat,false,true);
    // Batched physical wall signs use the same geodetic projection as walls.
    const mileposts=buildChunkMileposts(chunk,anchorLat,anchorLon,metersPerLat,metersPerLon,trace,tracedCorridor);
    addMesh(mileposts.geometry,this.materials.steelTrussMat,true,true);
    if(mileposts.unresolved.length)console.warn('Unresolved mapped mileposts',chunk.id,mileposts.unresolved);
    const signBatches=buildBuildingSignBatches([...buildings.nameSigns,...mileposts.signs]);
    for(const batch of signBatches)addMesh(batch.geometry,batch.material,false,false);

    // 4. Build coordinated canals, anchored railings (+ barriers), lamps & greenery
    const props = buildChunkUrbanProps(
      chunk, roads.roundabouts, anchorLat, anchorLon, metersPerLat, metersPerLon, trace, {...tracedCorridor, roads: roads.civilGroundAudit.status==='replaced'?[]:corridor.roads.filter((road) => ownsRoad(road.road.id))}, ownsWaterway,tracedCorridor,nativeGroundClear
    );
    addMesh(props.waterSurface, this.materials.canalWaterMat, false, true);
    addMesh(props.embankmentConcrete, this.materials.concreteStructMat, false, true);
    addMesh(props.drainCovers, this.materials.concreteStructMat, false, true, true);
    addMesh(props.steelFurniture, this.materials.steelTrussMat, true, true);
    addMesh(props.yellowGuardrail, this.materials.guardrailYellowMat, true, true);
    addMesh(props.lampHeadGeo, this.foliage.lampHeadMat, false, false);

    // 5. Build civic & coastal landmarks
    const landmarks = buildChunkLandmarks(
      chunk, anchorLat, anchorLon, metersPerLat, metersPerLon, trace
    );
    addMesh(landmarks.painted, this.materials.accentPaintedMat, true, true);
    addMesh(landmarks.concrete, this.materials.concreteStructMat, true, true);
    addMesh(landmarks.steel, this.materials.steelTrussMat, true, true);
    addMesh(landmarks.glass, this.materials.buildingWindowMat, false, false);
    addMesh(landmarks.beacon, this.foliage.lampHeadMat, false, false);

    addInstanced(this.foliage.palmTrunk, this.foliage.palmTrunkMat, props.palmMatrices, true);
    addInstanced(this.foliage.palmCrown, this.foliage.palmCrownMat, props.palmMatrices, true);
    addInstanced(this.foliage.treeTrunk, this.foliage.treeTrunkMat, props.treeMatrices, true);
    addInstanced(this.foliage.treeCrown, this.foliage.treeCrownMat, props.treeMatrices, true);
    if (!this.isSoftwareGl) addInstanced(this.foliage.shrub, this.foliage.shrubMat, props.shrubMatrices, false);

    // 6. Register 1:1 synchronized physical collision bundle in WorldCollisionSystem
    // Register physical leaf poses alongside the static wall/window assembly.
    this.doorRuntime.register(chunk.id,group,buildings.entryDoors,
      [...roads.barriers,...props.barriers,...buildings.interiorBarriers],projection,this.materials.doorTrimMat,geometries);
    const collisionBundle: ChunkCollisionBundle = {
      chunkId: chunk.id,
      minLat: chunk.bounds.minLat,
      maxLat: chunk.bounds.maxLat,
      minLon: chunk.bounds.minLon,
      maxLon: chunk.bounds.maxLon,
      strips: [...roads.strips, ...props.promenadeStrips,...buildings.interiorStrips],
      disks: roads.disks,
      barriers: this.doorRuntime.barriers(chunk.id),
      buildings: [...buildings.colliders, ...roads.monumentColliders,...mileposts.colliders],
      culvertCount: corridor.culverts.length,
    };
    this.collision.registerChunk(collisionBundle);

    const entry: LoadedChunkGpu = {
      id: chunk.id,
      data: chunk,
      elevationTrace:trace.finish(),
      elevationRevision:this.pipeline.getElevationRevision(),
      group,
      anchorLat,
      anchorLon,
      metersPerLat,
      metersPerLon,
      anchorEcef,
      walkableBridges: roads.walkableBridges,
      buildingRecords: buildings.inspectRecords,
      corridor,
      ownedCanals:corridor.waterwaySegments.filter(s=>s.kind==='canal'&&ownsWaterway(s.waterwayId)),
      civilCrossingAudit:roads.civilCrossingAudit,
      civilGroundAudit:roads.civilGroundAudit,
      nativeGroundClear,
      collisionBundle,
      debugOverlays: null,
      geometries,
      signBatches,
      buildingClear:buildPropBuildingClearance(chunk.buildings,anchorLat,anchorLon,metersPerLat,metersPerLon),
    };
    this.applyDebugOverlaysToEntry(entry);

    this.add(group);
    this.loaded.set(chunk.id, entry);
  }

  private disposeEntry(entry: LoadedChunkGpu): void {
    this.remove(entry.group);
    for (const g of entry.geometries) g.dispose();
    // Atlas geometries are already in the owned geometry list; release the
    // per-chunk materials/textures as well on eviction and flush.
    for(const batch of entry.signBatches){batch.material.dispose();batch.texture.dispose();}
    if (entry.debugOverlays) {
      for (const g of entry.debugOverlays.geometries) g.dispose();
    }
    this.doorRuntime.unregister(entry.id);
    this.collision.unregisterChunk(entry.id);
  }

  /** Ordinary player interaction; update exact leaf barrier and rebuild stale debug geometry. */
  interactDoor(player:GeodeticCoord):string{
    if(!this.visible)return 'No physical door within reach.';
    return this.doorRuntime.interact(player,(id,barriers)=>{
      const entry=this.loaded.get(id);
      if(!entry?.group.visible)throw Error('Door chunk no longer active');
      entry.collisionBundle.barriers=barriers;
      this.collision.registerChunk(entry.collisionBundle);
      if(entry.debugOverlays){
        entry.group.remove(entry.debugOverlays.collisionGroup,entry.debugOverlays.topologyGroup,entry.debugOverlays.waterwayGroup);
        for(const g of entry.debugOverlays.geometries)g.dispose();
        entry.debugOverlays=null;
      }
      this.applyDebugOverlaysToEntry(entry);
    });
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
    for (const entry of this.loaded.values()) {
      this.disposeEntry(entry);
    }
    this.loaded.clear();
    this.ownershipSignature = '';
    this.assetSignatures.clear();
    this.sourceInputs.clear();
    this.constructionElevation.clear();
    this.corridorCache.clear();
    this.collision.clear();
    this.revision++;
  }

  dispose(): void {
    this.flushGpuCache();
    this.doorRuntime.clear();
    this.materials.dispose();
    this.debugMats.dispose();
    this.foliage.dispose();
  }
}
