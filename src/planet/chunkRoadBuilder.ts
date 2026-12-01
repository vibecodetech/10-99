/**
 * 10-99 System B — Connected Mitered Road Network, Sidewalk, Median & Collider Builder
 *
 * Purpose:
 *   Consumes the authoritative `ResolvedChunkCorridor` topology to construct
 *   1:1 synchronized visual 3D road infrastructure AND physical colliders:
 *   gap-free mitered asphalt ribbons, circular junction pads, clean roundabout
 *   rings & approach transitions, continuous mitered outer sidewalks, shared
 *   dual-carriageway central medians, concrete canal culverts, post-junction
 *   lane markings/crosswalks, and continuous bridges/overpasses.
 * Responsibilities:
 *   - Emit every road, culvert, junction, roundabout, sidewalk, median, bridge,
 *     and overpass collider from the EXACT same resolved coordinates as the
 *     rendered meshes where supported; legacy strip/disk approximations still
 *     require independent mesh/collider parity validation.
 *   - Keep approach sidewalks & lane markings cleanly OUTSIDE roundabouts and
 *     junction interiors, and replace colliding dual-carriageway inner slabs
 *     with coordinated curbed central medians.
 * Dependencies:
 *   - `three`, `../geospatial/geospatialPipeline.ts`, `../types.ts`,
 *     `../world/worldRegistryTypes.ts`, `./chunkCorridorTopology.ts`,
 *     `./chunkBridgeBuilder.ts`, `./chunkGeometryUtils.ts`,
 *     `./chunkRoundaboutBuilder.ts`, `./worldCollisionSystem.ts`, `./roadSurfaceTriangles.ts`.
 *   - Road/sidewalk support uses emitted top quads; median area/top parity delegated to dividerAreaMesh.ts; disk parity remains separate.
 * Tests: tests/road-surface-parity.ts, tests/north-front-real-crossing.ts, tests/downtown-scale.ts.
 * Edge paint uses roadMarkingPolicy.ts; width uses shared corridor resolver.
 * v0.1.56 path finish/overlap and tangent-arc paint, no redundant circular-core junction disks.
 * v0.1.55 roundaboutSurface.ts emits adaptive circular cores and exact island support;
 * irregular ribbons retained; circular core paint unresolved.
 * v0.1.51 princessMargaretCorridorEvidence.ts retains divided marking semantics at median gaps.
 * v0.1.49 explicit concrete road/junction batch; same emitted support triangles.
 * Tests tests/library-concrete-frontage.ts. Bridge materials remain unchanged.
 * v0.1.42 roadSurfaceAppearance.ts routes tagged unpaved vehicle ribbons to a
 * separate shared material; same exact support, no invented longitudinal paint.
 * v0.1.45 passes whole-way arc distance to dash emitter; grade subdivisions
 * no longer restart longitudinal paint patterns. Tests road-grade-continuity.ts.
 * v0.1.44 junctionPadGeometry.ts registers emitted fan triangles; roadPaintDrape.ts
 * clips newly generated carriageway paint to actual mitered top triangles.
 * v0.1.43 all-explicit-unpaved junctions use rough finish; mixed/unknown junctions,
 * bridges and independent paths retain prior finish. Resolved sidewalk sides govern ribbons.
 * v0.1.109 civilPavementClip.ts shares exact building occupancy across ordinary
 * road tops, paint, support and junction exclusions; divider ownership after union.
 * v0.1.108 dividerPhysicalExclusions subtracts finite building rings and actual uncovered drains.
 * File: src/planet/chunkRoadBuilder.ts; layer L3, owns emitted geometry and support records.
 * Consumer: src/planet/narcoChunk3dManager.ts. Public: buildChunkRoadsGeometry, ChunkRoadGeometries, RoundaboutIslandSpec.
 * Non-responsibilities: surveyed street widths, source relocation, runtime asset persistence.
 * Units: construction east/up/south metres, WGS84 degrees, ASL metres; deterministic, no IO.
 * Knowledge: .aistudio/knowledge/project_engineering_reference/artifacts/world-reconstruction.md; CHANGELOG.md (0.1.13-alpha).
 * Status: implemented, owner acceptance and complete junction fidelity pending.
 * Global standalone path cuts: roadFootwaySpans.ts; tests/reality-first.ts; CHANGELOG.md (0.1.14-alpha).
 * Sidewalk spans delegated to roadSidewalkSpans.ts; exact North Front endpoint miters from northFrontLanding.ts.
 * Albert legacy way uses continuous lowered crossing aprons and provisional red curb lip only;
 * concrete walking surface remains unpainted; source identity gate src/world/albertStreetEvidence.ts. Tests: tests/albert-frontage-repair.ts.
 * Retains short positive road and sidewalk spans; no invented junction filling.
 * Invariants:
 *   - Zero external runtime requests; 100% driven by Layer 2 OSM geometry.
 *   - All horizontal quads emit verified +Y upward normals (FrontSide CCW).
 * Limitations:
 *   - Multi-level stacked motorway interchanges use standard grade decks.
  * v0.1.33: structural ElevationSampler supports exact revision memo and dependency tracing;
 * tests/construction-elevation-dependencies.ts. No change to terrain coordinates or units.
 * v0.1.65 shared cross-way road/sidewalk miter from roadContinuationSection.ts;
 * tests/curved-road-continuation.ts. True junction corner reconstruction remains open.
 * v0.1.100 roadMarkingPolicy.ts suppresses unsupported same-direction lane
 * paint on narrow divided carriageways; junctionSurfacePolicy.ts selects
 * a uniquely identifiable through-road finish for mixed residuals.
 * Tests civil-finish-paint.ts.
 * v0.1.66 junctionGapGeometry.ts emits only residual junction footprint after
 * ordinary top construction; throughSidewalkContinuity.ts preserves uncut through side.
 * tests/junction-gap-surfaces.ts. Road-road union remains open.
 * v0.1.69 sidewalkCornerPlan.ts/sidewalkCornerGeometry.ts: finite tangent returns
 * for qualifying ordinary junctions; tests sidewalk-corner-returns.ts. Existing
 * oversized builder remains decomposition debt; no corner algorithm embedded here.
 * v0.1.70 junctionCornerApron.ts constructs finite road-facing wedge before
 * residual junction index; tests junction-corner-apron.ts.
 * v0.1.107 restores uncut opposite sidewalk at verified cross-way through sections.
 * v0.1.106 roadEndpointOverhang shares finite terminal geometry with divider edge extraction.
 * v0.1.105 through-road endpoint sections retain true junctions; suppress
 * endpoint slack only for actual shared owners, matching footprints.
 * v0.1.71 roadMiterSection.ts shares exact section math with measured
 * roundabout approach finite sidewalk cuts; tests roundabout-approach-sidewalks.ts.
 * v0.1.82 guarded archived Belcan approach paint policy; civil-corridor-integration.ts.
 * v0.1.96 finite paired-carriageway paint intervals preserve yellow only
 * outside corroborated pairing; tests paired-carriageway-paint.ts.
 * v0.1.96 compact and explicit closed roundabout core ownership shared with
 * approach clipping; no generic paint on removed pavement. Tests compact-roundabout-ownership.ts.
 * v0.1.86 curbFinishPolicy.ts resolves each road side and median; roundabout
 * material selection includes yellow island support triangles. Unknown remains neutral.
 * v0.1.84 belcanMedianFinishEvidence.ts routes only eligible western approach
 * median concrete to the yellowCurb batch; identical turf and support.
 * Existing oversized builder remains decomposition debt; no new geometry algorithm here.
 * v0.1.83 roundaboutApproachTop.ts removes duplicate same-grade approach
 * pavement over measured cores; support uses identical residual triangles.
 */

