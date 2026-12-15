/**
 * R233 canalBridgeSupports.ts bounds intermediate canal abutments. Provisional.
 * See tests/canal-bank-seams.ts, r233-audit.md, CHANGELOG.md.
 * R231 canalFootbridgeGrade.ts receives resolved approach evidence via
 * chunkRoadBuilder.ts and chunkBridgeBuilder.ts for chunkPedestrianBridge.ts.
 * Provisional L3 grade only. tests/canal-footbridge.ts, r231-audit.md, CHANGELOG.md.
 * File src/planet/chunkBridgeBuilder.ts. R230 chunkRoadBuilder.ts selects deck
 * material. roadMarkingPolicy.ts and roadSurfaceAppearance.ts guard center paint.
 * Tests tests/deck-grade-clip.ts. See r230-audit.md and CHANGELOG.md.
 * 10-99 System B — Continuous Bridge & Elevated Pedestrian Overpass Builder
 *
 * Purpose:
 *   Reconstructs persistent Layer 2 bridges as single continuous structural
 *   spans rather than fragmented per-segment boxes, cleanly differentiating
 *   elevated pedestrian overpasses (e.g., Manuel Esquivel Overpass) from
 *   vehicular waterway/highway bridges (e.g., BelCan Bridge, Swing Bridge).
 * Responsibilities:
 *   - Compute cumulative polyline arc length for continuous smooth elevation
 *     profiles (grounded sidewalk ramp/stairs -> elevated main deck -> exit).
 *   - Build open steel post-and-rail balustrades, thin structural decks, and
 *     slender cylindrical shoulder columns for pedestrian overpasses at ~5.35 m
 *     vertical highway clearance so underlying roadways remain unobstructed.
 *   - Emit synchronized `SurfaceStripCollider` (bridge / overpass) and
 *     `BarrierSegmentCollider` (bridge_railing) records for 1:1 physics parity.
 * Dependencies:
 *   - `../types.ts`, `../world/worldRegistryTypes.ts`, `./chunkGeometryUtils.ts`,
 *     `./worldCollisionSystem.ts`.
 * Invariants:
 *   - Source metadata plus versioned local evidence determine bridge profiles.
 *   - Carriageway triangles share rendered footprint; actual parity requires tests.
 *   - Historic Swing Bridge uses photo-informed open-top side girders; no through-truss.
 *   - Side structure delegated to swingBridgeSideStructure.ts; dimensions provisional.
 *   - swingBridgeAssembly.ts identifies integral footways, fixes section estimate and prevents duplicate decks.
 *   - North Front canal span has sidewalks even when endpoint DEM is dry; exact top triangles.
 *   - Generic parapet mesh and collider follow the same grade via chunkSlopedBeam.ts.
 *   - North Front carriageway and sidewalks share exact approach miters from northFrontLanding.ts.
 *   - Linear short connector preserves approach datum; no claim of full route acceptance.
 *   - v0.1.32 all detailed vehicle bridges use roadDimensionPolicy.ts with topology;
 *     named section evidence remains, tests road-dimension-policy.ts and bridge-parity.ts.
 * R47: bounded fallback abutment stations; chunkBridgeProfile.ts owns station query validation.
 * L3 derived geometry, caller-owned buffers; local metres/geographic degrees.
 * Public buildContinuousBridge, BridgeBuildContext; no IO or source mutation.
 * Deterministic source topology, explicit station errors; does not establish surveyed
 * absolute elevation, structure/flood clearance or owner acceptance.
 * Depends on riverBridgeGrade.ts, chunkBridgeProfile.ts, chunkPedestrianBridge.ts,
 * shortBridgeSupportPlan.ts; tests/bridge-profile-range.ts, R47 register. Candidate.
 * File: src/planet/chunkBridgeBuilder.ts; consumer chunkRoadBuilder.ts.
 * Tests: bridge-parity.ts, north-front-truck.ts; knowledge artifacts/dump-truck.md.
 * v0.1.39: provisional inland foundation seating, not surveyed foundation design.
 * R45: riverBridgeGrade.ts classifies finite elevated river crossings and
 * prepares a shared bounded grade before either deck emitter. Legacy coastal
 * section and structural approximations remain; no surveyed deck clearance.
 * Tests: tests/inland-bridge-grade.ts; source evidence in R45 Master Register.
 * Short generic straight spans use a bounded visual foundation plan; reviewed
 * structures keep their existing foundation path. No surveyed design claim.
 * Limitations:
 *   - Spiral switchback staircases are approximated as continuous ramp/stair
 *     approaches aligned with the OSM footway centerline.
 */

