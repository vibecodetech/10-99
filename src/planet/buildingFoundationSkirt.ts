/**
 * File: src/planet/buildingFoundationSkirt.ts — dry exterior foundation closure.
 * L3 construction; caller owns wall buffer and finite barrier list. No terrain
 * modification, slab raising, water fill or excavation. Depends on
 * buildingInteriorShell.ts types, chunkBuildingSurfaces.ts, chunkGeometryUtils.ts
 * types, worldCollisionSystem.ts types and constants.ts.
 * Consumer chunkBuildingBuilder.ts; tests/building-foundation-skirt.ts.
 * Public emitDryFoundationSkirt. Local east/up/south metres, WGS84 ASL.
 * Deterministic bounded sampling. Only close dry gaps under an existing
 * physical shell, leave its complete entrance aperture unchanged. Wet, buried,
 * nonfinite or >1.2 m inferred foundations stay explicitly unresolved.
 * buildingAperture.ts supplies the same opening interval as the door and walls.
 * Mesh and barrier endpoints match; sampled terrain is not a survey, no
 * bearing capacity or true structural engineering claim. Issue #1;
 * knowledge world-reconstruction.md; CHANGELOG.md v0.1.23-alpha.
 * Status experimental; live terrain and owner acceptance pending.
 */
import {doorInterval} from './buildingAperture.ts';
import type {InteriorPoint,InteriorShell} from './buildingInteriorShell.ts';
import type {PosNormUvColBuf} from './chunkGeometryUtils.ts';
import type {BarrierSegmentCollider} from './worldCollisionSystem.ts';
import {pushColoredTri} from './chunkBuildingSurfaces.ts';
import {WGS84_MEAN_RADIUS} from '../constants.ts';

const color=[.49,.47,.44] as const;
export function emitDryFoundationSkirt(buf:PosNormUvColBuf,barriers:BarrierSegmentCollider[],
 ring:readonly InteriorPoint[],s:InteriorShell,sample:(lat:number,lon:number)=>number){
 let emitted=0,unresolved=0;
 const top=s.floorY-.15;
 const geo=(p:InteriorPoint)=>({lat:s.lat-p.s/s.my,lon:s.lon+p.e/s.mx,curve:(p.e*p.e+p.s*p.s)/(2*WGS84_MEAN_RADIUS)});
 const bottom=(p:InteriorPoint)=>{
  const g=geo(p),asl=sample(g.lat,g.lon);
  if(!Number.isFinite(asl)||asl<0)return null;
  const ground=asl-g.curve;
  // Avoid a speculative tall foundation or a buried skirt. Do not alter DEM.
  return top-ground>.025&&top-ground<=1.2?ground-.05:null;
 };
 const tri=(a:InteriorPoint,ay:number,b:InteriorPoint,by:number,c:InteriorPoint,cy:number)=>{
  pushColoredTri(buf,a.e,ay,a.s,a.e*.4,ay*.4,...color,b.e,by,b.s,b.e*.4,by*.4,...color,c.e,cy,c.s,c.e*.4,cy*.4,...color);
 };
 for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length],len=Math.hypot(b.e-a.e,b.s-a.s);
  if(len<.25)continue;
  // Preserve exact door opening, including jamb margins. No new threshold
  // collision is allowed to invalidate the existing entrance route.
  const d=i===s.entryEdge?doorInterval(len,s.doorWidth,s.doorCenterM):null;
  if(i===s.entryEdge&&!d)throw Error('Invalid foundation door aperture');
  const spans=d?[[0,Math.max(0,d.start-.12)],[Math.min(len,d.end+.12),len]]:[[0,len]];
  const at=(d:number)=>({e:a.e+(b.e-a.e)*d/len,s:a.s+(b.s-a.s)*d/len});
  for(const [start,end] of spans){
   if(end-start<.05)continue;
   const count=Math.max(1,Math.min(24,Math.ceil((end-start)/3)));
   for(let n=0;n<count;n++){
    const p=at(start+(end-start)*n/count),q=at(start+(end-start)*(n+1)/count),mid=at(start+(end-start)*(n+.5)/count);
    const py=bottom(p),qy=bottom(q),my=bottom(mid);
    if(py===null||qy===null||my===null){unresolved++;continue;}
    // The lowest midpoint can expose a gap under a linear skirt. Bound
    // curvature mismatch instead of claiming an exact sampled foundation.
    if(my<(py+qy)/2-.10){unresolved++;continue;}
    tri(p,py,q,qy,q,top);tri(p,py,q,top,p,top);
    const gp=geo(p),gq=geo(q);
    barriers.push({lat1:gp.lat,lon1:gp.lon,lat2:gq.lat,lon2:gq.lon,
     baseElevM:py+gp.curve,endBaseElevM:qy+gq.curve,topElevM:top+gp.curve,endTopElevM:top+gq.curve,
     thicknessM:0,kind:'building_wall'});
    emitted++;
   }
  }
 }
 return {emitted,unresolved};
}
