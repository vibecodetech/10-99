/**
 * File: src/planet/dividerTurfBandOwnership.ts — local curb inset ownership.
 * L3 pure topology; owns transient per-face band lists, never mesh or source.
 * Depends on finiteBoundsIndex.ts, medianPolygonBudget.ts, finitePolygonDifference.ts
 * (XZ type), polygonResidualBoundary.ts, dividerAreaPlan.ts and roadSurfaceTriangles.ts (types).
 * Consumer dividerAreaPlan.ts. Public planDividerTurfBands.
 * Local east/up/south metres; deterministic source order, no IO or persistent state.
 * Preserve the existing 21cm square-ended horizontal inset only on the local
 * welded surface sheet. Traverse actual positive-length coincident opposing
 * edges within each finite band; remote connectivity cannot cut another layer.
 * No new grade threshold, terrain inference, surveyed curb width or geodesic inset.
 * Charge spatial candidates, edge comparisons and traversal to caller budget;
 * missing owner or malformed perimeter fails explicitly. No fallback.
 * Tests tests/divider-turf-band-ownership.ts, divider-area-reconstruction.ts;
 * knowledge core-dependencies.md, recording-audit-register.md; candidate.
 */
import {FiniteBoundsIndex} from './finiteBoundsIndex.ts';
import {polygonBounds,type BoundedPolygon,type MedianPolygonBudget} from './medianPolygonBudget.ts';
import type {XZ} from './finitePolygonDifference.ts';
import {coincidentOpposingSurfaceSegment,edgeOnOrientedSurfaceSegment} from './polygonResidualBoundary.ts';
import type {DividerFace} from './dividerAreaPlan.ts';
import type {RoadSurfacePoint as P} from './roadSurfaceTriangles.ts';
type Edge=readonly[P,P];
type Band=BoundedPolygon&{origin:P;ux:number;uz:number;len:number};
const WIDTH=.21,EPS=1e-6;
/** Same original square-ended band, now retaining its finite station frame. */
function curbBand([a,b]:Edge):Band|null{
 const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
 if(!Number.isFinite(len)||![a.y,b.y].every(Number.isFinite))throw Error('Invalid turf curb edge');
 if(len<=EPS)return null;
 const ux=dx/len,uz=dz/len,w=WIDTH,nx=-uz*w,nz=ux*w;
 const ring=[{x:a.x-ux*w+nx,z:a.z-uz*w+nz},{x:b.x+ux*w+nx,z:b.z+uz*w+nz},
 {x:b.x+ux*w-nx,z:b.z+uz*w-nz},{x:a.x-ux*w-nx,z:a.z-uz*w-nz}];
 return {ring,bounds:polygonBounds(ring),origin:a,ux,uz,len};
}
/** Clip a shared seam to the band's finite rectangle. Mere corner contact
 * cannot transfer a positive-area curb inset to another surface. */
function meetsBand([a,b]:Edge,band:Band):boolean{
 const along=(p:XZ)=>(p.x-band.origin.x)*band.ux+(p.z-band.origin.z)*band.uz;
 const across=(p:XZ)=>(p.z-band.origin.z)*band.ux-(p.x-band.origin.x)*band.uz;
 let lo=0,hi=1;
 for(const [start,end,min,max] of [[along(a),along(b),-WIDTH,band.len+WIDTH],[across(a),across(b),-WIDTH,WIDTH]]){
  const d=end-start;
  if(d===0){if(start<min||start>max)return false;continue;}
  const u=(min-start)/d,v=(max-start)/d;
  lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));
  if(hi<=lo)return false;
 }
 return (hi-lo)*Math.hypot(b.x-a.x,b.z-a.z)>EPS;
}
/** Adjacency requires the same actual 3D boundary, not a common AABB,
 * projected overlap, source owner ID or globally connected component. */
function connected(a:DividerFace,b:DividerFace,band:Band,budget:MedianPolygonBudget):boolean{
 budget.charge(a.ring.length*b.ring.length);
 for(let i=0;i<a.ring.length;i++)for(let j=0;j<b.ring.length;j++){
  const seam=coincidentOpposingSurfaceSegment([a.ring[i],a.ring[(i+1)%a.ring.length]],[b.ring[j],b.ring[(j+1)%b.ring.length]]);
  if(seam&&meetsBand(seam,band))return true;
 }
 return false;
}
/** Seed each band at its actual oriented perimeter owner, then visit only
 * locally connected faces. Keep the existing horizontal inset polygon for
 * subtraction on each reached face; no change to concrete or its heights. */
export function planDividerTurfBands(group:readonly DividerFace[],edges:readonly Edge[],budget:MedianPolygonBudget):Map<DividerFace,BoundedPolygon[]>{
 const index=new FiniteBoundsIndex(group),result=new Map(group.map(f=>[f,[] as BoundedPolygon[]]));
 for(const edge of edges){
  const band=curbBand(edge);if(!band)continue;
  const b=band.bounds;
  const near=index.query({minX:b.minX-EPS,maxX:b.maxX+EPS,minZ:b.minZ-EPS,maxZ:b.maxZ+EPS});budget.charge(near.length);
  const seeds=near.filter(f=>{
   budget.charge(f.ring.length);
   return f.ring.some((p,i)=>edgeOnOrientedSurfaceSegment(edge,p,f.ring[(i+1)%f.ring.length]));
  });
  if(!seeds.length)throw Error('Unowned divider turf perimeter edge');
  const reached=new Set(seeds),queue=[...seeds],eligible=new Set(near);
  for(let i=0;i<queue.length;i++){
   const f=queue[i];
   // Query the actual local face neighborhood, not every face intersecting
   // a long band's AABB. This bounds ordinary finely subdivided corridors.
   const adjacent=index.query({minX:f.minX-EPS,maxX:f.maxX+EPS,minZ:f.minZ-EPS,maxZ:f.maxZ+EPS});
   budget.charge(adjacent.length);
   for(const q of adjacent){
    if(reached.has(q)||!eligible.has(q))continue;
    if(connected(f,q,band,budget)){reached.add(q);queue.push(q);}
   }
  }
  // Preserve edge source order for deterministic residual subtraction.
  for(const f of reached){budget.retain(band.ring.length);result.get(f)!.push({ring:band.ring,bounds:band.bounds});}
 }
 return result;
}
