/**
 * File: src/planet/terrainQuadtree.ts — planetary terrain orchestration.
 * Purpose: select and render persistent WGS84 terrain representations.
 * Responsibilities: tile cache, culling, mesh lifecycle and material state.
 * Non-responsibilities: physical player coordinates, source acquisition.
 * Layer/state: L3; owns tile cache, frontier and render material.
 * Depends on: terrainTile.ts, terrainBufferStorage.ts, terrainCoverage.ts, terrainMaterial.ts, earthTextureBaker.ts,
 * ../world/streaming/residentVictim.ts,
 * ../geodesy/wgs84.ts, ../geodesy/floatingOrigin.ts, ../geospatial/geospatialPipeline.ts,
 * ../geospatial/urbanTerrainPolicy.ts, ../constants.ts, ../types.ts, three.
 * Consumers: earthSceneScript.ts; tests/terrain-coverage.ts exercises selection helper.
 * Public surface: TerrainQuadtree, updateStreaming, syncRenderState, getStats,
 * prewarmAround, clearTileCache, setWireframe, setLodHeatMode, dispose.
 * Units: ECEF metres, geodetic altitude and camera bed clearance metres, milliseconds, tile levels.
 * R94: shader absolute altitude is distinct from ground-relative detail; orbital
 * culling/refinement continues to use geodetic altitude and ECEF distance.
 * Invariants: ready roots pinned, full sibling readiness before refinement;
 * visible stale urban or national DEM samples refresh before optional finer tiles; previous
 * mesh retained until replacement is ready; no permanent data deletion or runtime external requests.
 * R97: enforce the resident tile count before publication, protect current meshes
 * and consulted fallback/sibling tiles, prune obsolete hierarchy metadata;
 * admission pressure defers detail rather than opening coverage holes.
 * Lifecycle: bounded synchronous tile work; individual tile may exceed budget.
 * R98: terrainBufferStorage.ts bounds declared retained and detached CPU typed-array
 * bytes; countCapacity may be reduced by explicit byte budget.
 * Limit: one detached geometry may overlap an evictable resident during staging;
 * accounted backing buffers are not process RAM, textures or GPU byte budgets.
 * Failures/limits: coarse fallback not survey quality; worker/GPU timing unverified.
 * Tests: tests/terrain-coverage.ts, tests/terrain-cache-admission.ts, tests/terrain-buffer-budget.ts,
 * urban-engine-continuity.ts, inland-terrain-continuity.ts.
 * v0.1.39 depends on persistentTerrainRefresh.ts.
 * Knowledge: .aistudio/knowledge/project_engineering_reference/artifacts/planetary-continuity.md;
 * CHANGELOG.md (0.1.7-alpha).
 * Status: implemented, full flight acceptance not verified.
 */
import * as THREE from 'three';
import {selectTerrainFrontier,shouldRefineTerrain,buildWithinBudget} from './terrainCoverage.ts';
import {TerrainBufferStorage,terrainBufferCapacity} from './terrainBufferStorage.ts';
import {selectResidentVictim} from '../world/streaming/residentVictim.ts';
import {createTerrainMaterial,type TerrainShaderUniforms} from './terrainMaterial.ts';
import {needsUrbanTileRefresh} from '../geospatial/urbanTerrainPolicy.ts';
import {needsNationalTerrainRefresh} from '../geospatial/persistentTerrainRefresh.ts';

