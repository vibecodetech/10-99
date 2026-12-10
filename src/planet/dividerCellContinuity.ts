/**
 * File: src/planet/dividerCellContinuity.ts — physical divider candidate connectivity.
 * L3 pure topology; owns transient convex cells, index and union-find only.
 * Depends on dividerRoadEdges.ts, chunkCorridorTypes.ts (types),
 * finiteBoundsIndex.ts, medianPolygonBudget.ts and dividerFaceContact.ts. Consumer dividerEdgeCells.ts.
 * Public DividerEdgeCell, retainAnchoredDividerCells. Station/lateral metres,
 * local elevation metres. v0.1.111 converts each cell to world-space before
 * spatial indexing/contact and uses its own affine station chart for grade. Deterministic; no IO, source mutation, caps or mesh.
 * v0.1.107 replaces exact endpoint-station matching with actual positive-length
 * convex contact (including overlapping intervals from pavement end slack).
 * Grade evaluated only at contact witnesses; provisional .35m compatibility.
 * Wide cells still require a narrow or archived evidence seed; isolated
 * sub-25cm cells remain excluded. Never bridges separated polygons.
 * Explicit bounded work failure; no partial geometry or fallback.
 * Tests divider-road-edge-reconstruction.ts; knowledge core-dependencies.md,
 * recording-audit-register.md; CHANGELOG v0.1.107-alpha candidate.
 */
import type {DividerEdge} from './dividerRoadEdges.ts';
import type {MedianStripSpec} from './chunkCorridorTypes.ts';
import {FiniteBoundsIndex} from './finiteBoundsIndex.ts';
import {dividerContactPoints} from './dividerFaceContact.ts';
import {polygonBounds} from './medianPolygonBudget.ts';
const EPS=1e-6;
export type DividerEdgeCell={
 source:MedianStripSpec;edges:readonly[DividerEdge,DividerEdge];
 lo:number;hi:number;low0:number;high0:number;low1:number;high1:number;
 seed:boolean;terminal:boolean;
};
/** Every cell has its own orthonormal chart. Contact must be evaluated in
 * the same east/south space, never between unrelated projected stations. */
function entry(c:DividerEdgeCell,i:number){
 const t=c.source.taper;if(!t)throw Error('Missing divider cell station frame');
 const ux=t.nz,uz=-t.nx;
 const world=(s:number,l:number)=>({x:s*ux+l*t.nx,z:s*uz+l*t.nz});
 const ring=[world(c.lo,c.low0),world(c.hi,c.low1),world(c.hi,c.high1),world(c.lo,c.high0)];
 return {c,i,ring,...polygonBounds(ring)};
}
/** Project a real contact point into this cell's own station chart. */
function elevation(c:DividerEdgeCell,p:{x:number;z:number}):number{
 const t=c.source.taper;if(!t)throw Error('Missing divider cell station frame');
 const s=p.x*t.nz-p.z*t.nx;
 return c.source.yStart+(c.source.yEnd-c.source.yStart)*(s-c.lo)/(c.hi-c.lo);
}
/** Anchor actual connected land, including overlapping source subdivisions.
 * A point-only contact or a physically separated grade is not a passage. */
export function retainAnchoredDividerCells(cells:readonly DividerEdgeCell[]):DividerEdgeCell[]{
 const entries=cells.map(entry),index=new FiniteBoundsIndex(entries);
 const parent=cells.map((_,i)=>i),size=cells.map(()=>1);
 const root=(i:number):number=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
 let work=0;
 for(const a of entries){
  // Match the finite-contact witness tolerance without bridging a real gap.
  const e=1e-7;
  const nearby=index.query({minX:a.minX-e,maxX:a.maxX+e,minZ:a.minZ-e,maxZ:a.maxZ+e});
  // Bound actual candidate comparisons; never drop an unprocessed component.
  work+=nearby.length;
  if(work>2_000_000)throw Error('Divider candidate connectivity budget exceeded');
  for(const b of nearby){
   if(b.i>=a.i)continue;
   const x=root(a.i),y=root(b.i);
   if(x===y)continue;
   const contact=dividerContactPoints(a.ring,b.ring);
   if(contact.length<2||!contact.some(p=>Math.hypot(p.x-contact[0].x,p.z-contact[0].z)>EPS))continue;
   if(!contact.every(p=>Math.abs(elevation(a.c,p)-elevation(b.c,p))<=.35))continue;
   // Size-weighted union avoids long chains on dense urban components.
   if(size[x]>=size[y]){parent[y]=x;size[x]+=size[y];}
   else{parent[x]=y;size[y]+=size[x];}
  }
 }
 const seeds=new Set<number>();
 for(const [i,c] of cells.entries())if(c.seed)seeds.add(root(i));
 return cells.filter((c,i)=>seeds.has(root(i))&&(c.hi-c.lo>=.25||size[root(i)]>1));
}