import {shouldDrawOpposingCenterline} from './roadMarkingPolicy.ts';
import {isExplicitUnpavedRoad} from './roadSurfaceAppearance.ts';
import {buildPedestrianOverpass} from './chunkPedestrianBridge.ts';
import {findElevatedRiverCrossing,applyRiverBridgeGrade,RIVER_BRIDGE_GRADE_SPAN_M} from './riverBridgeGrade.ts';
import type {ResolvedRoadCorridor,ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';
import {planCanalBridgeSupports} from './canalBridgeSupports.ts';
import {planShortBridgeSupports} from './shortBridgeSupportPlan.ts';
import {emitSwingBridgeSides} from './swingBridgeSideStructure.ts';
import {emitSlopedBeam} from './chunkSlopedBeam.ts';
import type {LandingSections} from './northFrontLanding.ts';
import {isIntegratedSwingWalkway,SWING_BRIDGE_ID,SWING_SECTION} from './swingBridgeAssembly.ts';
import {buildPolylinePoints,computeBridgeEdges,sampleSpanPoint,sampleSpanTangent,type SpanPoint} from './chunkBridgeProfile.ts';
import type {WalkableBridgeDeck} from '../types.ts';
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
import {
  pushBox,
  pushCylinderPillar,
  pushQuadUV,
  type PosNormUvBuf,
} from './chunkGeometryUtils.ts';
import {quantizeCoordKey} from './chunkCorridorTypes.ts';
import {getEffectiveRoadWidth,isPedestrianOverpass} from './roadDimensionPolicy.ts';
export {isPedestrianOverpass} from './roadDimensionPolicy.ts';
import type {DeckVertex} from './pedestrianDeckSupport.ts';
import type {
  BarrierSegmentCollider,
  SurfaceStripCollider,
} from './worldCollisionSystem.ts';

export interface BridgeBuildContext {
  asphalt: PosNormUvBuf;
  bridgeWalkways: PosNormUvBuf;
  concrete: PosNormUvBuf;
  steel: PosNormUvBuf;
  yellowGuardrail?: PosNormUvBuf;
  pedestrianRail?: PosNormUvBuf;
  pedestrianFence?: PosNormUvBuf;
  laneWhite: PosNormUvBuf;
  walkableBridges: WalkableBridgeDeck[];
  strips: SurfaceStripCollider[];
  barriers: BarrierSegmentCollider[];
  metersPerLat: number;
  metersPerLon: number;
  bridgeAbutments?: Map<string, number>;
  /** Actual resolved surface waterway topology, independent of render height. */
  waterwaySegments?:readonly ResolvedWaterwaySegment[];
  /** Ground corridors for exact pedestrian landings and underpass checks. */
  approaches?:readonly ResolvedRoadCorridor[];
  landingSections?:LandingSections;
  toLocal: (lat: number, lon: number) => {
    east: number;
    south: number;
    elev: number;
    rawElev: number;
    curveDrop: number;
  };
}

export function buildContinuousBridge(
  road: NarcoRoad,
  ctx: BridgeBuildContext
): void {
  // Integral mapped sidewalks are emitted once by their physical parent bridge.
  if(isIntegratedSwingWalkway(road))return;
  // Highway footpaths and elevated river crossings require distinct grade
  // policies. Use actual finite topology before interpreting source height.
  const riverCrossing=findElevatedRiverCrossing(road,ctx);
  const pedestrian=isPedestrianOverpass(road);
  const {pts, totalLen, maxGroundAsl, minGroundAsl} = buildPolylinePoints(road,ctx.toLocal,pedestrian?2:riverCrossing?RIVER_BRIDGE_GRADE_SPAN_M:Infinity);
  if (pts.length < 2 || totalLen < 0.35) return;
  if(riverCrossing)applyRiverBridgeGrade(pts,totalLen,ctx.bridgeAbutments);

  if (pedestrian) {
    buildPedestrianOverpass(road, pts, totalLen, maxGroundAsl, ctx,Boolean(riverCrossing));
  } else {
    buildVehicularBridge(road, pts, totalLen, maxGroundAsl, minGroundAsl, ctx,Boolean(riverCrossing));
  }
}

function buildVehicularBridge(
  road: NarcoRoad,
  pts: SpanPoint[],
  totalLen: number,
  maxGroundAsl: number,
  minGroundAsl: number,
  ctx: BridgeBuildContext,
  riverGradePrepared:boolean
): void {
  // Use the same width policy as road topology, including historical section
  // evidence and ordinary class defaults. No independent bridge width guess.
  const isNorthFront=road.id==='w_1092725323';
  const isMappedSwing=road.id===SWING_BRIDGE_ID;
  const width=getEffectiveRoadWidth(road);
  const halfW = width * 0.5;
  const lowerName = (road.name || '').toLowerCase();
  const isSwingBridge = lowerName.includes('swing');
  // A short mapped canal span may have only land-side endpoint DEM samples.
  // Grade admission and section appearance are separate. Newly sampled
  // inland spans must not acquire unsupported generic trusses or sidewalks.
  const spansWater = !riverGradePrepared&&minGroundAsl < 0.35 || isSwingBridge || isNorthFront;
  const walkWidth=isMappedSwing?SWING_SECTION.walkwayM:1.15;
  const walkGap=isMappedSwing?SWING_SECTION.innerGapM:isNorthFront?0:.075;
  const walkStep=isNorthFront?.16:.24;
  const walkOuter=halfW+walkGap+walkWidth;
  // A historic swing plate-girder bridge is not a through-truss.
  const isTrussBridge = !isSwingBridge && spansWater && totalLen > 24 && totalLen < 120;

  const startPt = pts[0];
  const endPt = pts[pts.length - 1];
  const startEndAsl =
    ctx.bridgeAbutments?.get(quantizeCoordKey(startPt.lat, startPt.lon)) ??
    Math.max(1.36, startPt.rawGroundAsl) + 0.18;
  const endEndAsl =
    ctx.bridgeAbutments?.get(quantizeCoordKey(endPt.lat, endPt.lon)) ??
    Math.max(1.36, endPt.rawGroundAsl) + 0.18;
  const bankAsl = Math.max(1.38, maxGroundAsl, startEndAsl, endEndAsl);
  const baseDeckAsl = spansWater ? Math.max(2.38, bankAsl + 0.72) : Math.max(1.88, bankAsl + 0.42);
  const crownRise = isSwingBridge
    ? 0.48
    : spansWater
      ? Math.min(1.85, Math.max(0.75, totalLen * 0.028))
      : Math.min(1.0, Math.max(0.35, totalLen * 0.018));

  // Preserve the legacy coastal and non-river profile. For a mapped inland
  // crossing the shared endpoint-constrained grade is already prepared.
  if(!riverGradePrepared)for (const p of pts) {
    const u = totalLen > 0.1 ? p.arcM / totalLen : 0.5;
    const camber = Math.sin(u * Math.PI);
    const linearEndAsl = startEndAsl * (1 - u) + endEndAsl * u;
    const peakAsl = Math.max(linearEndAsl + 0.25, baseDeckAsl + crownRise);
    p.deckAsl = linearEndAsl * (1 - camber) + peakAsl * camber;
    p.deckY = p.deckAsl - p.curveDrop;
  }

  const {leftEdge, rightEdge} = computeBridgeEdges(pts, halfW);
  // Share the exact endpoint miter with the adjoining North Front road ribbons.
  const landingAt=(p:SpanPoint)=>isNorthFront?ctx.landingSections?.get(quantizeCoordKey(p.lat,p.lon)):undefined;
  for(const i of [0,pts.length-1]){
    const p=pts[i],m=landingAt(p);if(!m)continue;
    leftEdge[i]={x:p.e-m.nx*m.scale*halfW,y:p.deckY,z:p.s-m.nz*m.scale*halfW};
    rightEdge[i]={x:p.e+m.nx*m.scale*halfW,y:p.deckY,z:p.s+m.nz*m.scale*halfW};
  }
  const name = road.name || 'Bridge';

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const segLen = Math.hypot(b.e - a.e, b.s - a.s);
    if (segLen < 0.25) continue;

    const lA = leftEdge[i];
    const rA = rightEdge[i];
    const lB = leftEdge[i + 1];
    const rB = rightEdge[i + 1];
    const deckThick = isTrussBridge ? 0.52 : 0.65;
    const v0 = a.arcM / 8.0;
    const v1 = b.arcM / 8.0;

    const girderBuf = isTrussBridge || isSwingBridge ? ctx.steel : ctx.concrete;
    pushQuadUV(ctx.asphalt, lA.x, lA.y, lA.z, rA.x, rA.y, rA.z, rB.x, rB.y, rB.z, lB.x, lB.y, lB.z, 0, v0, 1, v1);
    pushQuadUV(girderBuf, lB.x, lB.y - deckThick, lB.z, rB.x, rB.y - deckThick, rB.z, rA.x, rA.y - deckThick, rA.z, lA.x, lA.y - deckThick, lA.z, 0, v0, 1, v1);
    pushQuadUV(girderBuf, lA.x, lA.y - deckThick, lA.z, lA.x, lA.y + 0.16, lA.z, lB.x, lB.y + 0.16, lB.z, lB.x, lB.y - deckThick, lB.z, 0, v0, 0.3, v1);
    pushQuadUV(girderBuf, rB.x, rB.y - deckThick, rB.z, rB.x, rB.y + 0.16, rB.z, rA.x, rA.y + 0.16, rA.z, rA.x, rA.y - deckThick, rA.z, 0, v0, 0.3, v1);

    const dx = (b.e - a.e) / segLen;
    const dz = (b.s - a.s) / segLen;
    const nx = -dz;
    const nz = dx;
    const mx = (a.e + b.e) * 0.5;
    const mz = (a.s + b.s) * 0.5;
    const my = (a.deckY + b.deckY) * 0.5;
    const midAsl = (a.deckAsl + b.deckAsl) * 0.5;

    const railOff = spansWater ? walkOuter : halfW + 0.18;
    for (const side of [-1, 1]) {
      if (spansWater) {
        const offset = side * (halfW + walkGap + walkWidth/2);
        ctx.strips.push({
          lat1: a.lat - nz * offset / ctx.metersPerLat,
          lat2: b.lat - nz * offset / ctx.metersPerLat,
          lon1: a.lon + nx * offset / ctx.metersPerLon,
          lon2: b.lon + nx * offset / ctx.metersPerLon,
          halfWidthM: walkWidth / 2,
          startElevM: a.deckAsl + walkStep, endElevM: b.deckAsl + walkStep,
          kind: 'sidewalk', roadName: name, roadWidthM: walkWidth, isElevated: true,
        });
        // Use the same endpoint height profile as collision, rather than a horizontal midpoint box.
        const lo = offset - walkWidth / 2, hi = offset + walkWidth / 2;
        // Left is the smaller signed offset; this gives the top face +Y winding.
        // Road, sidewalk and rail endpoints follow one shared cross-section.
        const at=(p:SpanPoint,o:number)=>{const m=landingAt(p);return {x:p.e+(m?m.nx*m.scale:nx)*o,y:p.deckY+walkStep,z:p.s+(m?m.nz*m.scale:nz)*o};};
        const l0=at(a,lo),r0=at(a,hi),l1=at(b,lo),r1=at(b,hi);
        // The support footprint uses exactly the visible sidewalk top triangles.
        const vertex=(p:SpanPoint,v:{x:number;z:number}):DeckVertex=>[p.lat-(v.z-p.s)/ctx.metersPerLat,p.lon+(v.x-p.e)/ctx.metersPerLon,p.deckAsl+walkStep];
        const al=vertex(a,l0),ar=vertex(a,r0),bl=vertex(b,l1),br=vertex(b,r1);
        ctx.strips[ctx.strips.length-1].triangles=[[al,ar,br],[al,br,bl]];
        const slab = ctx.bridgeWalkways;
        pushQuadUV(slab,l0.x,l0.y,l0.z,r0.x,r0.y,r0.z,r1.x,r1.y,r1.z,l1.x,l1.y,l1.z);
        pushQuadUV(slab,r0.x,r0.y-0.24,r0.z,l0.x,l0.y-0.24,l0.z,l1.x,l1.y-0.24,l1.z,r1.x,r1.y-0.24,r1.z);
        pushQuadUV(slab,l0.x,l0.y-0.24,l0.z,l0.x,l0.y,l0.z,l1.x,l1.y,l1.z,l1.x,l1.y-0.24,l1.z);
        pushQuadUV(slab,r1.x,r1.y-0.24,r1.z,r1.x,r1.y,r1.z,r0.x,r0.y,r0.z,r0.x,r0.y-0.24,r0.z);
        if (i === 0) pushQuadUV(slab,r0.x,r0.y-0.24,r0.z,r0.x,r0.y,r0.z,l0.x,l0.y,l0.z,l0.x,l0.y-0.24,l0.z);
        if (i === pts.length-2) pushQuadUV(slab,l1.x,l1.y-0.24,l1.z,l1.x,l1.y,l1.z,r1.x,r1.y,r1.z,r1.x,r1.y-0.24,r1.z);
      }
      // Swing Bridge has its own side-girder and balustrade reconstruction.
      if(isSwingBridge)continue;
      // Follow deck grade at each endpoint rather than a floating midpoint box.
      const pa={x:a.e+side*nx*railOff,y:a.deckY,z:a.s+side*nz*railOff};
      const pb={x:b.e+side*nx*railOff,y:b.deckY,z:b.s+side*nz*railOff};
      emitSlopedBeam(ctx.concrete,{...pa,y:pa.y+.28},{...pb,y:pb.y+.28},.24,.56);
      emitSlopedBeam(ctx.steel,{...pa,y:pa.y+.98},{...pb,y:pb.y+.98},.07,.08);

      // Physical bridge parapet barrier
      const offM = side * railOff;
      ctx.barriers.push({
        lat1: a.lat - (nz * offM) / ctx.metersPerLat,
        lon1: a.lon + (nx * offM) / ctx.metersPerLon,
        lat2: b.lat - (nz * offM) / ctx.metersPerLat,
        lon2: b.lon + (nx * offM) / ctx.metersPerLon,
        baseElevM:a.deckAsl,topElevM:a.deckAsl+1.02,
        endBaseElevM:b.deckAsl,endTopElevM:b.deckAsl+1.02,
        thicknessM:0.24,
        kind: 'bridge_railing',
      });
    }

    if(isSwingBridge)emitSwingBridgeSides(a,b,halfW,ctx,walkOuter);

    // A short bridge does not establish a second lane. Match ordinary
    // approach eligibility and omit unsupported paint on rough decks.
    if(width>=5.8&&shouldDrawOpposingCenterline(road)&&!isExplicitUnpavedRoad(road)){
      const dashW = 0.13;
      pushQuadUV(
        ctx.laneWhite,
        a.e - nx * dashW, a.deckY + 0.02, a.s - nz * dashW,
        a.e + nx * dashW, a.deckY + 0.02, a.s + nz * dashW,
        b.e + nx * dashW, b.deckY + 0.02, b.s + nz * dashW,
        b.e - nx * dashW, b.deckY + 0.02, b.s - nz * dashW,
        0, 0, 1, 1
      );
    }
    const deckHalf = spansWater ? walkOuter : halfW + .25;
    ctx.walkableBridges.push({
      lat1: a.lat, lon1: a.lon, lat2: b.lat, lon2: b.lon,
      halfWidthM: deckHalf, startElevM: a.deckAsl, midElevM: midAsl, endElevM: b.deckAsl, rampFraction: 0,
    });
    ctx.strips.push({
      lat1: a.lat, lon1: a.lon, lat2: b.lat, lon2: b.lon,
      halfWidthM: halfW,
      startElevM: a.deckAsl,
      endElevM: b.deckAsl,
      kind: 'bridge',
      roadName: name,
      // Report carriageway width, not the combined deck and walkways.
      roadWidthM: width,
      isElevated: true,
      triangles:(()=>{
        const vertex=(p:SpanPoint,v:{x:number;z:number}):DeckVertex=>[p.lat-(v.z-p.s)/ctx.metersPerLat,p.lon+(v.x-p.e)/ctx.metersPerLon,p.deckAsl];
        const al=vertex(a,lA),ar=vertex(a,rA),bl=vertex(b,lB),br=vertex(b,rB);
        return [[al,ar,br],[al,br,bl]] as const;
      })(),
    });
  }

  // Generic provisional through-truss for other mapped spans only.
  if (isTrussBridge) {
    const trussH = 4.9;
    const bayCount = Math.max(4, Math.min(12, Math.round(totalLen / 5.5)));
    const trussHalfW = halfW + 0.18;
    for (let k = 0; k <= bayCount; k++) {
      const p = sampleSpanPoint(pts, (totalLen * k) / bayCount);
      const dir = sampleSpanTangent(pts, (totalLen * k) / bayCount);
      const nx = -dir.dz;
      const nz = dir.dx;
      const bayFrac = k / bayCount;
      const chordH = trussH * (0.62 + 0.38 * Math.sin(bayFrac * Math.PI));

      for (const side of [-1, 1]) {
        const px = p.e + side * nx * trussHalfW;
        const pz = p.s + side * nz * trussHalfW;
        pushBox(ctx.steel, px, p.deckY + chordH * 0.5, pz, dir.dx, dir.dz, 0.22, chordH, 0.22);
      }
      if (k > 0 && k < bayCount) {
        pushBox(ctx.steel, p.e, p.deckY + chordH, p.s, dir.dx, dir.dz, trussHalfW * 2 + 0.22, 0.22, 0.22);
      }
      if (k < bayCount) {
        const p2 = sampleSpanPoint(pts, (totalLen * (k + 1)) / bayCount);
        const nextH = trussH * (0.62 + 0.38 * Math.sin(((k + 1) / bayCount) * Math.PI));
        const bdx = p2.e - p.e, bdz = p2.s - p.s, bLen = Math.hypot(bdx, bdz) || 1;
        const udx = bdx / bLen, udz = bdz / bLen, unx = -udz, unz = udx;
        const topY = (p.deckY + chordH + p2.deckY + nextH) * 0.5;
        const midY = (p.deckY + p2.deckY) * 0.5 + (chordH + nextH) * 0.26;
        for (const side of [-1, 1]) {
          const cx = (p.e + p2.e) * 0.5 + side * unx * trussHalfW;
          const cz = (p.s + p2.s) * 0.5 + side * unz * trussHalfW;
          pushBox(ctx.steel, cx, topY, cz, udx, udz, 0.22, 0.24, bLen + 0.15);
          pushBox(ctx.steel, cx, midY, cz, udx, udz, 0.14, 0.14, bLen);
          pushBox(ctx.steel, cx, (p.deckY + topY) * 0.5, cz, udx, udz, 0.14, topY - p.deckY, 0.14);
        }
      }
    }
  }

  // Keep reviewed structures and river grades out of generic canal planning.
  const reviewed=isNorthFront||isMappedSwing||isSwingBridge;
  const shortSupports = planShortBridgeSupports(
    totalLen, spansWater ? walkOuter * 2 : width, pts.length,
    reviewed,
  ) ?? (reviewed||riverGradePrepared?null:planCanalBridgeSupports(pts,spansWater?walkOuter*2:width,ctx.waterwaySegments));
  // Even a very short nonstandard span must not request a station beyond
  // its endpoint. Keep the existing setback on ordinary spans; the smaller
  // midpoint-limited setback handles sub-metre fallback geometry.
  const setbackM=Math.min(.5,totalLen/2);
  const abutments = shortSupports?.abutments ??
    [setbackM,totalLen-setbackM].map(stationM => ({stationM, depthM: 2.2, widthM: width + 2.4}));
  for (const ab of abutments) {
    const p = sampleSpanPoint(pts, ab.stationM), dir = sampleSpanTangent(pts, ab.stationM);
    // Inland foundations seat beneath local terrain, not ocean level.
    const abBase = p.rawGroundAsl>8?p.groundY-1.4:Math.min(-2.8,p.groundY-1.4), abH = Math.max(1.6, p.deckY - 0.45 - abBase);
    pushBox(ctx.concrete, p.e, abBase + abH * 0.5, p.s, dir.dx, dir.dz, ab.widthM, abH, ab.depthM);
  }

  if (isSwingBridge) {
    const mid = sampleSpanPoint(pts, totalLen * 0.5);
    pushCylinderPillar(ctx.concrete, mid.e, -4.2, mid.s, Math.min(3.2, halfW * 0.72), Math.max(2.0, mid.deckY - 0.45 + 4.2), 16);
  } else if (!shortSupports) {
    const pierCount = totalLen > 40 ? 3 : totalLen > 18 ? 2 : 1;
    for (let k = 1; k <= pierCount; k++) {
      const p = sampleSpanPoint(pts, (totalLen * k) / (pierCount + 1));
      const dir = sampleSpanTangent(pts, (totalLen * k) / (pierCount + 1));
      const baseElev = p.rawGroundAsl>8?p.groundY-1.5:Math.min(-3.8,p.groundY-1.5), pierH = Math.max(1.5, p.deckY - 0.55 - baseElev);
      for (const side of [-0.62, 0.62]) {
        pushCylinderPillar(ctx.concrete, p.e - dir.dz * halfW * side, baseElev, p.s + dir.dx * halfW * side, 0.52, pierH, 10);
      }
    }
  }
}

