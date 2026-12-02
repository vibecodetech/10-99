/**
 * File: src/planet/civilGroundGridClip.ts — construction-time ground triangle sharding.
 * L2 preparation; pure geometry, no streaming, IO, source mutation or GPU ownership.
 * Depends on ../world/civilGroundAssembly.ts (geographic triangle contract).
 * Consumer civilGroundPartitionPlan.ts; tests/civil-ground-grid-partition.ts.
 * Public CivilGroundGrid, CivilGridCell, splitCivilGroundTriangle.
 * WGS84 degrees and ASL metres; area checks use caller-supplied local metric.
 * Cut each triangle once at canonical grid planes, sharing exact intersection
 * vertices between adjacent fragments. Preserve winding/grade/material owner.
 * Vertical faces on grid boundaries belong to the positive-index cell (outer
 * maximum belongs to the last cell). No new walls at artificial grid seams.
 * Deterministic; reject out-of-bounds, invalid or over-budget geometry.
 * No global geodesic/antimeridian support; intended for finite regional grids.
 * Status: staged, not wired to runtime. Knowledge notes/continuation.md.
 */
import type {CivilGroundVertex,CivilGroundTriangle} from '../world/civilGroundAssembly.ts';
export type CivilGroundGrid={originLat:number;originLon:number;sizeDeg:number;rows:number;cols:number;metersPerLat:number;metersPerLon:number};
export type CivilGridCell={row:number;col:number};
export type CivilTriangleShard=CivilGridCell&{triangle:CivilGroundTriangle};
type Axis=0|1;
const LIMIT=100_000;
const same=(a:CivilGroundVertex,b:CivilGroundVertex)=>a.every((v,i)=>v===b[i]);
const axisOrigin=(g:CivilGroundGrid,a:Axis)=>a===0?g.originLat:g.originLon;
const count=(g:CivilGroundGrid,a:Axis)=>a===0?g.rows:g.cols;
const boundary=(g:CivilGroundGrid,a:Axis,i:number)=>axisOrigin(g,a)+i*g.sizeDeg;
/** Validate the finite construction grid once before clipping. */
export function requireCivilGroundGrid(g:CivilGroundGrid):void{
 if(![g.originLat,g.originLon,g.sizeDeg,g.metersPerLat,g.metersPerLon].every(Number.isFinite)||g.sizeDeg<=0||g.metersPerLat<=0||g.metersPerLon<=0||![g.rows,g.cols].every(n=>Number.isSafeInteger(n)&&n>0&&n<=LIMIT)||g.originLat< -90||g.originLon< -180||boundary(g,0,g.rows)>90||boundary(g,1,g.cols)>180)throw Error('Invalid civil ground grid');
 for(const a of [0,1] as const)if(boundary(g,a,1)<=boundary(g,a,0)||boundary(g,a,count(g,a))<=boundary(g,a,count(g,a)-1))throw Error('Collapsed civil ground grid');
}
/** Exact boundary comparisons avoid floor-rounding changing the owner of a
 * vertex which was explicitly constructed on a grid line. */
function cellAt(g:CivilGroundGrid,a:Axis,v:number):number{
 if(v<boundary(g,a,0)||v>boundary(g,a,count(g,a)))throw Error('Civil ground vertex outside partition grid');
 let lo=0,hi=count(g,a);
 while(hi-lo>1){const m=Math.floor((lo+hi)/2);if(v>=boundary(g,a,m))lo=m;else hi=m;}
 return lo;
}
/** Area of the supplied 3D planar triangle in the local affine metric. The
 * norm also accounts for real vertical walls, which have zero XZ area. */
export function civilGroundTriangleArea(t:CivilGroundTriangle,g:CivilGroundGrid):number{
 const [a,b,c]=t,u=[(b[0]-a[0])*g.metersPerLat,(b[1]-a[1])*g.metersPerLon,b[2]-a[2]],v=[(c[0]-a[0])*g.metersPerLat,(c[1]-a[1])*g.metersPerLon,c[2]-a[2]];
 return Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2;
}
function clean(vertices:CivilGroundVertex[]):CivilGroundVertex[]{
 const out=vertices.filter((p,i)=>i===0||!same(p,vertices[i-1]));
 if(out.length>1&&same(out[0],out[out.length-1]))out.pop();return out;
}
/** Canonical endpoint ordering makes a shared edge intersection independent
 * of the direction in which two adjacent source triangles traverse it. */
