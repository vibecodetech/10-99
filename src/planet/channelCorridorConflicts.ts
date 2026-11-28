/**
 * Purpose: resolve open-channel versus solid median conflicts and covered drains.
 * Responsibility: pure geometric classification; no mesh allocation or network access.
 * Dependencies: resolved corridor types. Called once after divided-road pairing.
 * Invariants: canal/river water is never replaced by a solid overlapping median;
 * drain covers are generated only alongside an overlapping walkable road corridor.
 * Limitations: local chunk geometry; cover grades and unmeasured channel widths are estimates.
 */
import {pointToSegmentDist2D,segmentIntersect2D,type MedianStripSpec,type ResolvedRoadCorridor,type ResolvedWaterwaySegment} from './chunkCorridorTypes.ts';

export function resolveChannelConflicts(medians: MedianStripSpec[], roads: ResolvedRoadCorridor[], water: ResolvedWaterwaySegment[]): MedianStripSpec[] {
  // Determine whether a median strip overlaps open water, including its concrete banks.
  // Test both segment endpoints as well as the exact crossing; long parallels are not missed.
  const dry = medians.filter(m=>!water.some(w=>{
    if(w.kind==='drain') return false;
    const radius=m.widthM/2+w.halfW+0.5;
    if(Math.max(m.ax,m.bx)+radius<Math.min(w.a.e,w.b.e)||Math.min(m.ax,m.bx)-radius>Math.max(w.a.e,w.b.e)||
       Math.max(m.az,m.bz)+radius<Math.min(w.a.s,w.b.s)||Math.min(m.az,m.bz)-radius>Math.max(w.a.s,w.b.s)) return false;
    return Boolean(segmentIntersect2D(m.ax,m.az,m.bx,m.bz,w.a.e,w.a.s,w.b.e,w.b.s)) ||
      Math.min(pointToSegmentDist2D(m.ax,m.az,w.a.e,w.a.s,w.b.e,w.b.s).dist,
        pointToSegmentDist2D(m.bx,m.bz,w.a.e,w.a.s,w.b.e,w.b.s).dist,
        pointToSegmentDist2D(w.a.e,w.a.s,m.ax,m.az,m.bx,m.bz).dist,
        pointToSegmentDist2D(w.b.e,w.b.s,m.ax,m.az,m.bx,m.bz).dist)<radius;
  }));
  for(const w of water){
    if(w.kind!=='drain') continue;
    const x=(w.a.e+w.b.e)/2,z=(w.a.s+w.b.s)/2;
    let best=Infinity;
    for(const road of roads){
      if(road.roundabout) continue;
      for(let i=0;i<road.pts.length-1;i++){
        const a=road.pts[i],b=road.pts[i+1];
        const len=Math.hypot(b.e-a.e,b.s-a.s);
        if(len<0.2) continue;
        const sidewalkWidth=road.isMajor?1.55:1.15;
        const max=road.halfW+sidewalkWidth+w.halfW+0.1;
        if(x<Math.min(a.e,b.e)-max||x>Math.max(a.e,b.e)+max||z<Math.min(a.s,b.s)-max||z>Math.max(a.s,b.s)+max) continue;
        const q=pointToSegmentDist2D(x,z,a.e,a.s,b.e,b.s);
        if(q.dist>max||q.dist>=best) continue;
        const side=(x-a.e)*(-(b.s-a.s)/len)+(z-a.s)*(b.e-a.e)/len;
        const edge=side<0?road.leftEdgeMode[i]:road.rightEdgeMode[i];
        const onRoad=q.dist<=road.halfW+w.halfW;
        if(!road.isFootway&&!onRoad&&edge!=='sidewalk') continue;
        // A cover must not protrude above the neighbouring pavement.
        // Grade against its endpoints, retaining the road's longitudinal slope.
        const level=(e:number,s:number)=>{
          const t=pointToSegmentDist2D(e,s,a.e,a.s,b.e,b.s).t;
          const offset=road.layerY+(!onRoad&&!road.isFootway?0.16:0)-0.015;
          return {y:a.y+(b.y-a.y)*t+offset,asl:a.rawElev+(b.rawElev-a.rawElev)*t+offset};
        };
        const start=level(w.a.e,w.a.s),end=level(w.b.e,w.b.s);
        best=q.dist;
        w.drainCover={startY:start.y,endY:end.y,startAsl:start.asl,endAsl:end.asl};
      }
    }
  }
  return dry;
}
