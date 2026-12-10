/**
 * File: src/planet/roadSidewalkSpans.ts — road sidewalk intervals and support.
 * Purpose: emit ordinary sidewalks and continuous lowered North Front landing and Albert commercial
 * crossing aprons using the same road edges and top triangles.
 * Responsibilities: finite cut intervals, residual polygon tops, curb-height transitions and registration.
 * finiteSidewalkPolygonMesh.ts restores exact ordinary vehicle-cut residuals
 * and applies ground occupancy without vehicle cuts. Ground eligibility is
 * shared with finiteSidewalkVehicleCut.ts; other interval owners and protected
 * landing policies retain precedence. Ground eligibility is evaluated only for
 * non-landing spans supplied a ground exclusion index; absent index/landing
 * construction does not consume ground-only corridor metadata.
 * Non-responsibilities: identify new roads, survey driveways, edit source coordinates.
 * Layer: L3 geometry construction; caller owns buffers and collider arrays.
 * Depends on: chunkRoadMarkings.ts, chunkCorridorTypes.ts, roadSurfaceTriangles.ts,
 * meshQuadBuffer.ts (type), worldCollisionSystem.ts, curbEdgePaint.ts. Consumer: chunkRoadBuilder.ts.
 * Units: local metres, normalized arc parameter, WGS84 degrees, metres ASL.
 * Contract: ordinary segments retain existing exclusions; a recognized short bridge
 * landing or identified commercial way replaces missing trimmed spans with flush pavement and short curb ramps.
 * Albert fully lowered cuts use asphalt plus optional provisional painted bands, not raised sidewalk; bridge landings unchanged.
 * Depends also on roadCrossingPaint.ts and roadCrossingIntervals.ts; tests/hotel-crossings.ts,
 * tests/reality-first.ts. v0.1.27 sidewalkOpenSpans preserves every positive crossing cut.
 * v0.1.66 optional per-side trim preserves independently uncut through-side sidewalks.
 * Tests junction-gap-surfaces.ts. Limits: provisional 0.6 m ramp transitions; not surveyed accessibility or
 * driveway elevation; actual approach acceptance requires real-data regression.
 * Tests: tests/north-front-landing.ts, tests/north-front-real-crossing.ts, tests/albert-frontage-repair.ts.
 * v0.1.86 sidePaint selects a finish independently on each physical side;
 * no paint on lowered crossings or extra support. Tests curb-finish-policy.ts.
 * Knowledge: recording-audit-register.md, CHANGELOG.md. Status: CI pending.
 */
import {emitCrossingPaint} from './roadCrossingPaint.ts';
import {pedestrianOpenSpans} from './roadCrossingIntervals.ts';
import {emitCurbEdgePaint} from './curbEdgePaint.ts';
import {planFiniteSidewalkMesh,emitFiniteSidewalkMesh} from './finiteSidewalkPolygonMesh.ts';
import {isFiniteGroundSidewalkEligible} from './finiteSidewalkVehicleCut.ts';
import type {PavementExclusionIndex} from './civilPavementClip.ts';
import {emitContinuousSidewalkRibbon,lerpPt} from './chunkRoadMarkings.ts';
import type {ResolvedRoadCorridor} from './chunkCorridorTypes.ts';
import type {PosNormUvBuf} from './meshQuadBuffer.ts';
import type {SurfaceStripCollider} from './worldCollisionSystem.ts';
import type {RoadSurfacePoint,createRoadSurfaceProjector} from './roadSurfaceTriangles.ts';

type Outer=RoadSurfacePoint&{lat:number;lon:number;asl:number};
type Side=[RoadSurfacePoint,RoadSurfacePoint,Outer,Outer];
type Interval=readonly[number,number];
type Span={u0:number;u1:number;step0:number;step1:number};
type Inputs={rc:ResolvedRoadCorridor;i:number;segLen:number;trimStart:number;trimEnd:number;
  step:number;width:number;v0:number;v1:number;left:Side;right:Side;landing:boolean;
  sideTrimStart?:readonly [number,number];sideTrimEnd?:readonly [number,number];
  groundExclusions?:PavementExclusionIndex;
  curb:PosNormUvBuf;edgePaint?:PosNormUvBuf;sidePaint?:(left:boolean)=>PosNormUvBuf|undefined;crossingAsphalt?:PosNormUvBuf;crossingPaint?:PosNormUvBuf;strips:SurfaceStripCollider[];supportTriangles:ReturnType<typeof createRoadSurfaceProjector>};

/** Cover the whole normalized landing, using zero curb height inside actual cut
 * intervals and short transitions outside. No fabricated invisible support. */
export function landingSidewalkSpans(cuts:readonly Interval[],segLen:number,step:number):Span[]{
  if(segLen<=0)return [];
  const bounded=cuts.map(([a,b])=>[Math.max(0,a),Math.min(1,b)] as const).filter(([a,b])=>b>a);
  const ramp=Math.min(1,.6/segLen);
  const nodes=new Set([0,1]);
  for(const [a,b] of bounded){nodes.add(a);nodes.add(b);nodes.add(Math.max(0,a-ramp));nodes.add(Math.min(1,b+ramp));}
  const ordered=[...nodes].sort((a,b)=>a-b);
  const height=(u:number)=>step*Math.min(1,...bounded.map(([a,b])=>Math.max(0,a-u,u-b)/ramp));
  // Preserve all finite intervals; merged height is the lowest required ramp.
  return ordered.slice(1).map((u1,i)=>({u0:ordered[i],u1,step0:height(ordered[i]),step1:height(u1)})).filter(s=>s.u1>s.u0);
}

