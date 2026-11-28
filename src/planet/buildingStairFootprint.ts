/**
 * File: src/planet/buildingStairFootprint.ts — conservative simple-polygon stair fit.
 * L3 pure architectural planning; owns local candidates, not mesh or persistence.
 * Depends on three ShapeUtils/Vector2 and buildingInteriorShell.ts type.
 * Consumer buildingStairPlan.ts; tests/building-concave-stairs.ts.
 * Public stairFootprint; local east/south metres. Deterministic, no IO.
 * Reject nonfinite, self-crossing, duplicate and degenerate outlines. A complete
 * reserved rectangle must be inside the polygon, separated from every edge
 * by the requested wall margin, including reentrant corners. No footprint edits.
 * Non-responsibilities: survey, room programs, stair headroom, collision emission.
 * Limits: 32 vertices, bounded centroid candidates; not a universal solver.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.29-alpha; CI pending.
 */
import {ShapeUtils,Vector2} from 'three';
import type {InteriorPoint as P} from './buildingInteriorShell.ts';
const cross=(a:P,b:P,c:P)=>(b.e-a.e)*(c.s-a.s)-(b.s-a.s)*(c.e-a.e);
const distance=(a:P,b:P,p:P)=>{
 const dx=b.e-a.e,dz=b.s-a.s,l=dx*dx+dz*dz;
 const t=l?Math.max(0,Math.min(1,((p.e-a.e)*dx+(p.s-a.s)*dz)/l)):0;
 return Math.hypot(p.e-a.e-t*dx,p.s-a.s-t*dz);
};
function intersects(a:P,b:P,c:P,d:P):boolean{
 if(Math.max(a.e,b.e)<Math.min(c.e,d.e)||Math.max(c.e,d.e)<Math.min(a.e,b.e)||
    Math.max(a.s,b.s)<Math.min(c.s,d.s)||Math.max(c.s,d.s)<Math.min(a.s,b.s))return false;
 return cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0;
}
function inside(p:P,r:readonly P[]):boolean{
 let hit=false;
 for(let i=0,j=r.length-1;i<r.length;j=i++){
  const a=r[i],b=r[j];
  if((a.s>p.s)!==(b.s>p.s)&&p.e<(b.e-a.e)*(p.s-a.s)/(b.s-a.s)+a.e)hit=!hit;
 }
 return hit;
}
/** The rectangle corners alone are insufficient for an L/U-shaped building:
 * a reentrant wall could pass through the middle. Test every boundary pair. */
export function stairFootprint(ring:readonly P[]){
 if(ring.length<4||ring.length>32||ring.some(p=>!Number.isFinite(p.e)||!Number.isFinite(p.s)))return null;
 const n=ring.length;
 for(let i=0;i<n;i++){
  const a=ring[i],b=ring[(i+1)%n];
  if(Math.hypot(b.e-a.e,b.s-a.s)<.001)return null;
  for(let j=i+1;j<n;j++){
   if(j===i+1||i===0&&j===n-1)continue;
   if(intersects(a,b,ring[j],ring[(j+1)%n]))return null;
  }
 }
 const tris=ShapeUtils.triangulateShape(ring.map(p=>new Vector2(p.e,p.s)),[]);
 if(!tris.length)return null;
 const area=Math.abs(ring.reduce((sum,p,i)=>sum+p.e*ring[(i+1)%n].s-ring[(i+1)%n].e*p.s,0))/2;
 const total=tris.reduce((sum,[a,b,c])=>sum+Math.abs(cross(ring[a],ring[b],ring[c]))/2,0);
 if(area<1||Math.abs(area-total)>Math.max(.001,area*1e-7))return null;
 const center={e:ring.reduce((s,p)=>s+p.e,0)/n,s:ring.reduce((s,p)=>s+p.s,0)/n};
 const anchors=[center,...tris.map(t=>({e:t.reduce((s,i)=>s+ring[i].e,0)/3,s:t.reduce((s,i)=>s+ring[i].s,0)/3}))];
 return {anchors, fits:(corners:readonly P[],margin:number)=>{
  if(corners.length!==4||!corners.every(p=>inside(p,ring)))return false;
  // Callers supply rectangle corners in perimeter order, never diagonal order.
  for(let i=0;i<4;i++)for(let j=0;j<n;j++){
   const a=corners[i],b=corners[(i+1)%4],c=ring[j],d=ring[(j+1)%n];
   if(intersects(a,b,c,d)||Math.min(distance(a,b,c),distance(a,b,d),distance(c,d,a),distance(c,d,b))<margin)return false;
  }
  return true;
 }};
}
