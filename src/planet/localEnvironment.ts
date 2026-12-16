/**
 * R248 passes resident finite breakline rings to the terrain mesher using the same published mask snapshot.
 * R242 removes canal fragment discard and hidden bank-height sampling. continuousChannelTerrain.ts + localCanalMask.ts retain continuous terrain triangles; DoubleSide is inspection visibility, not a substitute for geometry. See r242-terrain-integrity-audit.md.
 * src/planet/localEnvironment.ts — Local scene residency. Routes WGS84 requests to narcoChunk3dManager.ts for earthSceneScript.ts.
 * Implemented R211. See tests/architecture-stream.ts, r211-map.md, r211-release-audit.md and CHANGELOG.md.
 * 10-99 System B — Local High-Detail Environment Streamer
 *
 * Purpose:
 *   Streams street-level WGS84-curved micro-terrain, biome-matched instanced
 *   foliage, persistent Layer 2 Belize 3D chunks (roads, walkable bridges,
 *   multi-part buildings), and Americas settlement fallbacks around the player.
 * Responsibilities:
 *   - Pair a circularly clipped local micro-terrain patch with TerrainQuadtree's
 *     exact cutout (289.2 m) so dual terrain meshes never z-fight.
 *   - Drape local ground detail using NARCO's permanently baked regional albedo
 *     raster (`belize_albedo.png`) with ZERO external tile requests.
 *   - Coordinate `NarcoChunk3dManager`, `BiomeFoliageLayer`, and `SettlementBuilder`.
 * Dependencies:
 *   - `three`, `./biomeGeometryFactory.ts`, `./biomeFoliageLayer.ts`,
 *     `./narcoChunk3dManager.ts`, `./settlementBuilder.ts`,
 *     `../world/narcoWorldRepo.ts`, `../geospatial/geospatialPipeline.ts`.
 * Invariants:
 *   - Zero external geographical URLs; 100% Layer 2 persistent + embedded assets.
 *   - Vegetation never spawns on top of persistent chunk roads or buildings.
 * Limitations:
 *   - Micro-terrain patch radius up to 290 m; v0.1.36 uses localTerrainFrame.ts
 *     and microTerrainGeometry.ts for an ellipsoid tangent chart, shared with
 *     localCanalMask.ts and biomeFoliageLayer.ts. Baked regional drape remains
 *     a local differential UV approximation, not a surveyed orthoimage.
 * Non-responsibilities: source datum conversion, global collision topology.
 * Tests: tests/local-terrain-scale.ts (actual vertices and sampled coordinates).
 * R108 recovery: getChunkBufferStats forwards chunk-owned CPU byte diagnostics.
 * File: src/planet/localEnvironment.ts; consumers: earthSceneScript.ts.
 * State: owns local render patch, foliage, settlement and chunk manager lifecycles.
 * Units: WGS84 degrees, local metres; no persistent source mutations.
 * Tests: geodetic-bridge-traversal, physical-corridor-surfaces, browser smoke.
 * Door input forwards to narcoChunk3dManager.ts; no local door state.
 * v0.1.27: apply persistent geometry ownership before procedural settlement update;
 * no change to source coverage. Browser handover verification pending.
 * prepareSpawnInfrastructure avoids pre-spawn duplicate micro-terrain construction; v0.1.18-alpha. Tests building-openings.ts;
 * CHANGELOG.md v0.1.17-alpha.
 * Knowledge: 10-99/knowledge/project_engineering_reference/artifacts/planetary-continuity.md.
 * R228 publishes the revision-current geographic anchor with the cutout for
 * sceneWorldPresentation.ts and sceneTerrainWarmup.ts; no coverage expansion.
 * KB artifacts/r228-handoff-audit.md; tests/mapped-water-handoff.ts.
 * v0.1.116 shares visible canal raster and local patch basis with oceanSystem.ts;
 * no independent wet footprint, no texture ownership transfer.
 * R67 optional build-anchored native patch review uses actual micro grid/focus and
 * playerTerrainPatchReview.ts, microTerrainGrid.ts, world/terrainReviewSession.ts.
 * R68 actual reviewed session supplies per-vertex explicit source/ellipsoid height references.
 * R86: publish anchor/revision only after patch construction, hide failed patch and cutout;
 * microTerrainMeshTransaction.ts stages mesh buffers via microTerrainGeometry.ts.
 * R91 foliage instance writes are staged independently; mask and whole-patch
 * cross-component rollback remain incomplete; render-state synchronization after errors
 * remains unverified. Tests: tests/local-patch-publication.ts (CPU-only fixture).
 * R94: update accepts the actual camera geodetic position and derives local detail
 * from the shared physical bed, not absolute elevation. Focus still owns residency.
 * Depends on ../world/cameraTerrainMetrics.ts; tests/ground-relative-detail.ts.
 * R95: localFrameTerrain.ts resolves a bounded stable terrain revision and explicit
 * actor-owned chunk demand; the same metrics are returned to sceneWorldPresentation
 * and sceneTerrainWarmup. Late revision failures withdraw local cutout.
 * Tests: local-frame-terrain.ts, chunk-replacement-transaction.ts. No live authority change.
 * Tests player-terrain-patch-review.ts; status: experimental review, live browser unverified.
 * R222 terrainBoundaryMesh.ts supplies shared render and BVH triangles.
 * Native review retains the base grid. Tests local-patch-publication.ts,
 * local-terrain-surface.ts. See artifacts/r222-terrain-audit.md and CHANGELOG.md.
 * R96: localTerrainSurface.ts supplies revision-current dry triangle fallback to collision;
 * localCanalMask.ts publishes detached raster with CPU mask. See tests/local-terrain-surface.ts.
 * Superseded by R242. R234: local terrain samples inside that published canal mask omit the second
 * excavation, preventing masked vertices from lowering adjacent visible land.
 * Physical wet-bed queries and infrastructure collision retain existing ownership.
 * See r234-audit.md, tests/canal-terrain-cutout.ts and tests/terrain-physical-projection.ts.
 * Superseded by R242. R235 shares finite grade field via localCanalMask.ts and canalTerrainGrade.ts;
 * masked source DEM trenches no longer define hidden terrain vertices.
 * tests/local-canal-mask-transaction.ts, tests/canal-terrain-grade.ts, r235-audit.md.
 * R236 terrainBankTransition.ts and finite feature callback share the current
 * mask/grade ownership in terrainBoundaryMesh.ts. See r236-audit.md. Implemented.
 * R105 prepareSpawnInfrastructure forwards the destination publication guard
 * into NarcoChunk3dManager.syncAround before physical ownership can change.
 * R197: destination CPU phase report via chunkConstructionProfile.ts; emitted
 * after manager returns/fails, never inside physical commit. Tests chunk-construction-profile.ts,
 * tests/browser/test_construction_diagnostics.py. KB r197-entry-profile-audit.md.
 * R244 implemented. Pass untouched elevation to continuousChannelTerrain.ts
 * for both base and refined samples. tests/local-patch-publication.ts,
 * artifacts/r244-publication-audit.md, CHANGELOG.md. Visual acceptance pending.
 * R237 integration and dependencies in artifacts/r237-audit.md and CHANGELOG.md.
 * R256 implemented. plantedAssets.ts joins the terrain patch lifecycle and occupancy checks.
 * Tests: tests/pocket-botany.ts, tests/foliage-stage-transaction.ts. ADR and map: artifacts/r256.md, CHANGELOG.md.
 */

