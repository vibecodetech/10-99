/**
 * File: src/planet/roadSidewalkSpans.ts — road sidewalk intervals and support.
 * Purpose: emit ordinary sidewalks and continuous lowered North Front landing and Albert commercial
 * crossing aprons using the same road edges and top triangles.
 * Responsibilities: finite cut intervals, curb-height transitions and registration.
 * Non-responsibilities: identify new roads, survey driveways, edit source coordinates.
 * Layer: L3 geometry construction; caller owns buffers and collider arrays.
 * Depends on: chunkRoadMarkings.ts, chunkCorridorTypes.ts, roadSurfaceTriangles.ts,
 * chunkGeometryUtils.ts, worldCollisionSystem.ts, curbEdgePaint.ts. Consumer: chunkRoadBuilder.ts.
 * Units: local metres, normalized arc parameter, WGS84 degrees, metres ASL.
 * Contract: ordinary segments retain existing exclusions; a recognized short bridge
 * landing or identified commercial way replaces missing trimmed spans with flush pavement and short curb ramps.
 * Albert fully lowered cuts use asphalt plus optional provisional painted bands, not raised sidewalk; bridge landings unchanged.
 * Depends also on roadCrossingPaint.ts; tests/hotel-crossings.ts; CHANGELOG.md (0.1.13-alpha).
 * Limits: provisional 0.6 m ramp transitions; not surveyed accessibility or
 * driveway elevation; actual approach acceptance requires real-data regression.
 * Tests: tests/north-front-landing.ts, tests/north-front-real-crossing.ts, tests/albert-frontage-repair.ts.
 * Knowledge: recording-audit-register.md, CHANGELOG.md. Status: CI pending.
 */
import {emitCrossingPaint} from './roadCrossingPaint.ts';
import {emitCurbEdgePaint} from './curbEdgePaint.ts';
import {emitContinuousSidewalkRibbon,lerpPt} from './chunkRoadMarkings.ts';
import type {ResolvedRoadCorridor} from './chunkCorridorTypes.ts';
import type {PosNormUvBuf} from './chunkGeometryUtils.ts';
import type {SurfaceStripCollider} from './worldCollisionSystem.ts';
import type {RoadSurfacePoint,createRoadSurfaceProjector} from './roadSurfaceTriangles.ts';

type Outer=RoadSurfacePoint&{lat:number;lon:number;asl:number};
type Side=[RoadSurfacePoint,RoadSurfacePoint,Outer,Outer];
type Interval=readonly[number,number];
type Span={u0:number;u1:number;step0:number;step1:number};
type Inputs={rc:ResolvedRoadCorridor;i:number;segLen:number;trimStart:number;trimEnd:number;
  step:number;width:number;v0:number;v1:number;left:Side;right:Side;landing:boolean;
  curb:PosNormUvBuf;edgePaint?:PosNormUvBuf;crossingAsphalt?:PosNormUvBuf;crossingPaint?:PosNormUvBuf;strips:SurfaceStripCollider[];supportTriangles:ReturnType<typeof createRoadSurfaceProjector>};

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
  const start=trimStart/segLen,end=1-trimEnd/segLen;
  // Keep ordinary sidewalk exclusions unchanged outside explicitly identified continuous aprons.
  if(!landing&&end-start<=.08/segLen)return;
  for(const isLeft of [true,false]){
    if((isLeft?rc.leftEdgeMode[i]:rc.rightEdgeMode[i])!=='sidewalk')continue;
    const cuts=isLeft?rc.leftSidewalkBreaks[i]:rc.rightSidewalkBreaks[i];
    const [inA,inB,outA,outB]=isLeft?c.left:c.right;
    const spans=landing?landingSidewalkSpans([...cuts,[0,start],[end,1]],segLen,step):
      subtractSubIntervals(start,end,cuts).map(([u0,u1])=>({u0,u1,step0:step,step1:step}));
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
      if(c.edgePaint)emitCurbEdgePaint(c.edgePaint,ia,ib,oa,ob,step0,step1,isLeft);
      const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
      c.strips.push({lat1:lerp(outA.lat,outB.lat,u0),lon1:lerp(outA.lon,outB.lon,u0),
        lat2:lerp(outA.lat,outB.lat,u1),lon2:lerp(outA.lon,outB.lon,u1),halfWidthM:width*.55,
        startElevM:lerp(outA.asl,outB.asl,u0)+step0-step,endElevM:lerp(outA.asl,outB.asl,u1)+step1-step,
        kind:asphalt?'road':'sidewalk',roadName:(rc.road.name||'Urban Street')+' Sidewalk',roadWidthM:width,
        triangles:c.supportTriangles(...top)});
    }
  }
}


function subtractSubIntervals(
  start: number,
  end: number,
  breaks: ReadonlyArray<[number, number]>
): Array<[number, number]> {
  if (breaks.length === 0) return [[start, end]];
  const sorted = [...breaks]
    .map(([a, b]): [number, number] => [Math.max(start, a), Math.min(end, b)])
    .filter(([a, b]) => b > a + 0.005)
    .sort((a, b) => a[0] - b[0]);
  if (sorted.length === 0) return [[start, end]];

  const merged: Array<[number, number]> = [];
  for (const [a, b] of sorted) {
    if (merged.length === 0 || a > merged[merged.length - 1][1]) {
      merged.push([a, b]);
    } else {
      merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], b);
    }
  }

  const open: Array<[number, number]> = [];
  let cursor = start;
  for (const [a, b] of merged) {
    if (a > cursor + 0.01) open.push([cursor, a]);
    cursor = Math.max(cursor, b);
  }
  if (end > cursor + 0.01) open.push([cursor, end]);
  return open;
}