import * as THREE from 'three';
import {WGS84_MEAN_RADIUS} from '../constants.ts';

import type {ElevationSampler} from './constructionElevationMemo.ts';
import type {WalkableBridgeDeck} from '../types.ts';
import type {NarcoChunkData} from '../world/worldRegistryTypes.ts';
import {emitCulvertStructures} from './chunkCulvertStructures.ts';
import {buildContinuousBridge} from './chunkBridgeBuilder.ts';
import {ownsRoundaboutCore} from './roundaboutCurvePlan.ts';
import {clipApproachTop,emitClippedApproachTop} from './roundaboutApproachTop.ts';
import {drapeRoadPaintTail} from './roadPaintDrape.ts';
import {resolveJunctionFinishes} from './junctionSurfacePolicy.ts';
import {createJunctionGapIndex,emitJunctionGap} from './junctionGapGeometry.ts';
import {uncutThroughSide,uncutSharedEndpointSide} from './throughSidewalkContinuity.ts';
import {createRoadSurfaceProjector,createRoadSurfaceVertexProjector} from './roadSurfaceTriangles.ts';
import {planSidewalkCorners} from './sidewalkCornerPlan.ts';
import {emitSidewalkCorners} from './sidewalkCornerGeometry.ts';
import {emitJunctionCornerAprons} from './junctionCornerApron.ts';
import {northFrontLandingSections,isNorthFrontLandingSegment,NORTH_FRONT_BEFORE,NORTH_FRONT_AFTER} from './northFrontLanding.ts';
import {emitOpenFootway} from './roadFootwaySpans.ts';
import {emitRoadSidewalkSpans} from './roadSidewalkSpans.ts';
import {roadMiterSection,roadEndpointOverhang} from './roadMiterSection.ts';
import {isAlbertContinuousApron} from '../world/albertStreetEvidence.ts';
import {roadSurfaceFinish} from './roadSurfaceAppearance.ts';
import {emitCircularCarriageway,islandSupportTriangles} from './roundaboutSurface.ts';
import {emitMeasuredPavement} from './measuredPavementGeometry.ts';
import {resolveCurbFinish,resolveMedianFinish} from '../world/curbFinishPolicy.ts';
import {emitDividerAreas} from './dividerAreaMesh.ts';
import {dividerPhysicalExclusions} from './dividerPhysicalExclusions.ts';
import {createPavementExclusionIndex,clipPavementTop} from './civilPavementClip.ts';
import {archivedBelcanCarriageway} from '../world/belcanCarriagewayEvidence.ts';
import {princessMargaretDividedCarriageway} from '../world/princessMargaretCorridorEvidence.ts';
import {opposingCenterlineSpans,shouldDrawOpposingCenterline,shouldDrawProvisionalEdgeLines,shouldDrawDividedLaneLine} from './roadMarkingPolicy.ts';
import {
  resolveChunkCorridorTopology,
  type ResolvedChunkCorridor,
} from './chunkCorridorTopology.ts';
import {
  createPosNormUvBuf,
  createPosNormUvColBuf,
  pushBox,
  pushQuadUV,
  toBufferGeometry,
  toColoredBufferGeometry,
} from './chunkGeometryUtils.ts';
import {
  emitCrosswalk,
  emitDashedLine,
  emitEdgeLine,
} from './chunkRoadMarkings.ts';
import {
  buildRoundaboutIsland,
  type RoundaboutIslandSpec,
} from './chunkRoundaboutBuilder.ts';
import type {
  BarrierSegmentCollider,
  BuildingCollider,
  SurfaceDiskCollider,
  SurfaceStripCollider,
} from './worldCollisionSystem.ts';