import * as THREE from 'three';

import type {WaterHandoffAnchor} from '../geospatial/urbanTerrainPolicy.ts';
import {localWgs84Metric} from '../geodesy/localWgs84Metric.ts';
import {FloatingOrigin} from '../geodesy/floatingOrigin.ts';
import {
  geodesicDistanceMeters,
  geodeticToEcef} from '../geodesy/wgs84.ts';
// Renderer ENU orientation uses geodesy/enuQuaternion.ts; numerical WGS84 math stays in wgs84.ts.
import {setEnuQuaternion} from '../geodesy/enuQuaternion.ts';
import {GeospatialPipeline} from '../geospatial/geospatialPipeline.ts';
import {resolveLocalFrameTerrain,type LocalFrameDemand} from './localFrameTerrain.ts';
import type {CameraTerrainMetrics} from '../world/cameraTerrainMetrics.ts';
import {
  GeodeticCoord,
  LandmarkSpec,
  SettlementRecord,
  StreetSegmentSpec,
  WalkableBridgeDeck,
} from '../types.ts';
import {
  narcoWorldRepo,
  type ActiveStreetMatch,
} from '../world/narcoWorldRepo.ts';
import {PlantedAssets} from './plantedAssets.ts';
import {BiomeFoliageLayer} from './biomeFoliageLayer.ts';
import {createGroundDetailTexture} from './biomeGeometryFactory.ts';
import {NarcoChunk3dManager} from './narcoChunk3dManager.ts';
import {ChunkConstructionProfile} from './chunkConstructionProfile.ts';
import {LocalCanalMask} from './localCanalMask.ts';
import {continuousChannelSample} from './continuousChannelTerrain.ts';
import {bankTransitionSample} from './terrainBankTransition.ts';
import {LocalTerrainSurface} from './localTerrainSurface.ts';
import {LocalTerrainFrame} from './localTerrainFrame.ts';
import {refineTerrainBoundaries} from './terrainBoundaryMesh.ts';
import {rebuildMicroTerrainGeometry,terrainVertex} from './microTerrainGeometry.ts';
import {createMicroTerrainGrid,MICRO_TERRAIN_HALF_SIZE_M as PATCH_HALF_SIZE_M} from './microTerrainGrid.ts';
import {SettlementBuilder} from './settlementBuilder.ts';
import {PlayerTerrainPatchReview} from './playerTerrainPatchReview.ts';
import {parseTerrainReviewConfig,openReviewedTerrainSession} from '../world/terrainReviewSession.ts';