export function emitRoadSidewalkSpans(c:Inputs):void{
  const {rc,i,segLen,trimStart,trimEnd,step,width,v0,v1,landing}=c;
  for(const isLeft of [true,false]){
    // The two sides may have different real junction conflicts. Landing
    // profiles continue to use the original common trim/ramp contract.
    const side=isLeft?0:1;
    const start=(landing?trimStart:c.sideTrimStart?.[side]??trimStart)/segLen;
    const end=1-(landing?trimEnd:c.sideTrimEnd?.[side]??trimEnd)/segLen;
    if(!landing&&end-start<=.08/segLen)continue;
    if((isLeft?rc.leftEdgeMode[i]:rc.rightEdgeMode[i])!=='sidewalk')continue;
    const cuts=isLeft?rc.leftSidewalkBreaks[i]:rc.rightSidewalkBreaks[i];
    const [inA,inB,outA,outB]=isLeft?c.left:c.right;
    // A selected neutral/unknown side must not fall back to another side's paint.
    const paint=c.sidePaint?c.sidePaint(isLeft):c.edgePaint;
    // Exact finite vehicle overlaps can restore the unaffected portion of an
    // oblique cut. Use the original full-span diagonal, and retain every
    // other cut (building, median, mapped path, apron, pruning) as a veto.
    const exact=(isLeft?rc.leftSidewalkPolygons:rc.rightSidewalkPolygons)?.[i]??[];
    const raisedA={...inA,y:inA.y+step},raisedB={...inB,y:inB.y+step};
    const q=isLeft?[outA,raisedA,raisedB,outB] as const:[raisedA,outA,outB,raisedB] as const;
    // Only the non-landing polygon path can use ground occupancy. Do not
    // read ground-only metadata on a protected landing or without an index.
    const ground=!landing&&c.groundExclusions&&isFiniteGroundSidewalkEligible(rc,i)?c.groundExclusions:undefined;
    const polygon=!landing?planFiniteSidewalkMesh(q,step,start,end,cuts,exact,v0,v1,ground):null;
    if(polygon){
      emitFiniteSidewalkMesh(polygon,c.curb,step,isLeft,paint);
      // The exact rendered triangles, never the analytic strip, own support.
      if(polygon.triangles.length)c.strips.push({lat1:outA.lat,lon1:outA.lon,lat2:outB.lat,lon2:outB.lon,halfWidthM:width*.55,
        startElevM:outA.asl,endElevM:outB.asl,kind:'sidewalk',roadName:(rc.road.name||'Urban Street')+' Sidewalk',roadWidthM:width,
        triangles:polygon.triangles.map(([a,b,d])=>c.supportTriangles(a,b,d,d)[0])});
      continue;
    }
    const spans=landing?landingSidewalkSpans([...cuts,[0,start],[end,1]],segLen,step):
      sidewalkOpenSpans(start,end,cuts).map(([u0,u1])=>({u0,u1,step0:step,step1:step}));
    for(const {u0,u1,step0,step1} of spans){
      if(!landing&&(u1-u0)*segLen<.05)continue;
      const oa=lerpPt(outA,outB,u0),ob=lerpPt(outA,outB,u1);
      oa.y+=step0-step;ob.y+=step1-step;
      const ia=lerpPt(inA,inB,u0),ib=lerpPt(inA,inB,u1);
      // Only the explicitly selected commercial crossing uses asphalt in a
      // fully lowered span. Bridge landing continuity retains its prior material.
      const asphalt=Boolean(c.crossingAsphalt&&step0<.001&&step1<.001);
      const top=emitContinuousSidewalkRibbon(asphalt?c.crossingAsphalt!:c.curb,ia,ib,oa,ob,step0,v0+(v1-v0)*u0,v0+(v1-v0)*u1,isLeft,step1);
      // Mark actual detected vehicle cuts only, not numerical trim intervals.
      if(asphalt&&c.crossingPaint&&cuts.some(([a,b])=>(u0+u1)/2>=a&&(u0+u1)/2<=b))emitCrossingPaint(c.crossingPaint,ia,ib,ob,oa,isLeft);
      // Paint only this road-facing curb, never mapped standalone pedestrian paths.
      if(paint)emitCurbEdgePaint(paint,ia,ib,oa,ob,step0,step1,isLeft);
      const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
      c.strips.push({lat1:lerp(outA.lat,outB.lat,u0),lon1:lerp(outA.lon,outB.lon,u0),
        lat2:lerp(outA.lat,outB.lat,u1),lon2:lerp(outA.lon,outB.lon,u1),halfWidthM:width*.55,
        startElevM:lerp(outA.asl,outB.asl,u0)+step0-step,endElevM:lerp(outA.asl,outB.asl,u1)+step1-step,
        kind:asphalt?'road':'sidewalk',roadName:(rc.road.name||'Urban Street')+' Sidewalk',roadWidthM:width,
        triangles:c.supportTriangles(...top)});
    }
  }
}


/** Clip ordinary sidewalk spans to the untrimmed road section. Preserve
 * every positive vehicle cut; a normalized epsilon previously erased real
 * crossing widths on longer segments. The emitter retains its metre-based
 * minimum visible span rather than inventing sidewalk over a vehicle cut. */
export function sidewalkOpenSpans(start:number,end:number,cuts:readonly Interval[]):[number,number][]{
 if(!Number.isFinite(start)||!Number.isFinite(end))throw Error('Invalid sidewalk bounds');
 const a=Math.max(0,start),b=Math.min(1,end);
 if(b<=a)return [];
 return pedestrianOpenSpans([...cuts,[0,a],[b,1]]);
}