import {WGS84_A, WGS84_B} from '../constants.ts';
import {FloatingOrigin} from '../geodesy/floatingOrigin.ts';
import {
  cubeFaceUvToUnitDir,
  ecefToGeodetic,
  geodeticToEcef,
  unitDirToLatLon,
} from '../geodesy/wgs84.ts';
import {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import {EcefVec3} from '../types.ts';
import {BakedEarthTextures, bakeOfflineEarthTextures} from './earthTextureBaker.ts';
import {
  buildTerrainTile,
  BuiltTerrainTile,
  makeTileId,
  TerrainTileKey,
} from './terrainTile.ts';

interface QuadNode {
  key: TerrainTileKey;
  id: string;
  centerEcef: EcefVec3;
  centerNormal: EcefVec3;
  approxSpanMeters: number;
  children: QuadNode[] | null;
}

const MAX_LOD_LEVEL = 13;
const MAX_CACHED_TILES = 760;
const BUILDS_PER_FRAME = 10;


/**
 * Hierarchical Cube-Sphere Quadtree Planetary Streaming Manager.
 *
 * Dynamically subdivides Earth's 6 WGS84 cube-sphere faces from orbital scale
 * (level 0, ~10,000 km) down to street-adjacent patches (level 13, ~1.2 km).
 *
 * Orbital & Ground Visual Upgrades:
 * - Seam-free spherical projection of offline baked satellite albedo, 3D Sobel
 *   topographic relief normals, ocean specular glint mask, night-side city lights,
 *   and drifting cloud shadows from space.
 * - FrontSide culling with outward-wound skirts (zero backface bleed-through).
 * - Analytical circular local-patch cutout (`uLocalCutoutCenter/Radius`) so
 *   quadtree tiles never overlap or z-fight with LocalEnvironment's micro-terrain.
 */
export class TerrainQuadtree extends THREE.Group {
  private readonly roots: QuadNode[] = [];
  private readonly tileCache = new Map<string, BuiltTerrainTile>();
  private readonly buffers:TerrainBufferStorage;
  private readonly cacheCapacity:number;
  private readonly activeMeshes = new Map<string, THREE.Mesh>();
  private readonly buildQueue: TerrainTileKey[] = [];
  private readonly queuedIds = new Set<string>();
  private readonly earthTextures: BakedEarthTextures;
  private readonly material: THREE.MeshStandardMaterial;
  private readonly shaderUniforms: TerrainShaderUniforms;

  private readonly splitHistory=new Set<string>();
  private frameCounter = 0;
  private lodHeatEnabled = false;
  private lastActiveCount = 0;
  private lastBuildMs=0;
  private lastBuildCount=0;
  private lastAdmissionDenials=0;
  private lastCoverageFailures=0;
  private lastMaxLod = 0;
  private lastTriangles = 0;

  private readonly frustum = new THREE.Frustum();
  private readonly projScreenMatrix = new THREE.Matrix4();
  private readonly tempSphere = new THREE.Sphere();
  private readonly tempLocalPos = new THREE.Vector3();

  private readonly maxLodLevel: number;
  private readonly defaultBuildsPerFrame: number;

  constructor(
    private readonly pipeline: GeospatialPipeline,
    isSoftwareGl = false,
    countCapacity=MAX_CACHED_TILES,
    bufferCapacityBytes=terrainBufferCapacity(countCapacity),
  ) {
    super();
    // Six root faces are mandatory; callers may lower, not exceed, the established cap.
    if(!Number.isSafeInteger(countCapacity)||countCapacity<6||countCapacity>MAX_CACHED_TILES)
      throw new RangeError('Invalid terrain cache capacity');
    this.buffers=new TerrainBufferStorage(countCapacity,bufferCapacityBytes);
    this.cacheCapacity=this.buffers.residentCapacity;
    this.name = 'WGS84TerrainQuadtree';
    this.maxLodLevel = isSoftwareGl ? 9 : MAX_LOD_LEVEL;
    this.defaultBuildsPerFrame = isSoftwareGl ? 3 : BUILDS_PER_FRAME;
    this.earthTextures = bakeOfflineEarthTextures(pipeline, isSoftwareGl);

    // Shader presentation is independently maintained from terrain residency.
    const render=createTerrainMaterial(this.earthTextures);
    this.shaderUniforms=render.uniforms;
    this.material=render.material;

    for (let face = 0; face < 6; face++) {
      this.roots.push(this.createNode({face, level: 0, x: 0, y: 0}));
    }
    this.ensureRootCoverage();
  }

  /** Pinned coarse faces are always available before a frame is published. */
  private ensureRootCoverage():void {
    for(const node of this.roots)if(!this.tileCache.has(node.id)){
      this.tileCache.set(node.id,this.buildAccountedTile(node.key));
    }
  }

  /** Reserve known backing allocations before construction, including detached staging. */
  private buildAccountedTile(key:TerrainTileKey):BuiltTerrainTile{
    return this.buffers.build(()=>buildTerrainTile(key,this.pipeline,this.lodHeatEnabled));
  }

  private createNode(key: TerrainTileKey): QuadNode {
    const span = 2.0 / (1 << key.level);
    const uMid = -1.0 + (key.x + 0.5) * span;
    const vMid = -1.0 + (key.y + 0.5) * span;
    const dir = cubeFaceUvToUnitDir(key.face, uMid, vMid);
    const {latDeg, lonDeg} = unitDirToLatLon(dir.x, dir.y, dir.z);
    const centerEcef = geodeticToEcef(latDeg, lonDeg, 0);
    return {
      key,
      id: makeTileId(key),
      centerEcef,
      centerNormal: dir,
      approxSpanMeters: (Math.PI * 0.5 * WGS84_A) / (1 << key.level),
      children: null,
    };
  }

  setWireframe(enabled: boolean): void {
    this.material.wireframe = enabled;
  }

  setLodHeatMode(enabled: boolean): void {
    if (this.lodHeatEnabled === enabled) return;
    this.lodHeatEnabled = enabled;
    this.shaderUniforms.uLodHeat.value = enabled ? 1.0 : 0.0;
    this.clearTileCache();
    this.ensureRootCoverage();
  }

  /**
   * Synchronizes orbital lighting, time, camera altitude, and the LocalEnvironment
   * circular cutout window with its geodetic up vector, so the same footprint
   * remains applicable on mountains (R96; tests/local-terrain-surface.ts).
   */
  syncRenderState(
    sunDir: THREE.Vector3,
    elapsedSec: number,
    viewHeight: {absoluteAltitudeM:number;altitudeAglM:number},
    localCutoutCenter: THREE.Vector3 | null,
    localCutoutRadius: number,
    urbanWaterHandoff=false,
    localCutoutUp?:THREE.Vector3,
  ): void {
    // Validate the two height references before publishing any shader state.
    if(!Number.isFinite(viewHeight.absoluteAltitudeM)||!Number.isFinite(viewHeight.altitudeAglM)||viewHeight.altitudeAglM<0)throw new RangeError("Invalid terrain view height");
    // A visible patch needs its actual geodetic basis, not a tile radial
    // vector. Validate the complete cutout before publishing any uniform.
    if(!Number.isFinite(localCutoutRadius)||localCutoutRadius<0||
      (localCutoutRadius>1&&(!localCutoutCenter||!localCutoutUp||
       ![...localCutoutCenter.toArray(),...localCutoutUp.toArray()].every(Number.isFinite)||Math.abs(localCutoutUp.lengthSq()-1)>1e-6)))
      throw new RangeError('Invalid local terrain cutout');
    this.shaderUniforms.uSunDir.value.copy(sunDir);
    this.shaderUniforms.uTime.value = elapsedSec;
    this.shaderUniforms.uCamAlt.value = viewHeight.absoluteAltitudeM;
    this.shaderUniforms.uCamAgl.value = viewHeight.altitudeAglM;
    this.shaderUniforms.uUrbanWaterHandoff.value=urbanWaterHandoff?1:0;
    if (localCutoutCenter && localCutoutRadius > 1) {
      this.shaderUniforms.uLocalCutoutCenter.value.copy(localCutoutCenter);
      this.shaderUniforms.uLocalCutoutUp.value.copy(localCutoutUp!);
      this.shaderUniforms.uLocalCutoutRadius.value = localCutoutRadius;
    } else {
      this.shaderUniforms.uLocalCutoutRadius.value = 0;
    }
  }

  getEarthTextureDimensions(): {width: number; height: number} {
    return {width: this.earthTextures.width, height: this.earthTextures.height};
  }

  clearTileCache(): void {
    for (const mesh of this.activeMeshes.values()) {
      this.remove(mesh);
    }
    this.activeMeshes.clear();
    for (const tile of this.tileCache.values()) {
      this.buffers.retire(tile);
    }
    this.tileCache.clear();
    this.buildQueue.length = 0;
    this.queuedIds.clear();
    this.splitHistory.clear();
    // Deterministic children are metadata, not persisted terrain. A full flush
    // must not keep the previously explored hierarchy alive.
    for(const root of this.roots)root.children=null;
    // Diagnostic snapshots must not describe the discarded draw frontier.
    this.lastActiveCount=0;this.lastTriangles=0;this.lastMaxLod=0;
    this.lastBuildCount=0;this.lastBuildMs=0;this.lastCoverageFailures=0;this.lastAdmissionDenials=0;
  }

  /**
   * Synchronously pre-warms root & target-area tiles (used on initial Belize spawn
   * and developer teleportation so the world appears solid immediately).
   */
  prewarmAround(cameraEcef: EcefVec3, camera: THREE.Camera, origin: FloatingOrigin): void {
    for (let pass = 0; pass < 10; pass++) {
      this.updateStreaming(cameraEcef, camera, origin, 24);
      if (this.buildQueue.length === 0) break;
    }
  }

  updateStreaming(
    cameraEcef: EcefVec3,
    camera: THREE.Camera,
    origin: FloatingOrigin,
    maxBuildsThisFrame = this.defaultBuildsPerFrame,
  ): void {
    this.frameCounter += 1;
    this.ensureRootCoverage();

    camera.updateMatrixWorld(true);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    this.projScreenMatrix.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    this.frustum.setFromProjectionMatrix(this.projScreenMatrix);

    const camRadius = Math.hypot(cameraEcef.x, cameraEcef.y, cameraEcef.z);
    // Use ellipsoidal geodetic altitude, not radius minus polar radius.
    const camAltitude = Math.max(1.0,ecefToGeodetic(cameraEcef.x,cameraEcef.y,cameraEcef.z).altMeters);
    const effectiveHorizonR = WGS84_B - 18_000;
    const horizonCos = Math.min(
      0.985,
      effectiveHorizonR / Math.max(effectiveHorizonR + 1, camRadius),
    );

    const desiredIds = new Set<string>();
    // Keep the old draw frontier and every consulted ready fallback/sibling
    // protected until the new frame has committed. Newly staged tiles join it.
    const protectedIds=new Set(this.activeMeshes.keys());
    const nextSplits=new Set<string>();
    this.buildQueue.length = 0;
    this.queuedIds.clear();

    let maxLod = 0;
    this.lastCoverageFailures=0;

    for (let i = 0; i < this.roots.length; i++) {
      this.traverseNode(
        this.roots[i],
        cameraEcef,
        camRadius,
        camAltitude,
        horizonCos,
        origin,
        desiredIds,
        protectedIds,
        nextSplits,
        (lvl) => {
          if (lvl > maxLod) maxLod = lvl;
        },
      );
    }

    // Retain hysteresis and child metadata only for currently requested splits.
    // Revisiting a region reconstructs these cheap deterministic nodes; cached
    // geometry is independent and remains eligible for reuse.
    for(const root of this.roots)this.pruneBranches(root,nextSplits);
    this.splitHistory.clear();
    for(const id of nextSplits)this.splitHistory.add(id);
    this.buildQueue.sort((a, b) => a.level - b.level);
    // Keep stale visible geometry until its replacement is built. Share the
    // existing frame budget; do not clear all roots when detail data hydrates.
    const revision=this.pipeline.getElevationRevision();
    const demRevision=this.pipeline.getDemRevision();
    const stale:TerrainTileKey[]=[];
    for(const id of desiredIds){
      const tile=this.tileCache.get(id);if(!tile)continue;
      // A tile may sample mapped city hydrology even when its centre is outside
      // the correction envelope or its level is below the detailed threshold.
      // All currently registered national/urban source coverage now uses mapped
      // hydrology independent of render LOD. Refresh its cached physical vertices
      // on source revisions, within the existing bounded build scheduler.
      if(needsUrbanTileRefresh(tile.elevationRevision,revision,tile.samplesUrbanTerrain||tile.samplesNationalTerrain)||
         needsNationalTerrainRefresh(tile.demRevision,demRevision,tile.samplesNationalTerrain))stale.push(tile.key);
    }
    // Limit main-thread work by elapsed time as well as tile count. Root
    // coverage remains visible while delayed detail builds complete.
    // Refresh displayed stale data before optional finer geometry. Include these
    // keys in the reported queue so prewarming does not stop on an empty detail queue.
    this.buildQueue.unshift(...stale);
    const buildStart=performance.now();
    this.lastBuildCount=0;
    this.lastAdmissionDenials=0;
    buildWithinBudget(this.buildQueue,maxBuildsThisFrame,maxBuildsThisFrame===24?18:5,()=>performance.now(),key=>{
      const id = makeTileId(key);
      const previous=this.tileCache.get(id);
      if(previous&&previous.elevationRevision===revision&&previous.demRevision===demRevision)return;
      // A replacement uses its existing resident slot. New detail first needs
      // a free slot or a safe victim; never exceed the cap then repair afterward.
      const needsSlot=!previous&&this.tileCache.size>=this.cacheCapacity;
      const victim=needsSlot?selectResidentVictim(this.tileCache.values(),
        t=>t.key.level>3&&!protectedIds.has(t.id),t=>t.lastUsedFrame,t=>t.id):null;
      if(needsSlot&&!victim){this.lastAdmissionDenials++;return;}
      // Build before removing an inactive victim so a throwing builder cannot
      // discard the old representation. This stages at most one extra tile.
      const built=this.buildAccountedTile(key);
      built.lastUsedFrame=this.frameCounter;
      if(victim){
        this.tileCache.delete(victim.id);
        this.buffers.retire(victim);
      }
      this.tileCache.set(id,built);
      protectedIds.add(id);
      const mesh=this.activeMeshes.get(id);
      if(mesh)mesh.geometry=built.geometry;
      if(previous)this.buffers.retire(previous);
      this.lastBuildCount++;
    });
    this.lastBuildMs=performance.now()-buildStart;

    for (const [id, mesh] of this.activeMeshes.entries()) {
      if (!desiredIds.has(id)) {
        this.remove(mesh);
        this.activeMeshes.delete(id);
      }
    }

    let totalTriangles = 0;
    for (const id of desiredIds) {
      const tile = this.tileCache.get(id);
      if (!tile) continue;
      tile.lastUsedFrame = this.frameCounter;
      let mesh = this.activeMeshes.get(id);
      if (!mesh) {
        mesh = new THREE.Mesh(tile.geometry, this.material);
        mesh.receiveShadow = true;
        mesh.castShadow = false;
        mesh.frustumCulled = false;
        this.add(mesh);
        this.activeMeshes.set(id, mesh);
      }
      origin.ecefToLocal(tile.centerEcef, mesh.position);
      totalTriangles += tile.triangleCount;
    }

    this.lastActiveCount = this.activeMeshes.size;
    this.lastMaxLod = maxLod;
    this.lastTriangles = totalTriangles;
  }

  private traverseNode(
    node: QuadNode,
    cameraEcef: EcefVec3,
    camRadius: number,
    camAltitude: number,
    horizonCos: number,
    origin: FloatingOrigin,
    desiredIds: Set<string>,
    protectedIds:Set<string>,
    nextSplits:Set<string>,
    onLod: (level: number) => void,
  ): void {
    // Select an atomic coverage frontier; never expose only cached siblings.
    // Culling applies to ready nodes only, not to the existence of the world.
    const covered=selectTerrainFrontier(node,n=>{
      // A ready ancestor or sibling participates in this frame's coverage even
      // when the selected draw frontier uses a deeper descendant.
      const ready=this.tileCache.has(n.id);
      if(ready)protectedIds.add(n.id);
      return ready;
    },n=>{
      const dot=(n.centerNormal.x*cameraEcef.x+n.centerNormal.y*cameraEcef.y+n.centerNormal.z*cameraEcef.z)/camRadius;
      const margin=Math.min(1.25,(n.approxSpanMeters/WGS84_B)*1.65+.04);
      if(n.key.level>=2&&dot<horizonCos-margin)return false;
      if(n.key.level>=1){
        origin.ecefToLocal(n.centerEcef,this.tempLocalPos);
        this.tempSphere.set(this.tempLocalPos,n.approxSpanMeters*.95+14000);
        if(!this.frustum.intersectsSphere(this.tempSphere))return false;
      }
      return true;
    },n=>{
      const dist=Math.hypot(n.centerEcef.x-cameraEcef.x,n.centerEcef.y-cameraEcef.y,n.centerEcef.z-cameraEcef.z);
      const split=n.key.level<this.maxLodLevel&&shouldRefineTerrain(dist,n.approxSpanMeters*(1-.10*THREE.MathUtils.smoothstep(camAltitude,100000,140000)),this.splitHistory.has(n.id));
      if(!split)return null;
      nextSplits.add(n.id);
      if(!n.children){
        const level=n.key.level+1,x=n.key.x*2,y=n.key.y*2,face=n.key.face;
        n.children=[this.createNode({face,level,x,y}),this.createNode({face,level,x:x+1,y}),
          this.createNode({face,level,x,y:y+1}),this.createNode({face,level,x:x+1,y:y+1})];
      }
      return n.children;
    },n=>this.enqueueBuild(n.key,n.id),desiredIds);
    if(!covered)this.lastCoverageFailures++;
    // Selected levels describe the actual rendered frontier, not requested work.
    for(const id of desiredIds){const tile=this.tileCache.get(id);if(tile)onLod(tile.key.level);}
  }

  private enqueueBuild(key: TerrainTileKey, id: string): void {
    if (this.queuedIds.has(id)) return;
    this.queuedIds.add(id);
    this.buildQueue.push(key);
  }

  /** Release unreachable metadata without touching cached mesh data or L2. */
  private pruneBranches(node:QuadNode,retained:ReadonlySet<string>):void{
    if(!node.children)return;
    if(!retained.has(node.id)){node.children=null;return;}
    for(const child of node.children)this.pruneBranches(child,retained);
  }

  getStats(): {
    activeTiles: number;
    cachedTiles: number;
    queuedBuilds: number;
    maxLodLevel: number;
    visibleTriangles: number;
    terrainBuildMs:number;
    terrainBuildCount:number;
    terrainCoverageFailures:number;
    terrainCacheCapacity:number;
    terrainAdmissionDenials:number;
    terrainBufferBytes:number;
    terrainBufferCapacityBytes:number;
    terrainPeakBufferBytes:number;
  } {
    // Read one immutable accounting snapshot for coherent diagnostics.
    const bufferStats=this.buffers.stats();
    return {
      activeTiles: this.lastActiveCount,
      cachedTiles: this.tileCache.size,
      queuedBuilds: this.buildQueue.length,
      maxLodLevel: this.lastMaxLod,
      visibleTriangles: this.lastTriangles,
      terrainBuildMs:this.lastBuildMs,
      terrainBuildCount:this.lastBuildCount,
      terrainCoverageFailures:this.lastCoverageFailures,
      terrainCacheCapacity:this.cacheCapacity,
      terrainAdmissionDenials:this.lastAdmissionDenials,
      terrainBufferBytes:bufferStats.chargedBytes,
      terrainBufferCapacityBytes:bufferStats.capacityBytes,
      terrainPeakBufferBytes:bufferStats.peakChargedBytes,
    };
  }

  dispose(): void {
    this.clearTileCache();
    this.earthTextures.dispose();
    this.material.dispose();
  }
}