const PATCH_CUTOUT_RADIUS_M = 289.2;
const PATCH_OUTER_CLIP_M = 290.0;

export class LocalEnvironment extends THREE.Group {
  private readonly patchGroup = new THREE.Group();
  private readonly canalMask=new LocalCanalMask();
  private readonly foliage = new BiomeFoliageLayer();
  private readonly planted=new PlantedAssets();
  private readonly settlements: SettlementBuilder;
  private readonly chunk3d: NarcoChunk3dManager;

  private readonly groundDetailTex: THREE.CanvasTexture;
  private readonly bakedPatchCanvas: HTMLCanvasElement;
  private readonly bakedPatchTex: THREE.CanvasTexture;
  private readonly drapeUniforms = {
    uBakedMap: {value: null as THREE.Texture | null},
    uBakedBlend: {value: 0.0},
  };
  private readonly microTerrainGeo: THREE.BufferGeometry;
  private readonly microTerrainMat: THREE.MeshStandardMaterial;
  private readonly microTerrainMesh: THREE.Mesh;
  // Published mesh-derived query is valid only with the completed patch identity.
  private physicalTerrain:LocalTerrainSurface|null=null;

  // Research review remains disabled unless an independently reviewed build explicitly opts in.
  private readonly nativeReview:PlayerTerrainPatchReview|null;
  private readonly nativeReviewConfigError:string|null;
  private readonly patchClip={value:PATCH_OUTER_CLIP_M};
  private lastAnchorLat = NaN;
  private lastAnchorLon = NaN;
  private lastSettlementId: string | null = null;
  private lastDemRev = -1;
  private lastChunkRev = -1;
  private bakedRasterLoaded = false;
  private readonly patchOriginEcef = {x: 0, y: 0, z: 0};
  private readonly patchQuat = new THREE.Quaternion();
  // Reuse physical patch basis vectors every frame; no allocation per query.
  private readonly patchEast=new THREE.Vector3(1,0,0);
  private readonly patchSouth=new THREE.Vector3(0,0,1);