export type {RoundaboutIslandSpec};

export interface ChunkRoadGeometries {
  asphalt: THREE.BufferGeometry | null;
  unpaved: THREE.BufferGeometry | null;
  concreteRoad: THREE.BufferGeometry | null;
  curb: THREE.BufferGeometry | null;
  redCurb: THREE.BufferGeometry | null;
  yellowCurb: THREE.BufferGeometry | null;
  laneWhite: THREE.BufferGeometry | null;
  laneYellow: THREE.BufferGeometry | null;
  bridgeWalkways: THREE.BufferGeometry | null;
  yellowGuardrail: THREE.BufferGeometry | null;
  concrete: THREE.BufferGeometry | null;
  steel: THREE.BufferGeometry | null;
  pedestrianRail: THREE.BufferGeometry | null;
  pedestrianFence: THREE.BufferGeometry | null;
  turf: THREE.BufferGeometry | null;
  flagCloth: THREE.BufferGeometry | null;
  walkableBridges: WalkableBridgeDeck[];
  roundabouts: RoundaboutIslandSpec[];
  corridor: ResolvedChunkCorridor;
  strips: SurfaceStripCollider[];
  disks: SurfaceDiskCollider[];
  barriers: BarrierSegmentCollider[];
  monumentColliders: BuildingCollider[];
}