function intersection(u:CivilGroundVertex,v:CivilGroundVertex,a:Axis,line:number):CivilGroundVertex{
 const [p,q]=u[a]<v[a]?[u,v]:[v,u];
 if(line===p[a])return p;if(line===q[a])return q;
 const t=(line-p[a])/(q[a]-p[a]);
 const other=a===0?1:0,value=p[other]+(q[other]-p[other])*t,y=p[2]+(q[2]-p[2])*t;
 return a===0?[line,value,y]:[value,line,y];
}
/** Split once, with the same intersection vertex in both child polygons. */
function split(poly:readonly CivilGroundVertex[],a:Axis,line:number):CivilGroundVertex[][]{
 if(!poly.some(p=>p[a]<line)||!poly.some(p=>p[a]>line))return [[...poly]];
 const low:CivilGroundVertex[]=[],high:CivilGroundVertex[]=[];
 for(let i=0;i<poly.length;i++){
  const p=poly[i],q=poly[(i+1)%poly.length];
  if(p[a]<=line)low.push(p);if(p[a]>=line)high.push(p);
  if(p[a]<line&&q[a]>line||p[a]>line&&q[a]<line){const r=intersection(p,q,a,line);low.push(r);high.push(r);}
 }
 return [clean(low),clean(high)];
}
/** Partition an already reviewed original triangle. No topology is inferred
 * from residency or LOD; all fragments derive from the immutable source. */
export function splitCivilGroundTriangle(t:CivilGroundTriangle,g:CivilGroundGrid):CivilTriangleShard[]{
 requireCivilGroundGrid(g);
 if(t.length!==3||t.some(p=>p.length!==3||!p.every(Number.isFinite)))throw Error('Invalid geographic civil triangle');
 for(const p of t)for(const a of [0,1] as const)cellAt(g,a,p[a]);
 const expected=civilGroundTriangleArea(t,g);
 if(!Number.isFinite(expected)||expected<=1e-10)throw Error('Degenerate civil ground triangle');
 let polys:CivilGroundVertex[][]=[[...t]],work=0;
 for(const a of [0,1] as const){
  const lo=cellAt(g,a,Math.min(...t.map(p=>p[a]))),hi=cellAt(g,a,Math.max(...t.map(p=>p[a])));
  // Grid boundaries are exact canonical doubles; a coplanar wall is not
  // duplicated. Cut only finite intersecting polygons, not every map cell.
  for(let i=lo+1;i<=hi;i++){
   work+=polys.length;if(work>LIMIT)throw Error('Civil ground partition work budget exceeded');
   polys=polys.flatMap(p=>split(p,a,boundary(g,a,i)));
   if(polys.length>LIMIT)throw Error('Civil ground partition output budget exceeded');
  }
 }
 const out:CivilTriangleShard[]=[];let actual=0;
 for(const p of polys){
  if(p.length<3)continue;
  // Bounds midpoints cannot accumulate centroid summation errors at an
  // outer grid limit. A coplanar wall selects its exact constant coordinate.
  const middle=(a:Axis)=>{const lo=Math.min(...p.map(v=>v[a])),hi=Math.max(...p.map(v=>v[a]));return lo+(hi-lo)/2;};
  const cell={row:cellAt(g,0,middle(0)),col:cellAt(g,1,middle(1))};
  for(let i=1;i+1<p.length;i++){
   const triangle=[p[0],p[i],p[i+1]] as const,area=civilGroundTriangleArea(triangle,g);
   if(area<=1e-10)continue;
   if(triangle.some(v=>v[0]<boundary(g,0,cell.row)||v[0]>boundary(g,0,cell.row+1)||v[1]<boundary(g,1,cell.col)||v[1]>boundary(g,1,cell.col+1)))throw Error('Civil ground shard escaped cell');
   out.push({...cell,triangle});actual+=area;
  }
 }
 if(!out.length||Math.abs(actual-expected)>Math.max(1e-7,expected*1e-8))throw Error('Civil ground partition area conservation failure');
 return out;
}
