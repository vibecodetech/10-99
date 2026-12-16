/**
 * R247 preserves the construction-time visible waterway owner set for lazy diagnostics; see r247-surface-precision-audit.md.
 * R241 ownedCanals legacy field includes constructed tidal river ribbons with a finite bed; natural elevated rivers remain terrain-owned. See r241-waterway-junction-audit.md.
 * src/planet/chunkGpuCandidate.ts — Consumes architectureAsset.ts or chunkBuildingBuilder.ts fallback for narcoChunk3dManager.ts.
 * Implemented R211. See tests/architecture-stream.ts, r211-map.md, r211-release-audit.md and CHANGELOG.md.
 * File: src/planet/chunkGpuCandidate.ts — detached L3 physical chunk construction.
 * Owns candidate mesh groups, exact builder traces, door poses and owned allocations;
 * no registry mutation, active visibility, source admission, L2 writes or network.
 * Depends on ../constants.ts, ../geodesy/wgs84.ts, ../geodesy/enuQuaternion.ts,
 * ../geodesy/localWgs84Metric.ts, ../types.ts, ../world/worldRegistryTypes.ts,
 * ../world/civilSourceEvidence.ts, chunkBuildingBuilder.ts, chunkCorridorTopology.ts,
 * chunkRoadBuilder.ts, chunkUrbanPropsBuilder.ts, chunkLandmarkBuilder.ts,
 * chunkMilepostBuilder.ts, buildingNameSigns.ts,
 * chunkGeodeticProjection.ts, nativeGroundClearance.ts, constructionElevationMemo.ts,
 * constructionElevationTrace.ts, buildingDoorRuntime.ts, chunkGpuResources.ts,
 * residentRoadBuildingContext.ts (road and architectural ready-neighborhood occupancy),
 * worldCollisionSystem.ts (type), chunkDebugOverlayBuilder.ts (type),
 * civilCrossingMesh.ts/civilGroundReplacement.ts (audit types), worldMaterialLibrary.ts (type), three.
 * Consumer narcoChunk3dManager.ts; tests/chunk-replacement-transaction.ts.
 * Public LoadedChunkGpu, buildChunkGpuCandidate, ChunkGpuBuildContext.
 * WGS84 degrees, legacy builder ASL/metres, ECEF and chunk-local metres.
 * Synchronous deterministic construction; transfer resources only after full build.
 * Failures release returned builder allocations; internals not yet returned remain
 * builder-owned. No GPU upload or scientific terrain-authority guarantee.
 * Knowledge unified-construction.md, geodesy-physics.md, R87 register, CHANGELOG.md.
 * R197: retain the original building-only clearance closure from chunkUrbanPropsBuilder.ts;
 * chunkPhysicalOccupancy.ts reads it in the same chunk frame, independently of native ground.
 * Tests/urban-detail-repair.ts; knowledge r197-shared-prop-clearance-audit.md;
 * R199 hosted integration passed; owner acceptance pending. R200 optional CPU
 * subphase observation via chunkConstructionProfile.ts; no geometry/ownership
 * changes. Tests resident-building-road-context.ts; KB r200-construction-breakdown-audit.md; staged.
 */
import * as THREE from 'three';
import type {ChunkConstructionProfile} from './chunkConstructionProfile.ts';
import {WGS84_MEAN_RADIUS} from '../constants.ts';

