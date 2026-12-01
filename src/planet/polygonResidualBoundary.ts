/**
 * File: src/planet/polygonResidualBoundary.ts — exposed boundary of disjoint faces.
 * L3 pure finite edge topology; owns temporary indexed edges and interval events.
 * Depends on finiteBoundsIndex.ts and roadSurfaceTriangles.ts (point type).
 * Consumers dividerAreaPlan.ts, medianPolygonMesh.ts; public residualBoundaryEdges,
 * edgeOnSegment. Local metres, deterministic source order; no IO, source mutation,
 * surveyed shape inference, gap filling or mesh generation.
 * v0.1.116 replaces quantized infinite-line keys with finite spatial overlap:
 * rounding-bin boundaries must not create transverse curb or turf inset seams.
 * Preserve opposite-direction cancellation and same-direction net ownership.
 * Only numerical collinear tolerance (1 micrometre), not real physical gaps.
 * Assumes consistently oriented faces with continuous grade within each group.
 * Explicit 8M candidate budget; malformed input fails through finite index.
 * Tests complex-divider-polygons.ts, divider-area-reconstruction.ts;
 * knowledge core-dependencies.md, recording-audit-register.md; candidate.
 */
import type {RoadSurfacePoint as P} from './roadSurfaceTriangles.ts';
import {FiniteBoundsIndex,type FiniteBounds} from './finiteBoundsIndex.ts';
type Edge=readonly[P,P];
type Entry=FiniteBounds&{a:P;b:P;len:number;ux:number;uz:number;ordinal:number};
type Event={t:number;ordinal:number;positive:boolean;start:boolean};
const EPS=1e-6;
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;

/** Collect finite nondegenerate oriented edges without coordinate quantization. */
function entriesFor(faces:readonly (readonly P[])[]):Entry[]{
 const entries:Entry[]=[];
 for(const face of faces)for(let i=0;i<face.length;i++){
  const a=face[i],b=face[(i+1)%face.length];
  const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
  if(!Number.isFinite(len)||![a.y,b.y].every(Number.isFinite))throw Error('Invalid divider perimeter edge');
  if(len<EPS)continue;
  entries.push({a,b,len,ux:dx/len,uz:dz/len,ordinal:entries.length,
   minX:Math.min(a.x,b.x),maxX:Math.max(a.x,b.x),minZ:Math.min(a.z,b.z),maxZ:Math.max(a.z,b.z)});
 }
 return entries;
}

/** Only actual finite collinear overlap is a seam. Work in the current edge's
 * relative chart, eliminating the rounding discontinuity of global line keys. */
function overlap(a:Entry,b:Entry):{lo:number;hi:number;positive:boolean}|null{
 if(Math.abs(a.ux*b.uz-a.uz*b.ux)>1e-7)return null;
 const distance=(p:P)=>Math.abs((p.x-a.a.x)*a.uz-(p.z-a.a.z)*a.ux);
 if(distance(b.a)>EPS||distance(b.b)>EPS)return null;
 const station=(p:P)=>(p.x-a.a.x)*a.ux+(p.z-a.a.z)*a.uz;
 const s=station(b.a),t=station(b.b),lo=Math.max(0,Math.min(s,t)),hi=Math.min(a.len,Math.max(s,t));
 return hi-lo>EPS?{lo,hi,positive:a.ux*b.ux+a.uz*b.uz>0}:null;
}

/** For each finite edge, sweep overlapping intervals. A balanced opposing
 * incidence is internal; an unbalanced incidence emits once in the surviving
 * direction, using the earliest same-direction source for deterministic ownership. */
export function residualBoundaryEdges(faces:readonly (readonly P[])[]):Edge[]{
 const entries=entriesFor(faces),index=new FiniteBoundsIndex(entries),result:Edge[]=[];
 let work=0;
 for(const a of entries){
  const near=index.query({minX:a.minX-EPS,maxX:a.maxX+EPS,minZ:a.minZ-EPS,maxZ:a.maxZ+EPS});
  work+=near.length;
  if(work>8_000_000)throw Error('Divider perimeter overlap budget exceeded');
  const events:Event[]=[];
  for(const b of near){
   const o=overlap(a,b);if(!o)continue;
   events.push({t:o.lo,ordinal:b.ordinal,positive:o.positive,start:true},
    {t:o.hi,ordinal:b.ordinal,positive:o.positive,start:false});
  }
  events.sort((a,b)=>a.t-b.t);
  const plus=new Set<number>(),minus=new Set<number>();
  const at=(s:number):P=>{const t=Math.max(0,Math.min(1,s/a.len));return{x:mix(a.a.x,a.b.x,t),y:mix(a.a.y,a.b.y,t),z:mix(a.a.z,a.b.z,t)};};
  for(let i=0;i<events.length;){
   const lo=events[i].t;
   // Preserve T-junction subdivisions while treating sub-micrometre station
   // noise as a coincident event, not a new physical interval.
   do{const v=events[i++],set=v.positive?plus:minus;if(v.start)set.add(v.ordinal);else set.delete(v.ordinal);}
   while(i<events.length&&events[i].t-lo<=EPS);
   if(i===events.length)break;
   const hi=events[i].t;
   if(hi-lo<=EPS||plus.size<=minus.size||!plus.has(a.ordinal))continue;
   // Same-direction duplicates retain only one actual face's edge.
   if([...plus].some(ordinal=>ordinal<a.ordinal))continue;
   result.push([at(lo),at(hi)]);
  }
 }
 return result;
}

/** Numerical contact with an already shared median cross-section. */
export function edgeOnSegment(edge:Edge,a:P,b:P):boolean{
 const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
 if(len<EPS)return false;
 return edge.every(p=>{
  const x=p.x-a.x,z=p.z-a.z,t=(x*dx+z*dz)/(len*len);
  return Math.abs(dx*z-dz*x)/len<=EPS&&t>=-EPS&&t<=1+EPS;
 });
}
