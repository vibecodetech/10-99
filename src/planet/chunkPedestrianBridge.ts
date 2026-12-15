/**
 * R231 canalFootbridgeGrade.ts receives resolved approach evidence via
 * chunkRoadBuilder.ts and chunkBridgeBuilder.ts for chunkPedestrianBridge.ts.
 * Provisional L3 grade only. tests/canal-footbridge.ts, r231-audit.md, CHANGELOG.md.
 * Purpose: pedestrian overpass deck, sloped rails and physical support.
 * Responsibility: pedestrian bridges only; vehicular bridge generation is separate.
 * Dependencies: bridge profile, geometry primitives and reconstruction evidence.
 * Invariants: deck top is independently probeable; rails follow grade.
 * File: src/planet/chunkPedestrianBridge.ts; Layer 3 geometry/collision emitter.
 * Consumers: chunkBridgeBuilder.ts; tests/geodetic-bridge-traversal.ts.
 * Contracts: shared vertices for deck support, continuous finite edge barriers;
 * deterministic metres/ASL, no persistent mutation or external calls.
 * Tests/knowledge: tests/physical-corridor-surfaces.ts and geodetic-bridge-traversal.ts;
 * 10-99/knowledge/belize_city_reference_reconstruction/artifacts/research.md.
 * R45: accept caller-prepared inland river grade from riverBridgeGrade.ts;
 * preserve pedestrian collision class and legacy non-river overpass behavior.
 * Tests inland-bridge-grade.ts; no measured deck datum or structural claim.
 * v0.1.32 uses roadDimensionPolicy.ts, with the Pallotti variable-width
 * profile retained. Tests road-dimension-policy.ts. Status: provisional.
 */
import {prepareCanalFootbridge} from './canalFootbridgeGrade.ts';
import {getEffectiveRoadWidth} from './roadDimensionPolicy.ts';
import type {NarcoRoad} from '../world/worldRegistryTypes.ts';
import type {BridgeBuildContext} from './chunkBridgeBuilder.ts';
import {computeBridgeEdges,sampleSpanPoint,type SpanPoint} from './chunkBridgeProfile.ts';
import {pushBox,pushCylinderPillar,pushQuadUV} from './chunkGeometryUtils.ts';
import {pallottiProfile} from './pallottiBridgeProfile.ts';
import type {DeckVertex,DeckTriangle} from './pedestrianDeckSupport.ts';
import {emitSlopedBeam} from './chunkSlopedBeam.ts';
function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