import {geodeticToEcef} from '../geodesy/wgs84.ts';
// Renderer ENU orientation uses geodesy/enuQuaternion.ts; numerical WGS84 math stays in wgs84.ts.
import {setEnuQuaternion} from '../geodesy/enuQuaternion.ts';
import {unpack,type ArchitecturePacket} from './architectureAsset.ts';
import {localWgs84Metric} from '../geodesy/localWgs84Metric.ts';
import type {
  EcefVec3,
  WalkableBridgeDeck,
} from '../types.ts';
import type {NarcoBuilding,NarcoChunkData} from '../world/worldRegistryTypes.ts';
import {
  buildChunkBuildingsGeometry,
  type BuildingInspectRecord,
} from './chunkBuildingBuilder.ts';
import {
  resolveChunkCorridorTopology,
  type ResolvedChunkCorridor,
} from './chunkCorridorTopology.ts';
import {
  type ChunkDebugOverlays,
} from './chunkDebugOverlayBuilder.ts';
import {buildChunkLandmarks} from './chunkLandmarkBuilder.ts';
import {buildChunkMileposts} from './chunkMilepostBuilder.ts';
import {buildBuildingSignBatches,type BuildingSignBatch} from './buildingNameSigns.ts';
import {roadBuildingInput,type ResidentArchitectureContext} from './residentRoadBuildingContext.ts';
import {buildChunkRoadsGeometry} from './chunkRoadBuilder.ts';
// Exact render-frame conversion preserves the source coordinates used by collision.
import {ChunkGeodeticProjection} from './chunkGeodeticProjection.ts';
import type {CivilSourceEvidence} from '../world/civilSourceEvidence.ts';
import type {CivilCrossingAudit} from './civilCrossingMesh.ts';
import type {CivilGroundAudit} from './civilGroundReplacement.ts';
import {createNativeGroundClearance,type NativeGroundClearance} from './nativeGroundClearance.ts';
import {RevisionElevationMemo} from './constructionElevationMemo.ts';
import {createConstructionElevationTrace,type ElevationTrace} from './constructionElevationTrace.ts';
import {
  buildChunkUrbanProps,
  type ChunkUrbanPropsResult,
  type SharedUrbanFoliageGeos,
} from './chunkUrbanPropsBuilder.ts';
import {
  type ChunkCollisionBundle,
} from './worldCollisionSystem.ts';
import {type WorldMaterialSet} from './worldMaterialLibrary.ts';
import {BuildingDoorRuntime,type PreparedDoorChunk} from './buildingDoorRuntime.ts';

import {releaseChunkResources,trackReturnedGeometries} from "./chunkGpuResources.ts";
export interface LoadedChunkGpu {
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
  /** Exact visible waterway owner set for lazy diagnostics; no extra geometry. */
  ownedWaterwayIds?:ReadonlySet<string>;
  /** Native crossing evidence diagnostics, not a new permanent world asset. */
  civilCrossingAudit:CivilCrossingAudit;
  civilGroundAudit:CivilGroundAudit;
  nativeGroundClear?:NativeGroundClearance;
  doorResident:PreparedDoorChunk;
  collisionBundle: ChunkCollisionBundle;
  debugOverlays: ChunkDebugOverlays | null;
  geometries: THREE.BufferGeometry[];
  signBatches:BuildingSignBatch[];
  buildingClear:ChunkUrbanPropsResult['buildingClear'];
}