  constructor(
    private readonly pipeline: GeospatialPipeline,
    isSoftwareGl = false
  ) {
    super();
    this.name = 'LocalHighDetailEnvironment';
    let nativeReview:PlayerTerrainPatchReview|null=null,reviewError:string|null=null;
    try{
      const raw=(import.meta as ImportMeta & {env?:{VITE_TERRAIN_REVIEW_CONFIG?:string}}).env?.VITE_TERRAIN_REVIEW_CONFIG;
      const config=parseTerrainReviewConfig(raw);
      if(config)nativeReview=new PlayerTerrainPatchReview(signal=>openReviewedTerrainSession(config,location.origin,signal));
    }catch(error){reviewError=error instanceof Error?error.message:String(error);}
    this.nativeReview=nativeReview;this.nativeReviewConfigError=reviewError;

    this.groundDetailTex = createGroundDetailTexture();
    this.bakedPatchCanvas = document.createElement('canvas');
    this.bakedPatchCanvas.width = 256;
    this.bakedPatchCanvas.height = 256;
    this.bakedPatchTex = new THREE.CanvasTexture(this.bakedPatchCanvas);
    this.bakedPatchTex.colorSpace = THREE.SRGBColorSpace;
    this.bakedPatchTex.wrapS = THREE.ClampToEdgeWrapping;
    this.bakedPatchTex.wrapT = THREE.ClampToEdgeWrapping;
    this.drapeUniforms.uBakedMap.value = this.bakedPatchTex;

    // Both live construction and candidate review use the exact shared immutable metre grid.
    this.microTerrainGeo=createMicroTerrainGrid(isSoftwareGl);
    this.microTerrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.groundDetailTex,
      roughness: 0.88,
      metalness: 0.04,
      // Keep the same continuous terrain surface visible from below during free flight.
      side: THREE.DoubleSide,
    });
    this.microTerrainMat.onBeforeCompile = (shader) => {
      shader.uniforms.uCanalMask={value:this.canalMask.texture};
      shader.uniforms.uPatchClip=this.patchClip;
      shader.uniforms.uBakedMap = this.drapeUniforms.uBakedMap;
      shader.uniforms.uBakedBlend = this.drapeUniforms.uBakedBlend;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aMicroXZ;\nvarying vec2 vMicroXZ;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMicroXZ = aMicroXZ;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform sampler2D uCanalMask;
           uniform float uPatchClip;
           uniform sampler2D uBakedMap;
           uniform float uBakedBlend;
           varying vec2 vMicroXZ;`
        )
        .replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
           float microDist = length(vMicroXZ);
           if (microDist > uPatchClip) discard;
           // The channel mask is deliberately not a terrain visibility test.
           vec2 canalUv=vMicroXZ/${(PATCH_HALF_SIZE_M*2).toFixed(1)}+vec2(0.5);`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           // Never drape land imagery over constructed wet beds.
           if (uBakedBlend > 0.01 && texture2D(uCanalMask,canalUv).r<=0.5) {
             vec2 bUv = vec2(
               vMicroXZ.x / ${(PATCH_HALF_SIZE_M * 2).toFixed(1)} + 0.5,
               0.5 - vMicroXZ.y / ${(PATCH_HALF_SIZE_M * 2).toFixed(1)}
             );
             vec4 bSample = texture2D(uBakedMap, clamp(bUv, 0.002, 0.998));
             float edgeFade = 1.0 - smoothstep(205.0, 282.0, microDist);
             float grain = 0.86 + 0.28 * fract(sin(dot(floor(vMicroXZ * 1.8), vec2(12.9898, 78.233))) * 43758.5453);
             float macroVar = 0.92 + 0.16 * sin(vMicroXZ.x * 0.09) * cos(vMicroXZ.y * 0.09);
             vec3 groundedBaked = bSample.rgb * grain * macroVar;
             diffuseColor.rgb = mix(diffuseColor.rgb, groundedBaked, uBakedBlend * 0.62 * edgeFade * bSample.a);
           }`
        );
    };
    this.microTerrainMat.customProgramCacheKey = () => 'narco-micro-terrain-v6-continuous-bed';

    this.microTerrainMesh = new THREE.Mesh(this.microTerrainGeo, this.microTerrainMat);
    this.microTerrainMesh.receiveShadow = true;
    this.microTerrainMesh.frustumCulled = false;
    this.patchGroup.add(this.microTerrainMesh, this.foliage,this.planted);

    this.settlements = new SettlementBuilder(this.pipeline);
    this.chunk3d = new NarcoChunk3dManager(this.pipeline, isSoftwareGl);
    this.chunk3d.collision.setLocalTerrainFallback((lat,lon)=>this.queryLocalTerrainElevation(lat,lon));
    this.add(this.patchGroup, this.settlements, this.chunk3d);
  }

  invalidate(): void {
    this.lastAnchorLat = NaN;
    this.lastAnchorLon = NaN;
    this.physicalTerrain=null;
    this.patchGroup.visible=false;
  }

  flushChunkGpuCache(): void {
    this.chunk3d.flushGpuCache();
    this.invalidate();
  }

  getActiveSettlement(): SettlementRecord | null {
    return this.settlements.getActiveSettlement();
  }

  getActiveStreets(): readonly StreetSegmentSpec[] {
    return this.settlements.getActiveStreets();
  }

  getActiveLandmarks(): readonly LandmarkSpec[] {
    return this.settlements.getActiveLandmarks();
  }

  queryPersistentStreet(latDeg: number, lonDeg: number): ActiveStreetMatch | null {
    return narcoWorldRepo.queryActiveStreet(latDeg, lonDeg);
  }

  getWalkableBridges(): readonly WalkableBridgeDeck[] {
    return this.chunk3d.getWalkableBridges();
  }

  probeVisibleSupport(coord: GeodeticCoord, origin: FloatingOrigin): number | null {
    return this.chunk3d.probeVisibleSupport(coord, origin);
  }

  /** Route ordinary player door input to the resident physical geometry owner. */
  interactDoor(player:GeodeticCoord):string{return this.chunk3d.interactDoor(player);}

  /** Stage geometry without changing the active actor or releasing its coverage. */
  async prepareArchitecture(lat:number,lon:number):Promise<void>{
    if(!narcoWorldRepo.isInsideBelize(lat,lon))return;
    const demand=narcoWorldRepo.stageActiveChunksAround(lat,lon,1);
    try{await this.chunk3d.prepareArchitecture(demand.chunks,lat,lon);}
    finally{demand.release();}
  }

  /** Only build the collision/mesh neighborhood before choosing spawn support.
   * The ordinary post-spawn update builds micro-terrain once at the final focus. */
  prepareSpawnInfrastructure(lat:number,lon:number,origin:FloatingOrigin,canPublish:()=>boolean):void{
    const profile=new ChunkConstructionProfile();
    let outcome:'returned'|'failed'='failed';
    try{
      this.pipeline.prefetchElevation(lat,lon,true);
      profile.enter('demand');
      this.chunk3d.syncAround(lat,lon,origin,0,true,canPublish,profile);
      outcome='returned';
    }finally{
      // Observe only completed CPU work; this is not player/GPU readiness.
      console.info('CHUNK_CONSTRUCTION_PROFILE',JSON.stringify(profile.finish(outcome)));
    }
  }

  getCollisionSystem() {
    return this.chunk3d.collision;
  }

  setInfraDebugOptions(opts: Partial<import('../types.ts').InfrastructureDebugOptions>): void {
    this.chunk3d.setInfraDebugOptions(opts);
  }

  getCollisionStats() {
    return this.chunk3d.collision.getActiveStats();
  }

  getChunkRevision(): number {
    return this.chunk3d.getRevision();
  }

  isUsingPersistentBelizeChunks(): boolean {
    return this.chunk3d.hasActiveGeometry();
  }

  /** Physical fallback is admitted only from a currently published local core. */
  queryLocalTerrainElevation(lat:number,lon:number):number|null{
    if(!this.physicalTerrain||!this.hasCurrentPatch())return null;
    const radius=Math.max(0,this.patchClip.value-(PATCH_OUTER_CLIP_M-PATCH_CUTOUT_RADIUS_M));
    return this.physicalTerrain.elevation(lat,lon,radius,(x,z)=>this.canalMask.isMasked(x,z));
  }

  /** Share the same revision gate with physical queries and coarse cutout publication. */
  private hasCurrentPatch():boolean{
    return this.patchGroup.visible&&Number.isFinite(this.lastAnchorLat)&&Number.isFinite(this.lastAnchorLon)&&
      this.lastDemRev===this.pipeline.getElevationRevision()&&this.lastChunkRev===this.chunk3d.getRevision();
  }

  // Share the exact existing visible-channel raster and patch frame with the
  // ocean renderer. No second footprint or new mask acquisition is needed.
  getCutoutState(): {center: THREE.Vector3 | null; radius: number; anchor?:WaterHandoffAnchor; up?:THREE.Vector3; channelMask?: {texture:THREE.Texture;east:THREE.Vector3;south:THREE.Vector3;spanM:number}} {
    if (!this.hasCurrentPatch()) {
      return {center: null, radius: 0};
    }
    return {center: this.patchGroup.position, radius: Math.max(0,this.patchClip.value-(PATCH_OUTER_CLIP_M-PATCH_CUTOUT_RADIUS_M)),
      anchor:{latDeg:this.lastAnchorLat,lonDeg:this.lastAnchorLon},
      up:new THREE.Vector3(0,1,0).applyQuaternion(this.patchQuat),
      channelMask:{texture:this.canalMask.texture,east:this.patchEast,south:this.patchSouth,spanM:PATCH_HALF_SIZE_M*2}};
  }

  /** Reconcile physical ownership separately from camera detail, then expose
   * the exact stable terrain snapshot used by local presentation. */
  update(focusGeo: GeodeticCoord, origin: FloatingOrigin, cameraGeo: GeodeticCoord, demand:LocalFrameDemand): CameraTerrainMetrics {
    // Keep an older completed patch only when its physical revision is still
    // current. A failed reconciliation after source replacement cannot expose it.
    let snapshot:ReturnType<typeof resolveLocalFrameTerrain>;
    try{snapshot=resolveLocalFrameTerrain(this.pipeline,this.chunk3d,focusGeo,origin,cameraGeo,demand);}
    catch(error){
      if(this.patchGroup.visible&&!this.hasCurrentPatch()){
        this.invalidate();this.patchGroup.visible=false;
        try{this.nativeReview?.suspend();}catch(cleanup){throw new AggregateError([error,cleanup],'Terrain reconciliation and review cleanup failed');}
      }
      throw error;
    }
    const {metrics,revision}=snapshot;
    const cameraClearanceM=metrics.altitudeAglM;
    const hasPersistent3D = this.chunk3d.hasActiveGeometry();

    // Resolve ownership before updating the fallback, avoiding construction
    // and immediate disposal when a persistent neighborhood has just arrived.
    this.settlements.setGroundGeometryHidden(hasPersistent3D);
    this.settlements.update(focusGeo, origin, cameraClearanceM);
    this.requireFrameTerrainRevision(revision);

    // Shrink the replacement patch and its matched cutout continuously.
    // Coarse terrain remains resident beneath the handover.
    this.patchClip.value=PATCH_OUTER_CLIP_M*(1-THREE.MathUtils.smoothstep(cameraClearanceM,1200,2400));
    const showLocalPatch=this.patchClip.value>1;
    this.patchGroup.visible=showLocalPatch;
    this.planted.visible=this.foliage.visible=cameraClearanceM<1200;
    if (!showLocalPatch) {this.nativeReview?.suspend();this.requireFrameTerrainRevision(revision);return metrics;}

    const activeSettlementId = this.settlements.getActiveSettlement()?.id ?? null;
    const settlementChanged = activeSettlementId !== this.lastSettlementId;
    const demRev = revision;
    const chunkRev = this.chunk3d.getRevision();
    const hasRasterNow = Boolean(narcoWorldRepo.getBakedRaster('albedo'));

    const movedMeters = Number.isNaN(this.lastAnchorLat)
      ? Infinity
      : geodesicDistanceMeters(focusGeo, {
          latDeg: this.lastAnchorLat,
          lonDeg: this.lastAnchorLon,
        });

    if (
      movedMeters > 110.0 ||
      settlementChanged ||
      demRev !== this.lastDemRev ||
      chunkRev !== this.lastChunkRev ||
      hasRasterNow !== this.bakedRasterLoaded
    ) {
      // Publish revision identity only after all patch components are built.
      // Mesh and foliage instance writes are independently transactional; canvas is not.
      // If either fails, withdraw the entire patch and its ocean/terrain cutout
      // rather than displaying inconsistent components at a new anchor.
      try {
        this.rebuildLocalPatch(focusGeo.latDeg, focusGeo.lonDeg);
        this.refreshBakedRegionalDrape(focusGeo.latDeg, focusGeo.lonDeg);
        // The enclosing transaction owns cleanup on failure.
        if(this.pipeline.getElevationRevision()!==revision)throw Error('Terrain revision changed during local presentation');
        if(this.chunk3d.getRevision()!==chunkRev)throw Error('Chunk revision changed during local presentation');
        this.lastSettlementId = activeSettlementId;
        this.lastDemRev = demRev;
        this.lastChunkRev = chunkRev;
        this.bakedRasterLoaded = hasRasterNow;
      } catch(error) {
        this.invalidate();
        this.patchGroup.visible=false;
        try{this.nativeReview?.suspend();}catch(cleanupError){
          throw new AggregateError([error,cleanupError],'Local patch construction and review cleanup failed');
        }
        throw error;
      }
    }

    // Review exactly the current constructed grid, only while the player/flight owns demand.
    // No asynchronous height may mutate the active synchronous terrain or collision.
    if(this.nativeReview){
      if(demand.reviewPatch){
        const grid=this.microTerrainGeo.getAttribute('aMicroXZ');
        const positions=this.microTerrainGeo.getAttribute('position');
        const key=JSON.stringify([this.lastAnchorLat,this.lastAnchorLon,demRev,chunkRev,this.bakedRasterLoaded,this.lastSettlementId]);
        this.nativeReview.request(key,this.lastAnchorLat,this.lastAnchorLon,grid.array,positions.array);
      }else this.nativeReview.suspend();
    }

    origin.ecefToLocal(this.patchOriginEcef, this.patchGroup.position);
    this.patchGroup.quaternion.copy(this.patchQuat);
    this.patchEast.set(1,0,0).applyQuaternion(this.patchQuat);
    this.patchSouth.set(0,0,1).applyQuaternion(this.patchQuat);
    this.requireFrameTerrainRevision(revision,chunkRev);
    return metrics;
  }

  /** Do not expose a cutout from a stale physical revision after a late callback. */
  private requireFrameTerrainRevision(revision:number,chunkRevision?:number):void{
    const terrainCurrent=this.pipeline.getElevationRevision()===revision;
    if(terrainCurrent&&(chunkRevision===undefined||this.chunk3d.getRevision()===chunkRevision))return;
    this.invalidate();this.patchGroup.visible=false;
    const error=Error(terrainCurrent?'Chunk revision changed during local presentation':'Terrain revision changed during local presentation');
    try{this.nativeReview?.suspend();}catch(cleanup){throw new AggregateError([error,cleanup],'Late terrain revision and review cleanup failed');}
    throw error;
  }

  private refreshBakedRegionalDrape(centerLat: number, centerLon: number): void {
    const img = narcoWorldRepo.getBakedRaster('albedo');
    const reg = narcoWorldRepo.getBelizeRegion();
    if (!img || !reg || !narcoWorldRepo.isInsideBelize(centerLat, centerLon)) {
      this.drapeUniforms.uBakedBlend.value = 0.0;
      return;
    }
    const b = reg.geographicalCoverage.bounds;
    // The regional raster is confined to Belize; match the physical local
    // differential scale rather than the former clamped degree chart.
    const {metersPerLat:mPerLat,metersPerLon:mPerLon}=localWgs84Metric(centerLat);
    const dLat = PATCH_HALF_SIZE_M / mPerLat;
    const dLon = PATCH_HALF_SIZE_M / mPerLon;

    const u0 = ((centerLon - dLon - b.minLon) / (b.maxLon - b.minLon)) * img.width;
    const u1 = ((centerLon + dLon - b.minLon) / (b.maxLon - b.minLon)) * img.width;
    const v0 = ((b.maxLat - (centerLat + dLat)) / (b.maxLat - b.minLat)) * img.height;
    const v1 = ((b.maxLat - (centerLat - dLat)) / (b.maxLat - b.minLat)) * img.height;

    const ctx = this.bakedPatchCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 256, 256);
    ctx.drawImage(
      img,
      Math.max(0, u0),
      Math.max(0, v0),
      Math.max(1, u1 - u0),
      Math.max(1, v1 - v0),
      0,
      0,
      256,
      256
    );
    this.bakedPatchTex.needsUpdate = true;
    this.drapeUniforms.uBakedBlend.value = 0.55;
  }

  private rebuildLocalPatch(centerLat: number, centerLon: number): void {
    // Rebuild the immutable metre grid, canal mask and foliage in one
    // orthographic ellipsoid chart. No longitude clamp or pole overflow.
    const frame=new LocalTerrainFrame(centerLat,centerLon);
    const hasInfra=this.chunk3d.hasActiveGeometry();
    const visibleCanals=this.chunk3d.getVisibleCanalSegments();
    this.canalMask.rebuild(visibleCanals,frame,PATCH_HALF_SIZE_M);
    // Sample the stable chart once. Supplemental probes follow identical
    // terrain and infrastructure rules, including explicit water stages.
    // Preserve the source excavation and every terrain triangle. A finite wet
    // profile lowers the continuous sheet beneath the constructed bed. Dry
    // bank seating still applies, but cannot raise soil inside a wet ribbon.
    const sample=(lat:number,lon:number,x:number,z:number)=>{
      const raw=this.pipeline.sampleTerrain(lat,lon,true);
      const bank=visibleCanals.length&&raw.isLand?bankTransitionSample(raw,this.canalMask.landTransitionAt(x,z)):raw;
      // R245 fades the source ceiling into the dry bank. Only a ribbon
      // interior owns wet classification. See artifacts/r245-audit.md.
      return continuousChannelSample(bank,this.canalMask.bedAt(x,z,bank.elevationMeters),raw.elevationMeters);
    };
    const support=hasInfra?(lat:number,lon:number)=>this.chunk3d.collision.queryInfrastructureSupportElev(lat,lon):undefined;
    const labels=new Uint8Array(this.microTerrainGeo.getAttribute('aMicroXZ').count);
    const dryVertices=rebuildMicroTerrainGeometry(this.microTerrainGeo,frame,sample,support,labels);
    // Both native and authored plants respect occupied roads and persistent footprints.
    const occupied=(lat:number,lon:number)=>this.chunk3d.isPointOccupied(lat,lon)||
      (!this.chunk3d.hasActiveGeometry()&&this.settlements.isPointOnRoadOrPlot(lat,lon));
    this.foliage.populate(this.pipeline,frame,occupied);
    this.planted.refresh(frame,sample,occupied);
    // Anchor follows the complete mesh/mask/foliage build, never a partial sample pass.
    geodeticToEcef(centerLat, centerLon, 0, this.patchOriginEcef);
    setEnuQuaternion(centerLat, centerLon, this.patchQuat);
    // Build the index from the same validated Float32 positions. Publication
    // remains gated by the enclosing patch revision and visibility transaction.
    const base=this.microTerrainGeo;
    const next=refineTerrainBoundaries(base,frame,labels,dryVertices,
      (x,z)=>terrainVertex(frame,x,z,sample,support),
      visibleCanals.length?triangle=>this.canalMask.touchesBoundary(triangle):undefined,
      visibleCanals.length?triangle=>this.canalMask.boundaryRings(triangle):undefined);
    // Build the indirect index before publishing either side. Failed BVH
    // preparation must release the detached mesh but never the reusable grid.
    try{this.physicalTerrain=new LocalTerrainSurface(next.geometry,frame,next.dry);}
    catch(error){if(next.geometry!==base)next.geometry.dispose();throw error;}
    const previous=this.microTerrainMesh.geometry;
    this.microTerrainMesh.geometry=next.geometry;
    if(previous!==base&&previous!==next.geometry)previous.dispose();
    this.lastAnchorLat=centerLat;this.lastAnchorLon=centerLon;
  }

  /** Returned physical chunk CPU backing allocations; not process or GPU RAM. */
  getChunkBufferStats(){return this.chunk3d.getBufferStats();}

  getNativeTerrainReviewStatus():string{
    if(this.nativeReviewConfigError)return 'Configuration error: '+this.nativeReviewConfigError;
    const status=this.nativeReview?.status();
    return status?`${status.state}: ${status.detail}`:'Disabled (research only)';
  }

  inspectNearestBuilding(lat: number, lon: number) {
    return this.chunk3d.inspectNearestBuilding(lat, lon);
  }

  dispose(): void {
    this.nativeReview?.dispose();
    this.settlements.dispose();
    this.chunk3d.collision.setLocalTerrainFallback(null);
    this.physicalTerrain=null;
    this.chunk3d.dispose();
    this.foliage.dispose();
    this.planted.dispose();
    this.groundDetailTex.dispose();
    this.bakedPatchTex.dispose();
    this.canalMask.dispose();
    // The persistent base and displayed refinement may alias on uniform land.
    if(this.microTerrainMesh.geometry!==this.microTerrainGeo)this.microTerrainMesh.geometry.dispose();
    this.microTerrainGeo.dispose();
    this.microTerrainMat.dispose();
  }
}