export function buildPedestrianOverpass(
  road: NarcoRoad,
  pts: SpanPoint[],
  totalLen: number,
  maxGroundAsl: number,
  ctx: BridgeBuildContext,
  riverGradePrepared=false
): void {
  const deckW = getEffectiveRoadWidth(road);
  const halfW = deckW * 0.5;
  const clearanceAsl = Math.max(1.4, maxGroundAsl) + 5.35;
  const rampLen = Math.min(18.0, totalLen * 0.28);

  // A mapped elevated river walkway uses its prepared bridge grade, not an
  // invented 5.35 m highway clearance. Pedestrian-only support kind is retained.
  const isPallotti=!riverGradePrepared&&road.id==='w_295708238';
  // Preserve dedicated river and highway profiles before deriving a canal chord.
  const canal=!riverGradePrepared&&!isPallotti&&prepareCanalFootbridge(pts,ctx);
  if(!riverGradePrepared&&!canal)for (const p of pts) {
    const distFromEnd = Math.min(p.arcM, totalLen - p.arcM);
    const t = rampLen > 0.5 ? smoothstep01(distFromEnd / rampLen) : 1.0;
    const baseGroundAsl = Math.max(1.38, p.rawGroundAsl) + 0.16;
    p.deckAsl = baseGroundAsl + (clearanceAsl - baseGroundAsl) * t;
    p.deckY = p.deckAsl - p.curveDrop;
  }

  const widths=isPallotti?pallottiProfile(pts,totalLen,clearanceAsl):pts.map(()=>halfW);
  const railBuf=isPallotti?(ctx.pedestrianRail??ctx.steel):ctx.steel;
  let nextPostArc = 0;
  const {leftEdge, rightEdge} = computeBridgeEdges(pts,halfW,widths);
  const name = road.name || (canal?'Canal Footbridge':riverGradePrepared?'Pedestrian River Bridge':'Pedestrian Overpass');
  // Use the same inset at each shared miter vertex; segment-specific normals
  // previously produced disconnected rail ends on tight switchbacks.
  const railPoint=(i:number,side:number)=>{
    const e=side<0?leftEdge[i]:rightEdge[i],p=pts[i];
    const dx=p.e-e.x,dz=p.s-e.z,len=Math.hypot(dx,dz)||1;
    return {x:e.x+dx/len*.06,z:e.z+dz/len*.06};
  };

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const segLen = Math.hypot(b.e - a.e, b.s - a.s);
    if (segLen < 0.2) continue;

    const lA = leftEdge[i];
    const rA = rightEdge[i];
    const lB = leftEdge[i + 1];
    const rB = rightEdge[i + 1];
    const slabH = 0.28;
    const v0 = a.arcM * 0.25;
    const v1 = b.arcM * 0.25;

    // Expose the actual top deck to independent raycasting, not the piers or railing.
    // Split at the actual centreline: a twisted quad around a curved incline
    // otherwise interpolates height across its diagonal instead of along the walking path.
    pushQuadUV(ctx.bridgeWalkways,lA.x,lA.y,lA.z,a.e,a.deckY,a.s,b.e,b.deckY,b.s,lB.x,lB.y,lB.z,0,v0,0.5,v1);
    pushQuadUV(ctx.bridgeWalkways,a.e,a.deckY,a.s,rA.x,rA.y,rA.z,rB.x,rB.y,rB.z,b.e,b.deckY,b.s,0.5,v0,1,v1);
    pushQuadUV(ctx.concrete, lB.x, lB.y - slabH, lB.z, rB.x, rB.y - slabH, rB.z, rA.x, rA.y - slabH, rA.z, lA.x, lA.y - slabH, lA.z, 0, v0, 1, v1);
    pushQuadUV(ctx.steel, lA.x, lA.y - slabH, lA.z, lA.x, lA.y, lA.z, lB.x, lB.y, lB.z, lB.x, lB.y - slabH, lB.z, 0, v0, 0.2, v1);
    pushQuadUV(ctx.steel, rB.x, rB.y - slabH, rB.z, rB.x, rB.y, rB.z, rA.x, rA.y, rA.z, rA.x, rA.y - slabH, rA.z, 0, v0, 0.2, v1);

    const dx = (b.e - a.e) / segLen;
    const dz = (b.s - a.s) / segLen;
    // Reference photographs show tall mesh on the upper approach and crossing;
    // exact extent remains provisional. Retain low rails on lower approaches.
    // Historical transport-plan photographs show green rails and tall protective mesh on the crossing.
    // The fence height and span limits are visual estimates, not surveyed dimensions.
    const fenced=isPallotti&&Math.min(a.deckAsl,b.deckAsl)>=clearanceAsl-.65;
    const fenceH=fenced?2.05:1.12;
    for (const rh of fenced?[0.58,1.12,fenceH]:[0.58,1.12]) {
      for (const side of [-1, 1]) {
        const {x:rxA,z:rzA}=railPoint(i,side),{x:rxB,z:rzB}=railPoint(i+1,side);
        emitSlopedBeam(railBuf,{x:rxA,y:a.deckY+rh,z:rzA},{x:rxB,y:b.deckY+rh,z:rzB},0.055,0.055);
      }
    }

    if(fenced&&ctx.pedestrianFence){
      for(const side of [-1,1]){
        const {x:ax,z:az}=railPoint(i,side),{x:bx,z:bz}=railPoint(i+1,side);
        pushQuadUV(ctx.pedestrianFence,ax,a.deckY+0.12,az,bx,b.deckY+0.12,bz,bx,b.deckY+fenceH,bz,ax,a.deckY+fenceH,az,a.arcM/0.12,0,b.arcM/0.12,(fenceH-0.12)/0.12);
      }
    }
    while (nextPostArc <= b.arcM) {
      const f = segLen > 0.01 ? Math.max(0, Math.min(1, (nextPostArc - a.arcM) / segLen)) : 0;
      const py = a.deckY + (b.deckY - a.deckY) * f;
      for (const side of [-1, 1]) {
        const ra=railPoint(i,side),rb=railPoint(i+1,side);
        const px=ra.x+(rb.x-ra.x)*f,pz=ra.z+(rb.z-ra.z)*f;
        pushBox(railBuf, px, py + fenceH*0.5, pz, dx, dz, 0.05, fenceH, 0.05);
      }
      nextPostArc += 2.4;
    }

    // Register the same four triangles as the visible split ribbon. This prevents
    // adjacent ramp endpoints from granting higher invisible support.
    const toVertex=(p:SpanPoint,x:number,z:number):DeckVertex=>[p.lat-(z-p.s)/ctx.metersPerLat,p.lon+(x-p.e)/ctx.metersPerLon,p.deckAsl];
    const al=toVertex(a,lA.x,lA.z),ac=toVertex(a,a.e,a.s),ar=toVertex(a,rA.x,rA.z);
    const bl=toVertex(b,lB.x,lB.z),bc=toVertex(b,b.e,b.s),br=toVertex(b,rB.x,rB.z);
    const triangles:DeckTriangle[]=[[al,ac,bc],[al,bc,bl],[ac,ar,br],[ac,br,bc]];
    const widthM=widths[i]+widths[i+1];
    // Physical walkable overpass deck + side railing barriers
    ctx.walkableBridges.push({
      lat1: a.lat, lon1: a.lon, lat2: b.lat, lon2: b.lon,
      halfWidthM: Math.max(widths[i],widths[i+1]), startElevM: a.deckAsl, midElevM: (a.deckAsl + b.deckAsl) * 0.5, endElevM: b.deckAsl, rampFraction: 0,
    });
    ctx.strips.push({
      lat1: a.lat, lon1: a.lon, lat2: b.lat, lon2: b.lon,
      halfWidthM: Math.max(widths[i],widths[i+1]),
      triangles,
      startElevM: a.deckAsl,
      endElevM: b.deckAsl,
      kind: 'overpass',
      roadName: name,
      roadWidthM: widthM,
      isElevated: true,
    });
    for (const side of [-1, 1]) {
      const {x:ax,z:az}=railPoint(i,side),{x:bx,z:bz}=railPoint(i+1,side);
      ctx.barriers.push({
        lat1:a.lat-(az-a.s)/ctx.metersPerLat,lon1:a.lon+(ax-a.e)/ctx.metersPerLon,
        lat2:b.lat-(bz-b.s)/ctx.metersPerLat,lon2:b.lon+(bx-b.e)/ctx.metersPerLon,
        baseElevM:a.deckAsl,topElevM:a.deckAsl+fenceH+0.03,
        endBaseElevM:b.deckAsl,endTopElevM:b.deckAsl+fenceH+0.03,
        thicknessM: 0.14,
        kind: 'bridge_railing',
      });
    }
  }

  // Do not insert guessed highway columns through a low canal deck.
  if(canal)return;
  // No unregistered raised landing pad. Piers remain decorative supports.
  for (const frac of totalLen > 45 ? [0.22, 0.78] : [0.25, 0.75]) {
    const p = sampleSpanPoint(pts, totalLen * frac);
    pushCylinderPillar(ctx.concrete, p.e, p.groundY - 0.8, p.s, 0.28, Math.max(1.2, p.deckY - 0.25 - (p.groundY - 0.8)), 10);
  }
}