export interface ChunkGpuBuildContext {
  pipeline:{getElevationRevision():number};
  constructionElevation:RevisionElevationMemo;
  isSoftwareGl:boolean;
  tempQuat:THREE.Quaternion;
  materials:WorldMaterialSet;
  foliage:SharedUrbanFoliageGeos;
  doorRuntime:BuildingDoorRuntime;
}
export function buildChunkGpuCandidate(this:ChunkGpuBuildContext,
    chunk: NarcoChunkData,
    preResolved?: ResolvedChunkCorridor,
    ownsRoad: (id: string) => boolean = () => true,
    ownsJunction: (key: string) => boolean = () => true,
    ownsWaterway: (id: string) => boolean = () => true,
    civilEvidence: readonly CivilSourceEvidence[] = chunk.civilFeatures??[],
    roadBuildings:NarcoBuilding[]=chunk.buildings,
    accessRoads:ResidentArchitectureContext['roads']=chunk.roads,
    profile?:ChunkConstructionProfile,
    architecture?:{mask:string;packet?:ArchitecturePacket},
  ): LoadedChunkGpu {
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
    const signBatches:BuildingSignBatch[]=[];
    group.visible=false;
    try {
    const addMesh = (
      geo: THREE.BufferGeometry | null,
      mat: THREE.Material,
      castShadow: boolean,
      receiveShadow = true,
      walkableProbe = false,
    ): void => {
      if (!geo) return;
      projection.geometry(geo);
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
      group.add(inst); // Own instance buffers before projection can fail.
      const projected=new THREE.Matrix4();
      for (let i = 0; i < matrices.length; i++) inst.setMatrixAt(i, projection.matrix(matrices[i],projected));
      inst.instanceMatrix.needsUpdate = true;
      inst.castShadow = castShadow && !this.isSoftwareGl;
      inst.receiveShadow = true;
    };

    // 1. Resolve topology once; trace actual builder samples including the
    // bridge/roundabout projection closure, not just the building centres.
    const trace=createConstructionElevationTrace(this.constructionElevation);
    // Road ways span source chunks; use shared occupancy for all road planning
    // and emission, but keep original centre-owned architecture below.
    const roadInput=roadBuildingInput(chunk,roadBuildings);
    const corridor = preResolved ?? resolveChunkCorridorTopology(
      roadInput, anchorLat, anchorLon, metersPerLat, metersPerLon, this.constructionElevation
    );
    const tracedCorridor:ResolvedChunkCorridor={...corridor,toLocalRaw:(lat,lon)=>{
      const p=corridor.toLocalRaw(lat,lon);trace.record(lat,lon,p.rawElev);return p;
    }};

    // 2. Build synchronized road/sidewalk/median/culvert/bridge meshes & colliders
    profile?.enterMesh('roads');
    const roads = buildChunkRoadsGeometry(
      roadInput, anchorLat, anchorLon, metersPerLat, metersPerLon, trace, tracedCorridor, ownsRoad, ownsJunction,civilEvidence
    );
    trackReturnedGeometries(roads,geometries);
    // Index the actual accepted ground triangles once per GPU residency,
    // not the obsolete mapped centerline or a separate speculative shape.
    profile?.enterMesh('nativeGround');
    const nativeGroundClear=roads.civilGroundAudit.status==='replaced'?
      createNativeGroundClearance(roads.strips.flatMap(s=>s.triangles??[]),
        {lat:anchorLat,lon:anchorLon,my:metersPerLat,mx:metersPerLon,radiusM:WGS84_MEAN_RADIUS}):undefined;
    profile?.enterMesh('roadProjection');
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

    // 3. Build 1:1 architectural buildings. Shared clearance is read-only;
    // only the source owner's records may emit architecture and urban props.
    profile?.enterMesh('buildings');
    const architectureContext:ResidentArchitectureContext={roads:accessRoads,buildings:roadBuildings};
    // An asset pairs local geometry with static collision and door definitions.
    // Pose ownership and projection remain on the resident scene thread.
    const buildings = architecture?.packet?unpack(architecture.packet):buildChunkBuildingsGeometry(
      chunk, anchorLat, anchorLon, metersPerLat, metersPerLon, trace,architectureContext,architecture?.mask
    );
    trackReturnedGeometries(buildings,geometries);
    profile?.enterMesh('buildingProjection');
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
    profile?.enterMesh('signs');
    const mileposts=buildChunkMileposts(chunk,anchorLat,anchorLon,metersPerLat,metersPerLon,trace,tracedCorridor,architectureContext);
    trackReturnedGeometries(mileposts,geometries);
    addMesh(mileposts.geometry,this.materials.steelTrussMat,true,true);
    if(mileposts.unresolved.length)console.warn('Unresolved mapped mileposts',chunk.id,mileposts.unresolved);
    signBatches.push(...buildBuildingSignBatches([...buildings.nameSigns,...mileposts.signs]));
    for(const batch of signBatches)geometries.push(batch.geometry);
    for(const batch of signBatches)addMesh(batch.geometry,batch.material,false,false);

    // 4. Build coordinated canals, anchored railings (+ barriers), lamps & greenery
    profile?.enterMesh('props');
    const props = buildChunkUrbanProps(
      chunk, roads.roundabouts, anchorLat, anchorLon, metersPerLat, metersPerLon, trace, {...tracedCorridor, roads: roads.civilGroundAudit.status==='replaced'?[]:corridor.roads.filter((road) => ownsRoad(road.road.id))}, ownsWaterway,tracedCorridor,nativeGroundClear,roadBuildings
    );
    trackReturnedGeometries(props,geometries);
    profile?.enterMesh('propProjection');
    addMesh(props.waterSurface, this.materials.canalWaterMat, false, true);
    addMesh(props.embankmentConcrete, this.materials.concreteStructMat, false, true);
    // Publish an actual tidal bed before admitting the matching terrain cutout.
    addMesh(props.riverBed??null, this.materials.unpavedMat, false, true);
    addMesh(props.drainCovers, this.materials.concreteStructMat, false, true, true);
    addMesh(props.steelFurniture, this.materials.steelTrussMat, true, true);
    addMesh(props.yellowGuardrail, this.materials.guardrailYellowMat, true, true);
    addMesh(props.lampHeadGeo, this.foliage.lampHeadMat, false, false);

    // 5. Build civic & coastal landmarks
    profile?.enterMesh('landmarks');
    const landmarks = buildChunkLandmarks(
      chunk, anchorLat, anchorLon, metersPerLat, metersPerLon, trace
    );
    trackReturnedGeometries(landmarks,geometries);
    profile?.enterMesh('landmarkProjection');
    addMesh(landmarks.painted, this.materials.accentPaintedMat, true, true);
    addMesh(landmarks.concrete, this.materials.concreteStructMat, true, true);
    addMesh(landmarks.steel, this.materials.steelTrussMat, true, true);
    addMesh(landmarks.glass, this.materials.buildingWindowMat, false, false);
    addMesh(landmarks.beacon, this.foliage.lampHeadMat, false, false);

    profile?.enterMesh('instances');
    addInstanced(this.foliage.palmTrunk, this.foliage.palmTrunkMat, props.palmMatrices, true);
    addInstanced(this.foliage.palmCrown, this.foliage.palmCrownMat, props.palmMatrices, true);
    addInstanced(this.foliage.treeTrunk, this.foliage.treeTrunkMat, props.treeMatrices, true);
    addInstanced(this.foliage.treeCrown, this.foliage.treeCrownMat, props.treeMatrices, true);
    if (!this.isSoftwareGl) addInstanced(this.foliage.shrub, this.foliage.shrubMat, props.shrubMatrices, false);

    // 6. Register 1:1 synchronized physical collision bundle in WorldCollisionSystem
    // Register physical leaf poses alongside the static wall/window assembly.
    profile?.enterMesh('support');
    const doorResident=this.doorRuntime.prepare(chunk.id,group,buildings.entryDoors,
      [...roads.barriers,...props.barriers,...buildings.interiorBarriers],projection,this.materials.doorTrimMat,geometries);
    const collisionBundle: ChunkCollisionBundle = {
      chunkId: chunk.id,
      minLat: chunk.bounds.minLat,
      maxLat: chunk.bounds.maxLat,
      minLon: chunk.bounds.minLon,
      maxLon: chunk.bounds.maxLon,
      strips: [...roads.strips, ...props.promenadeStrips,...buildings.interiorStrips],
      disks: roads.disks,
      barriers: this.doorRuntime.preparedBarriers(doorResident),
      buildings: [...buildings.colliders, ...roads.monumentColliders,...mileposts.colliders],
      culvertCount: corridor.culverts.length,
    };

    profile?.enterMesh('finalize');
    const entry: LoadedChunkGpu = {
      id: chunk.id,
      data: chunk,
      // A decoded packet bypasses the local sampler. Invalidate conservatively
      // on every elevation revision rather than trusting a partial trace.
      elevationTrace:architecture?.packet?{...trace.finish(),overflow:true}:trace.finish(),
      elevationRevision:this.pipeline.getElevationRevision(),
      doorResident,
      group,
      anchorLat,
      anchorLon,
      metersPerLat,
      metersPerLon,
      anchorEcef,
      walkableBridges: roads.walkableBridges,
      buildingRecords: buildings.inspectRecords,
      corridor,
      ownedWaterwayIds:new Set(corridor.waterwaySegments.filter(s=>ownsWaterway(s.waterwayId)).map(s=>s.waterwayId)),
      ownedCanals:corridor.waterwaySegments.filter(s=>(s.kind==='canal'||(s.kind==='river'&&!s.inlandRiver))&&ownsWaterway(s.waterwayId)),
      civilCrossingAudit:roads.civilCrossingAudit,
      civilGroundAudit:roads.civilGroundAudit,
      nativeGroundClear,
      collisionBundle,
      debugOverlays: null,
      geometries,
      signBatches,
      // Retain the exact building-only index already used by this prop build.
      buildingClear:props.buildingClear,
    };
    return entry;
    }catch(error){
      profile?.enterMesh('cleanup');
      // No candidate is visible or registered; release only its owned resources.
      try{releaseChunkResources(group,geometries,signBatches,null);}catch(cleanup){throw new AggregateError([error,cleanup],"Chunk construction and cleanup failed");}
      throw error;
    }
  }