export function buildChunkRoadsGeometry(
  chunk: NarcoChunkData,
  anchorLat: number,
  anchorLon: number,
  metersPerLat: number,
  metersPerLon: number,
  pipeline: ElevationSampler,
  preResolved?: ResolvedChunkCorridor,
  ownsRoad: (id: string) => boolean = () => true,
  ownsJunction: (key: string) => boolean = () => true
): ChunkRoadGeometries {
  const corridor =
    preResolved ??
    resolveChunkCorridorTopology(chunk, anchorLat, anchorLon, metersPerLat, metersPerLon, pipeline);

  // Resolve partner way identity once for exact shared pedestrian seams.
  const roadById=new Map(corridor.roads.map(r=>[r.road.id,r]));
  // The existing corrected finite building-ring policy also protects road tops.
  const buildingPolygons=dividerPhysicalExclusions([],[],{records:chunk.buildings,lat:anchorLat,lon:anchorLon,my:metersPerLat,mx:metersPerLon});
  const groundExclusions=createPavementExclusionIndex(buildingPolygons);
  const landingSections=northFrontLandingSections(chunk.roads,metersPerLat,metersPerLon);
  const supportTriangles = createRoadSurfaceProjector(anchorLat,anchorLon,metersPerLat,metersPerLon);
  // Plan whole returns before shortening either straight sidewalk. The plan
  // admits only local, compatible, unobstructed finite corners.
  const cornerPlans=planSidewalkCorners(corridor,chunk,anchorLat,anchorLon,metersPerLat,metersPerLon,ownsRoad,ownsJunction);
  const asphalt = createPosNormUvBuf();
  const unpaved = createPosNormUvBuf();
  const concreteRoad=createPosNormUvBuf();
  const curb = createPosNormUvBuf();
  const redCurb = createPosNormUvBuf();
  const yellowCurb = createPosNormUvBuf();
  const laneWhite = createPosNormUvBuf();
  const laneYellow = createPosNormUvBuf();
  const bridgeWalkways = createPosNormUvBuf();
  const yellowGuardrail = createPosNormUvBuf();
  const concrete = createPosNormUvBuf();
  const steel = createPosNormUvBuf();
  const pedestrianRail = createPosNormUvBuf();
  const pedestrianFence = createPosNormUvBuf();
  const turf = createPosNormUvBuf();
  const flagCloth = createPosNormUvColBuf();

  const walkableBridges: WalkableBridgeDeck[] = [];
  const roundabouts: RoundaboutIslandSpec[] = [];
  const strips: SurfaceStripCollider[] = [];
  const disks: SurfaceDiskCollider[] = [];
  const barriers: BarrierSegmentCollider[] = [];
  const monumentColliders: BuildingCollider[] = [];

  // Pass 1: Continuous bridges & pedestrian overpasses (with matching colliders)
  for (const road of chunk.roads) {
    if (road.coords.length < 2 || !road.bridge || !ownsRoad(road.id)) continue;
    buildContinuousBridge(road, {
      asphalt,
      bridgeWalkways,
      concrete,
      steel,
      yellowGuardrail,
      pedestrianRail,
      pedestrianFence,
      laneWhite,
      walkableBridges,
      strips,
      barriers,
      metersPerLat,
      metersPerLon,
      bridgeAbutments: corridor.bridgeAbutments,
      landingSections,
      toLocal: corridor.toLocalRaw,
    });
  }

  // Homogeneous junctions retain the mapped surface. Mixed or unknown
  // surfaces keep the previous provisional asphalt transition.
  const junctionFinishes=resolveJunctionFinishes(corridor.roads,corridor.junctions);
  const surfaceBuffer=(finish:ReturnType<typeof roadSurfaceFinish>)=>finish==='concrete'?concreteRoad:finish==='unpaved'?unpaved:asphalt;
  // v0.1.97 assembled multi-way rings also have one deterministic owner.
  // v0.1.96 explicit closed cores own their actual pavement; compact
  // loops are not rendered as ordinary ribbons or planted islands.
  // Junction surfaces are emitted after ordinary pavement so the gap mesh
  // can subtract exact already-owned top triangles. Record candidates only.
  const junctionCandidates:import('./chunkCorridorTypes.ts').JunctionNodeInfo[]=[];
  for (const node of corridor.junctions.values()) {
    if (node.count < 2 || node.maxHalfW < 2.0 || node.insideRoundabout || !ownsJunction(node.key)) continue;
    // Circular cores own circulating pavement. Do not superimpose a generic
    // junction disk at a mapped ring connection, creating a bulging lobe.
    if(corridor.roundabouts.some(rb=>{const d=Math.hypot(node.e-rb.info.cx,node.s-rb.info.cz);return (rb.curve?.compactPaved&&d<rb.outerRadiusM)||(rb.curve?.circular&&d>rb.innerRadiusM+.3&&d<rb.outerRadiusM-.3);}))continue;
    junctionCandidates.push(node);
  }

  // Pass 3: Mitered road ribbons, continuous outer sidewalks, markings & roundabouts
  for (const rc of corridor.roads) {
    if (!ownsRoad(rc.road.id)) continue;
    const {road, pts, width, halfW, layerY, isFootway, isMajor, roundabout} = rc;
    // A complete assembled ring has one mesh/support/landscape owner.
    // Other original member IDs remain in topology, not duplicate emitters.
    if(roundabout?.sourceRoadIds&&roundabout.roadId!==road.id)continue;
    const isRoundabout = Boolean(roundabout);
    const nPts = pts.length;
    if (nPts < 2) continue;

    const isClosedLoop =
      nPts >= 4 && Math.hypot(pts[0].e - pts[nPts - 1].e, pts[0].s - pts[nPts - 1].s) < 2.2;

    const leftPts: Array<{x: number; y: number; z: number}> = [];
    const rightPts: Array<{x: number; y: number; z: number}> = [];
    const leftOuterSw: Array<{x: number; y: number; z: number; lat: number; lon: number; asl: number}> = [];
    const rightOuterSw: Array<{x: number; y: number; z: number; lat: number; lon: number; asl: number}> = [];
    const arcDist: number[] = [0];

    const albertApron=isAlbertContinuousApron(road);
    const swW = isMajor ? 1.55 : 1.15;
    const swStepH = 0.16;

    for (let i = 1; i < nPts; i++) {
      arcDist.push(arcDist[i - 1] + Math.hypot(pts[i].e - pts[i - 1].e, pts[i].s - pts[i - 1].s));
    }

    for (let i = 0; i < nPts; i++) {
      const p = pts[i];
      // Shared cross-section keeps topology clipping and emitted geometry identical.
      const {nx:mx,nz:mz,scale:miterFactor}=roadMiterSection(pts,i,road.id,corridor.junctions,landingSections);

      const ry = p.y + layerY;
      const asl = p.rawElev + layerY;
      const roadScale = halfW * miterFactor;
      const swScale = (halfW + swW) * miterFactor;

      leftPts.push({x: p.e - mx * roadScale, y: ry, z: p.s - mz * roadScale});
      rightPts.push({x: p.e + mx * roadScale, y: ry, z: p.s + mz * roadScale});
      leftOuterSw.push({
        x: p.e - mx * swScale,
        y: ry + swStepH,
        z: p.s - mz * swScale,
        lat: p.lat + (mz * (halfW + swW * 0.5)) / metersPerLat,
        lon: p.lon - (mx * (halfW + swW * 0.5)) / metersPerLon,
        asl: asl + swStepH,
      });
      rightOuterSw.push({
        x: p.e + mx * swScale,
        y: ry + swStepH,
        z: p.s + mz * swScale,
        lat: p.lat - (mz * (halfW + swW * 0.5)) / metersPerLat,
        lon: p.lon + (mx * (halfW + swW * 0.5)) / metersPerLon,
        asl: asl + swStepH,
      });
    }

    // Select the road finish from explicit source evidence without changing
    // the mitered top or support geometry. Culvert/bridge construction remains separate.
    // Surface selection changes only the material batch, not physical dimensions.
    const finish=roadSurfaceFinish(road),roughRoad=!isFootway&&finish==='unpaved';
    // Mapped cycleways are non-vehicle paths with their actual surface finish.
    const cycleway=road.highway==='cycleway';
    const targetRoadBuf=isFootway&&!cycleway?curb:surfaceBuffer(finish);
    const roadName = road.name || (cycleway?'Bike Path':isFootway ? 'Pedestrian Path' : 'Urban Street');

    // Circular cores share radial geometry with their island; irregular loops retain source ribbons.
    if(roundabout?.curve?.circular)emitCircularCarriageway(targetRoadBuf,strips,roundabout,roadName,anchorLat,anchorLon,metersPerLat,metersPerLon);
    for (let i = 0; i < nPts - 1 && !roundabout?.curve?.circular; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const segLen = Math.hypot(b.e - a.e, b.s - a.s);
      // Preserve short mapped connectors instead of leaving a missing strip.
      if (segLen < 0.05) continue;

      const lA = leftPts[i];
      const rA = rightPts[i];
      const lB = leftPts[i + 1];
      const rB = rightPts[i + 1];
      // Float32 meshes must cover the exact geographical endpoint, not terminate
      // on an ambiguous raster/triangle edge. Stay within collider end slack.
      const ux = (b.e - a.e) / segLen, uz = (b.s - a.s) / segLen;
      const shift = (v: {x:number;y:number;z:number}, m:number) => ({x:v.x+ux*m,y:v.y,z:v.z+uz*m});
      // Exact joined cross-sections need no independent endpoint overhang.
      const first = roadEndpointOverhang(pts,i,road.id,corridor.junctions,isClosedLoop,landingSections);
      const last = roadEndpointOverhang(pts,i+1,road.id,corridor.junctions,isClosedLoop,landingSections);
      const ta=shift(lA,first), tb=shift(rA,first), tc=shift(rB,last), td=shift(lB,last);
      const v0 = arcDist[i] / 8.0;
      const v1 = arcDist[i + 1] / 8.0;

      // Top asphalt/pavement ribbon (+Y upward normal) + downward shoulder skirts
      const skirtDrop = rc.segIsCulvert[i] ? 0.45 : 0.30;
      // A pedestrian line across asphalt is not a second physical sidewalk.
      const footCuts=rc.footwayVehicleCuts?.[i];
      if(isFootway&&footCuts?.length){
        emitOpenFootway({buf:targetRoadBuf,strips,support:supportTriangles,quad:[lA,rA,rB,lB],cuts:footCuts,v0,v1,drop:skirtDrop,
          strip:{lat1:a.lat,lon1:a.lon,lat2:b.lat,lon2:b.lon,halfWidthM:halfW+.12,startElevM:a.rawElev+layerY,endElevM:b.rawElev+layerY,kind:'sidewalk',roadName,roadWidthM:width}});
        continue;
      }
      // A measured or explicitly mapped closed ring owns its core; do
      // not stack the same-grade approach pavement on it.
      const coreResidual=!isFootway&&!isRoundabout&&corridor.roundabouts.some(rb=>ownsRoundaboutCore(rb.curve))?clipApproachTop([ta,tb,tc,td],corridor.roundabouts):null;
      // Clip only occupied ground area, keeping the remaining mesh and support.
      const residual=!isFootway&&!isRoundabout?clipPavementTop([ta,tb,tc,td],coreResidual,groundExclusions):coreResidual;
      if(residual)emitClippedApproachTop(targetRoadBuf,residual,[ta,tb,tc,td],v0,v1,skirtDrop);
      else{
      pushQuadUV(targetRoadBuf, ta.x, ta.y, ta.z, tb.x, tb.y, tb.z, tc.x, tc.y, tc.z, td.x, td.y, td.z, 0, v0, 1, v1);
      pushQuadUV(targetRoadBuf, ta.x, ta.y - skirtDrop, ta.z, ta.x, ta.y, ta.z, td.x, td.y, td.z, td.x, td.y - skirtDrop, td.z, 0, v0, 0.15, v1);
      pushQuadUV(targetRoadBuf, tc.x, tc.y - skirtDrop, tc.z, tc.x, tc.y, tc.z, tb.x, tb.y, tb.z, tb.x, tb.y - skirtDrop, tb.z, 0, v0, 0.15, v1);

      }
      // Use actual emitted top triangles; an entirely clipped approach has no support.
      if(residual===null||residual.length)strips.push({
        lat1: a.lat,
        lon1: a.lon,
        lat2: b.lat,
        lon2: b.lon,
        halfWidthM: halfW + 0.12,
        startElevM: a.rawElev + layerY,
        endElevM: b.rawElev + layerY,
        kind: isRoundabout ? 'roundabout' : rc.segIsCulvert[i] ? 'culvert' : isFootway ? 'sidewalk' : 'road',
        roadName,
        roadWidthM: width,
        triangles: residual?residual.map(([p,q,r])=>supportTriangles(p,q,r,r)[0]):supportTriangles(ta,tb,tc,td),
      });

      if (isFootway) continue;

      const startJunc = corridor.junctions.get(a.key);
      const endJunc = corridor.junctions.get(b.key);
      const startIsJunction = (startJunc?.count ?? 1) >= 2;
      const endIsJunction = (endJunc?.count ?? 1) >= 2;

      const dx = (b.e - a.e) / segLen;
      const dz = (b.s - a.s) / segLen;
      const nx = -dz;
      const nz = dx;

      const trimStart = startIsJunction
        ? Math.min(segLen * 0.42, (startJunc?.maxHalfW ?? halfW) * 0.95)
        : 0;
      const trimEnd = endIsJunction
        ? Math.min(segLen * 0.42, (endJunc?.maxHalfW ?? halfW) * 0.95)
        : 0;
      const usableLen = segLen - trimStart - trimEnd;

      // The same emitter owns ordinary interrupted sidewalks and continuous
      // lowered landing aprons, including the exact visible support triangles.
      if(!isRoundabout&&(!rc.segInRoundaboutZone[i]||rc.roundaboutSidewalkIntervals?.[i])&&(rc.leftEdgeMode[i]==='sidewalk'||rc.rightEdgeMode[i]==='sidewalk')){
        // A through street's uncut opposite sidewalk does not terminate at
        // a side-street junction. Explicit crossing cuts retain precedence.
        const keep=(idx:number,left:boolean)=>!albertApron&&!corridor.bridgeAbutments.has(pts[idx].key)&&(uncutThroughSide(rc,idx,left)||uncutSharedEndpointSide(rc,idx,left,corridor.junctions.get(pts[idx].key),roadById));
        emitRoadSidewalkSpans({rc,i,segLen,trimStart,trimEnd,step:swStepH,width:swW,v0,v1,
          sideTrimStart:[cornerPlans.trim(road.id,i,true,true,keep(i,true)?0:trimStart),cornerPlans.trim(road.id,i,true,false,keep(i,false)?0:trimStart)],
          sideTrimEnd:[cornerPlans.trim(road.id,i,false,true,keep(i+1,true)?0:trimEnd),cornerPlans.trim(road.id,i,false,false,keep(i+1,false)?0:trimEnd)],
          left:[lA,lB,leftOuterSw[i],leftOuterSw[i+1]],right:[rA,rB,rightOuterSw[i],rightOuterSw[i+1]],
          // Fill sidewalk breaks with lowered, grade-following crossing aprons.
          // Paint is a narrow road-facing curb overlay, not a second pavement.
          // Collider triangles originate from the concrete top quads.
          landing:albertApron||isNorthFrontLandingSegment(road.id,i,nPts-1,landingSections),
          curb,sidePaint:(left)=>{const finish=resolveCurbFinish(road,left?'left':'right',[a,b]).finish;return finish==='red'?redCurb:finish==='yellow'?yellowCurb:undefined;},crossingAsphalt:albertApron?asphalt:undefined,crossingPaint:albertApron?laneWhite:undefined,strips,supportTriangles});
      }

      // Clean post-junction lane markings & zebra crosswalks (NEVER inside roundabout approaches!)
      // Small tangent-arc sectors retain continuous whole-way paint phase.
      if (!roughRoad && usableLen > .05 && !rc.segInRoundaboutZone[i] && coreResidual===null) {
        const markStart = trimStart + (startIsJunction ? 0.5 : 0);
        const markEnd = segLen - trimEnd - (endIsJunction ? 0.5 : 0);
        if (markEnd > markStart + .05) {
          // Only the new lane/crosswalk triangles are clipped to this actual road top;
          // previously emitted bridge/apron paint stays in its own geometry contract.
          const whiteStart=laneWhite.pos.length,yellowStart=laneYellow.pos.length;
          const yMark = (a.y + b.y) * 0.5 + layerY + 0.018;
          if (isRoundabout) {
            emitDashedLine(laneWhite, a, b, segLen, markStart, markEnd, nx, nz, yMark, 0.13, 3.2, 2.8, arcDist[i]);
          } else if (isMajor) {
            // A mapped divided road remains divided even where its island
            // opens for a junction; use the exact historical pair evidence.
            const archivedApproach=archivedBelcanCarriageway(road);
            const isDualCarriageway = archivedApproach||princessMargaretDividedCarriageway(road)||
              rc.leftEdgeMode[i] === 'median' || rc.rightEdgeMode[i] === 'median';
            if (isDualCarriageway) {
              // Separate ways do not establish a lane count or observed paint.
              if(shouldDrawDividedLaneLine(road,width))emitDashedLine(laneWhite, a, b, segLen, markStart, markEnd, nx, nz, yMark, 0.11, 3.8, 3.4, arcDist[i]);
            } else if(shouldDrawOpposingCenterline(road)) {
              // Partial source pairing is independent of whether the whole
              // edge was assigned median ownership. Do not paint an opposing
              // traffic line through the known paired interval.
              for(const [u,v] of opposingCenterlineSpans(segLen,markStart,markEnd,rc.pairedCarriagewayIntervals?.[i]))
                emitDashedLine(laneYellow,a,b,segLen,u,v,nx,nz,yMark,.12,4.5,3.2,arcDist[i]);
            }
            // Do not invent continuous white gutters on the photographed downtown corridor.
            if(shouldDrawProvisionalEdgeLines(road)){
              emitEdgeLine(laneWhite, a, b, segLen, markStart, markEnd, nx, nz, halfW - 0.36, yMark, 0.11);
              emitEdgeLine(laneWhite, a, b, segLen, markStart, markEnd, nx, nz, -(halfW - 0.36), yMark, 0.11);
            }
            if (!archivedApproach && startIsJunction && usableLen > 6.8) {
              emitCrosswalk(laneWhite, a, b, segLen, trimStart + 1.6, nx, nz, halfW - 0.6, yMark + 0.004);
            }
            if (!archivedApproach && endIsJunction && usableLen > 6.8) {
              emitCrosswalk(laneWhite, a, b, segLen, segLen - trimEnd - 1.6, nx, nz, halfW - 0.6, yMark + 0.004);
            }
          } else if (width >= 5.8 && usableLen > 5.5 && shouldDrawOpposingCenterline(road)) {
            emitDashedLine(laneWhite, a, b, segLen, markStart, markEnd, nx, nz, yMark, 0.1, 3.0, 4.0, arcDist[i]);
          }
          drapeRoadPaintTail(laneWhite,whiteStart,[ta,tb,tc,td],residual??undefined);
          drapeRoadPaintTail(laneYellow,yellowStart,[ta,tb,tc,td],residual??undefined);
        }
      }
    }

    // Compact mapped loops retain one paved core, without invented raised
    // island, curb ring, monument, vegetation or a second support disk.
    if (roundabout && !roundabout.curve?.compactPaved) {
      const islandParts=[curb,redCurb,yellowCurb,turf].map(buf=>({buf,start:buf.pos.length}));
      const island = buildRoundaboutIsland(
        road,
        roundabout.info,
        halfW,
        layerY,
        chunk.pois,
        corridor.toLocalRaw,
        {curb, redCurb, yellowCurb, turf, concrete, steel, flagCloth},roundabout.curve
      );
      roundabouts.push(island);
      // Reuse solid-footprint collision, using the exact masonry cap extents.
      for(const [i,solid] of (island.monumentSolids??[]).entries()){
        const minLat=anchorLat-(solid.z+solid.halfZ)/metersPerLat;
        const maxLat=anchorLat-(solid.z-solid.halfZ)/metersPerLat;
        const minLon=anchorLon+(solid.x-solid.halfX)/metersPerLon;
        const maxLon=anchorLon+(solid.x+solid.halfX)/metersPerLon;
        const drop=(solid.x*solid.x+solid.z*solid.z)/(2*WGS84_MEAN_RADIUS);
        monumentColliders.push({id:road.id+'-monument-'+i,name:'National Flags Monument masonry',
          ring:[[minLat,minLon],[minLat,maxLon],[maxLat,maxLon],[maxLat,minLon]],
          minLat,maxLat,minLon,maxLon,baseElevM:solid.bottomY+drop,roofElevM:solid.topY+drop});
      }
      // Road strips already own actual circulating support. The island
      // disk indexes actual upward mesh triangles, not phantom flat support.
      disks.push({
        centerLat: roundabout.info.lat,
        centerLon: roundabout.info.lon,
        outerRadiusM: roundabout.innerRadiusM,
        innerRadiusM: 0,
        elevM: roundabout.ringAslM + 0.26,
        kind: 'sidewalk',
        name: `${island.name} Island`,
        triangles:islandSupportTriangles(islandParts,anchorLat,anchorLon,metersPerLat,metersPerLon),
      });
    }
  }

  // The coordinated returns own their exact raised surface before residual
  // junction pavement is evaluated; no duplicate asphalt over the curb.
  emitSidewalkCorners(cornerPlans.corners,curb,strips,supportTriangles,createRoadSurfaceVertexProjector(anchorLat,anchorLon,metersPerLat,metersPerLon));

  // The road-facing wedge shares the curb's exact boundary and material
  // transitions. Emit before indexing residual disk pavement.
  if(cornerPlans.corners.some(c=>c.apron))emitJunctionCornerAprons(cornerPlans.corners,corridor.junctions,
    createJunctionGapIndex(strips,anchorLat,anchorLon,metersPerLat,metersPerLon),surfaceBuffer,strips,
    createRoadSurfaceVertexProjector(anchorLat,anchorLon,metersPerLat,metersPerLon));

  // Construct complete finite divider area before residual junction pavement.
  // Plan the complete local island before filtering emitted ownership.
  // Filtering candidates first manufactured false curb seams.
  const medianRoads=new Map(chunk.roads.map(r=>[r.id,r]));
  if(!corridor.dividerCandidates)throw Error('Missing authoritative divider candidates');
  emitDividerAreas(corridor.dividerCandidates,corridor.roads,
    {junctions:corridor.junctions,landings:landingSections,roundabouts:corridor.roundabouts,groundExclusions,metric:{metersPerLat,metersPerLon}},
    corridor.roundabouts,m=>{const finish=resolveMedianFinish(m,medianRoads.get(m.roadId)).finish;return finish==='red'?redCurb:finish==='yellow'?yellowCurb:curb;},
    turf,strips,supportTriangles,[...dividerPhysicalExclusions(corridor.waterwaySegments,corridor.measuredPavements??[]),...buildingPolygons],m=>ownsRoad(m.roadId));

  // Fill only residual junction pavement not already supplied by the actual
  // local road/sidewalk tops. Avoid duplicate round patches and phantom support.
  if(junctionCandidates.length){
    const candidates=createJunctionGapIndex(strips,anchorLat,anchorLon,metersPerLat,metersPerLon);
    for(const node of junctionCandidates){
      // A residual junction fan must not reintroduce pavement through buildings.
      const r=node.maxHalfW*1.1,y=node.y+node.maxLayer;
      const footprint=[{x:node.e-r,z:node.s-r},{x:node.e+r,z:node.s+r}];
      const blockers=groundExclusions(footprint).map(b=>b.ring.map(q=>({...q,y})) as unknown as readonly [import('./roadSurfaceTriangles.ts').RoadSurfacePoint,import('./roadSurfaceTriangles.ts').RoadSurfacePoint,import('./roadSurfaceTriangles.ts').RoadSurfacePoint]);
      const gap=emitJunctionGap(surfaceBuffer(junctionFinishes.get(node.key)??'asphalt'),node,anchorLat,anchorLon,metersPerLat,metersPerLon,[...candidates(node),...blockers]);
      if(gap)disks.push(gap);
    }
  }

  // One physical owner for the measured local patches, regardless of duplicated
  // whole-way road ownership. The archive locates these in bz_r90_c57.
  if(chunk.id==='bz_r90_c57')for(const p of corridor.measuredPavements??[])
    emitMeasuredPavement(p,concreteRoad,strips,anchorLat,anchorLon,metersPerLat,metersPerLon);

  // Clipped structure support and positively identified pedestrian crossing rails.
  emitCulvertStructures(corridor.culverts,{concrete,yellowGuardrail,barriers,metersPerLat,metersPerLon,ownsRoad});

  return {
    asphalt: toBufferGeometry(asphalt),
    unpaved: toBufferGeometry(unpaved),
    concreteRoad: toBufferGeometry(concreteRoad),
    curb: toBufferGeometry(curb),
    redCurb: toBufferGeometry(redCurb),
    yellowCurb: toBufferGeometry(yellowCurb),
    laneWhite: toBufferGeometry(laneWhite),
    laneYellow: toBufferGeometry(laneYellow),
    bridgeWalkways: toBufferGeometry(bridgeWalkways),
    yellowGuardrail: toBufferGeometry(yellowGuardrail),
    concrete: toBufferGeometry(concrete),
    steel: toBufferGeometry(steel),
    pedestrianRail: toBufferGeometry(pedestrianRail),
    pedestrianFence: toBufferGeometry(pedestrianFence),
    turf: toBufferGeometry(turf),
    flagCloth: toColoredBufferGeometry(flagCloth),
    walkableBridges,
    roundabouts,
    corridor,
    strips,
    disks,
    barriers,
    monumentColliders,
  };
}
