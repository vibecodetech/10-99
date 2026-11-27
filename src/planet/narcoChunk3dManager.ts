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
 *   - All geometries, overlays, and colliders are cleaned up on eviction/flush.
 * Limitations:
 *   - Active 3D street/building streaming operates below 4,500 m camera ASL.
 */

import * as THREE from 'three';

import {FloatingOrigin} from '../geodesy/floatingOrigin.ts';
import {geodeticToEcef, setEnuQuaternion} from '../geodesy/wgs84.ts';
import {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import type {
  EcefVec3,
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
import {buildChunkRoadsGeometry} from './chunkRoadBuilder.ts';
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

const MAX_GPU_CHUNKS = 16;

interface LoadedChunkGpu {
  id: string;
  data: NarcoChunkData;
  group: THREE.Group;
  anchorLat: number;
  anchorLon: number;
  metersPerLat: number;
  metersPerLon: number;
  anchorEcef: EcefVec3;
  walkableBridges: WalkableBridgeDeck[];
  buildingRecords: BuildingInspectRecord[];
  corridor: ResolvedChunkCorridor;
  collisionBundle: ChunkCollisionBundle;
  debugOverlays: ChunkDebugOverlays | null;
  geometries: THREE.BufferGeometry[];
  lastUsedMs: number;
}

export class NarcoChunk3dManager extends THREE.Group {
  readonly collision = new WorldCollisionSystem();
  private readonly loaded = new Map<string, LoadedChunkGpu>();
  private readonly tempQuat = new THREE.Quaternion();
  private readonly materials: WorldMaterialSet;
  private readonly debugMats: InfraDebugMaterials;
  private readonly foliage: SharedUrbanFoliageGeos;
  private readonly unsubscribeRepo: () => void;
  private debugOptions: InfrastructureDebugOptions = {
    collisionOverlay: false,
    topologyOverlay: false,
    roadWireframe: false,
    waterwayOverlay: false,
  };
  private revision = 0;
  private lastBuildMs = 0;

  constructor(
    private readonly pipeline: GeospatialPipeline,
    private readonly isSoftwareGl = false
  ) {
    super();
    this.name = 'NarcoPersistentChunks3D';
    this.materials = createWorldMaterialSet();
    this.debugMats = createInfraDebugMaterials();
    this.foliage = createSharedUrbanFoliageGeos();
    this.unsubscribeRepo = narcoWorldRepo.subscribe(() => {
      this.revision++;
    });
  }

  setInfraDebugOptions(next: Partial<InfrastructureDebugOptions>): void {
    this.debugOptions = {...this.debugOptions, ...next};
    this.materials.asphaltMat.wireframe = this.debugOptions.roadWireframe;
    this.materials.curbMat.wireframe = this.debugOptions.roadWireframe;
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
    this.visible = show;
    if (!show) {
      for (const id of this.loaded.keys()) this.collision.setChunkActive(id, false);
      return;
    }

    const radiusCells = cameraAltMeters > 900 ? 2 : 1;
    let chunks = narcoWorldRepo.getActiveChunksAround(latDeg, lonDeg, radiusCells);
    if (this.isSoftwareGl && chunks.length > 1) {
      chunks = [...chunks]
        .sort((a, b) => {
          const acLat = (a.bounds.minLat + a.bounds.maxLat) * 0.5;
          const acLon = (a.bounds.minLon + a.bounds.maxLon) * 0.5;
          const bcLat = (b.bounds.minLat + b.bounds.maxLat) * 0.5;
          const bcLon = (b.bounds.minLon + b.bounds.maxLon) * 0.5;
          const da = (acLat - latDeg) * (acLat - latDeg) + (acLon - lonDeg) * (acLon - lonDeg);
          const db = (bcLat - latDeg) * (bcLat - latDeg) + (bcLon - lonDeg) * (bcLon - lonDeg);
          return da - db;
        })
        .slice(0, 1);
    }
    const activeIds = new Set(chunks.map((c) => c.id));
    const now = performance.now();

    const missing: NarcoChunkData[] = [];
    for (const chunk of chunks) {
      const existing = this.loaded.get(chunk.id);
      if (existing) {
        existing.lastUsedMs = now;
        existing.group.visible = true;
        this.collision.setChunkActive(chunk.id, true);
      } else {
        missing.push(chunk);
      }
    }

    if (missing.length > 0) {
      // Prioritize closest/player chunk first and budget GPU builds per frame to avoid spawn/teleport stalls
      missing.sort((a, b) => {
        const acLat = (a.bounds.minLat + a.bounds.maxLat) * 0.5;
        const acLon = (a.bounds.minLon + a.bounds.maxLon) * 0.5;
        const bcLat = (b.bounds.minLat + b.bounds.maxLat) * 0.5;
        const bcLon = (b.bounds.minLon + b.bounds.maxLon) * 0.5;
        const da = (acLat - latDeg) * (acLat - latDeg) + (acLon - lonDeg) * (acLon - lonDeg);
        const db = (bcLat - latDeg) * (bcLat - latDeg) + (bcLon - lonDeg) * (bcLon - lonDeg);
        return da - db;
      });
      const playerChunkMissing =
        latDeg >= missing[0].bounds.minLat &&
        latDeg <= missing[0].bounds.maxLat &&
        lonDeg >= missing[0].bounds.minLon &&
        lonDeg <= missing[0].bounds.maxLon;
      const canBuild =
        !this.isSoftwareGl || playerChunkMissing || now - this.lastBuildMs >= 300;
      if (canBuild) {
        const maxBuilds = this.isSoftwareGl ? 1 : 2;
        const count = Math.min(maxBuilds, missing.length);
        for (let i = 0; i < count; i++) {
          this.buildChunkGpu(missing[i], now);
          this.revision++;
        }
        this.lastBuildMs = performance.now();
      }
    }

    for (const [id, entry] of this.loaded) {
      const isActive = activeIds.has(id);
      entry.group.visible = isActive;
      this.collision.setChunkActive(id, isActive);
      if (isActive) {
        origin.ecefToLocal(entry.anchorEcef, entry.group.position);
      }
    }

    this.evictIfNeeded(activeIds);
  }

  private buildChunkGpu(chunk: NarcoChunkData, now: number): void {
    const anchorLat = (chunk.bounds.minLat + chunk.bounds.maxLat) * 0.5;
    const anchorLon = (chunk.bounds.minLon + chunk.bounds.maxLon) * 0.5;
    const anchorEcef: EcefVec3 = {x: 0, y: 0, z: 0};
    geodeticToEcef(anchorLat, anchorLon, 0, anchorEcef);

    const metersPerLat = 111_132.0;
    const metersPerLon = Math.max(
      10_000,
      111_320.0 * Math.cos((anchorLat * Math.PI) / 180)
    );

    const group = new THREE.Group();
    group.name = `NarcoChunk_${chunk.id}`;
    setEnuQuaternion(anchorLat, anchorLon, this.tempQuat);
    group.quaternion.copy(this.tempQuat);

    const geometries: THREE.BufferGeometry[] = [];
    const addMesh = (
      geo: THREE.BufferGeometry | null,
      mat: THREE.Material,
      castShadow: boolean,
      receiveShadow = true
    ): void => {
      if (!geo) return;
      geometries.push(geo);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = castShadow;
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
      for (let i = 0; i < matrices.length; i++) inst.setMatrixAt(i, matrices[i]);
      inst.instanceMatrix.needsUpdate = true;
      inst.castShadow = castShadow;
      inst.receiveShadow = true;
      group.add(inst);
    };

    // 1. Resolve unified corridor & hydrology topology ONCE per chunk
    const corridor = resolveChunkCorridorTopology(
      chunk, anchorLat, anchorLon, metersPerLat, metersPerLon, this.pipeline
    );

    // 2. Build synchronized road/sidewalk/median/culvert/bridge meshes & colliders
    const roads = buildChunkRoadsGeometry(
      chunk, anchorLat, anchorLon, metersPerLat, metersPerLon, this.pipeline, corridor
    );
    addMesh(roads.asphalt, this.materials.asphaltMat, false, true);
    addMesh(roads.curb, this.materials.curbMat, false, true);
    addMesh(roads.redCurb, this.materials.redCurbMat, false, true);
    addMesh(roads.laneWhite, this.materials.laneWhiteMat, false, true);
    addMesh(roads.laneYellow, this.materials.laneYellowMat, false, true);
    addMesh(roads.bridgeWalkways, this.materials.concreteStructMat, true, true);
    addMesh(roads.concrete, this.materials.concreteStructMat, true, true);
    addMesh(roads.steel, this.materials.steelTrussMat, true, true);
    addMesh(roads.turf, this.materials.roundaboutTurfMat, false, true);
    addMesh(roads.flagCloth, this.materials.flagClothMat, true, false);

    // 3. Build 1:1 architectural buildings
    const buildings = buildChunkBuildingsGeometry(
      chunk, anchorLat, anchorLon, metersPerLat, metersPerLon, this.pipeline
    );
    addMesh(buildings.walls, this.materials.buildingWallMat, true, true);
    addMesh(buildings.roofs, this.materials.buildingRoofMat, true, true);
    addMesh(buildings.windows, this.materials.buildingWindowMat, false, false);
    addMesh(buildings.doorsTrim, this.materials.doorTrimMat, false, true);
    addMesh(buildings.accentPainted, this.materials.accentPaintedMat, false, true);
    addMesh(buildings.concreteSteps, this.materials.concreteStructMat, false, true);

    // 4. Build coordinated canals, anchored railings (+ barriers), lamps & greenery
    const props = buildChunkUrbanProps(
      chunk, roads.roundabouts, anchorLat, anchorLon, metersPerLat, metersPerLon, this.pipeline, corridor
    );
    addMesh(props.waterSurface, this.materials.canalWaterMat, false, true);
    addMesh(props.embankmentConcrete, this.materials.concreteStructMat, false, true);
    addMesh(props.steelFurniture, this.materials.steelTrussMat, true, true);
    addMesh(props.yellowGuardrail, this.materials.guardrailYellowMat, true, true);
    addMesh(props.lampHeadGeo, this.foliage.lampHeadMat, false, false);

    // 5. Build civic & coastal landmarks
    const landmarks = buildChunkLandmarks(
      chunk, anchorLat, anchorLon, metersPerLat, metersPerLon, this.pipeline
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
    addInstanced(this.foliage.shrub, this.foliage.shrubMat, props.shrubMatrices, false);

    // 6. Register 1:1 synchronized physical collision bundle in WorldCollisionSystem
    const collisionBundle: ChunkCollisionBundle = {
      chunkId: chunk.id,
      minLat: chunk.bounds.minLat,
      maxLat: chunk.bounds.maxLat,
      minLon: chunk.bounds.minLon,
      maxLon: chunk.bounds.maxLon,
      strips: [...roads.strips, ...props.promenadeStrips],
      disks: roads.disks,
      barriers: [...roads.barriers, ...props.barriers],
      buildings: buildings.colliders,
      culvertCount: corridor.culverts.length,
    };
    this.collision.registerChunk(collisionBundle);

    const entry: LoadedChunkGpu = {
      id: chunk.id,
      data: chunk,
      group,
      anchorLat,
      anchorLon,
      metersPerLat,
      metersPerLon,
      anchorEcef,
      walkableBridges: roads.walkableBridges,
      buildingRecords: buildings.inspectRecords,
      corridor,
      collisionBundle,
      debugOverlays: null,
      geometries,
      lastUsedMs: now,
    };
    this.applyDebugOverlaysToEntry(entry);

    this.add(group);
    this.loaded.set(chunk.id, entry);
  }

  private evictIfNeeded(activeIds: Set<string>): void {
    if (this.loaded.size <= MAX_GPU_CHUNKS) return;
    const inactive = [...this.loaded.values()]
      .filter((e) => !activeIds.has(e.id))
      .sort((a, b) => a.lastUsedMs - b.lastUsedMs);

    while (this.loaded.size > MAX_GPU_CHUNKS && inactive.length > 0) {
      const victim = inactive.shift()!;
      this.disposeEntry(victim);
      this.loaded.delete(victim.id);
    }
  }

  private disposeEntry(entry: LoadedChunkGpu): void {
    this.remove(entry.group);
    for (const g of entry.geometries) g.dispose();
    if (entry.debugOverlays) {
      for (const g of entry.debugOverlays.geometries) g.dispose();
    }
    this.collision.unregisterChunk(entry.id);
  }

  getWalkableBridges(): WalkableBridgeDeck[] {
    const decks: WalkableBridgeDeck[] = [];
    for (const entry of this.loaded.values()) {
      if (!entry.group.visible) continue;
      for (const d of entry.walkableBridges) decks.push(d);
    }
    return decks;
  }

  inspectNearestBuilding(lat: number, lon: number, maxRadiusM = 85): BuildingInspectRecord | null {
    const cosLat = Math.max(0.1, Math.cos((lat * Math.PI) / 180));
    const mLat = 111_132.0;
    const mLon = 111_320.0 * cosLat;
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

  isPointOccupied(lat: number, lon: number): boolean {
    const cosLat = Math.max(0.1, Math.cos((lat * Math.PI) / 180));
    const mLat = 111_132.0;
    const mLon = 111_320.0 * cosLat;

    for (const entry of this.loaded.values()) {
      if (!entry.group.visible) continue;
      const b = entry.data.bounds;
      if (lat < b.minLat || lat > b.maxLat || lon < b.minLon || lon > b.maxLon) continue;
      for (const road of entry.data.roads) {
        const half = Math.max(3.5, (road.width || 6) * 0.5) + 2.4;
        for (let i = 0; i < road.coords.length - 1; i++) {
          const ax = (road.coords[i][1] - lon) * mLon;
          const ay = (road.coords[i][0] - lat) * mLat;
          const bx = (road.coords[i + 1][1] - lon) * mLon;
          const by = (road.coords[i + 1][0] - lat) * mLat;
          const dx = bx - ax;
          const dy = by - ay;
          const lenSq = dx * dx + dy * dy;
          const t = lenSq > 1e-4 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq)) : 0;
          if (Math.hypot(ax + t * dx, ay + t * dy) <= half) return true;
        }
      }
      for (const bld of entry.data.buildings) {
        if (Math.hypot((bld.center[1] - lon) * mLon, (bld.center[0] - lat) * mLat) < 11) return true;
      }
      for (const ww of entry.data.waterways) {
        const half = Math.max(3.0, (ww.width || 10) * 0.5) + 1.5;
        for (let i = 0; i < ww.coords.length - 1; i++) {
          const ax = (ww.coords[i][1] - lon) * mLon;
          const ay = (ww.coords[i][0] - lat) * mLat;
          const bx = (ww.coords[i + 1][1] - lon) * mLon;
          const by = (ww.coords[i + 1][0] - lat) * mLat;
          const dx = bx - ax;
          const dy = by - ay;
          const lenSq = dx * dx + dy * dy;
          const t = lenSq > 1e-4 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq)) : 0;
          if (Math.hypot(ax + t * dx, ay + t * dy) <= half) return true;
        }
      }
    }
    return false;
  }

  flushGpuCache(): void {
    for (const entry of this.loaded.values()) {
      this.disposeEntry(entry);
    }
    this.loaded.clear();
    this.collision.clear();
    this.revision++;
  }

  dispose(): void {
    this.unsubscribeRepo();
    this.flushGpuCache();
    this.materials.dispose();
    this.debugMats.dispose();
    this.foliage.dispose();
  }
}
