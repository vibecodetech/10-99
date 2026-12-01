/**
 * File: src/planet/finiteBoundsIndex.ts — bounded exact local AABB index.
 * L3 transient spatial broad phase; owns references/buckets only. Consumers
 * medianFootprintIndex.ts, sidewalkCrossingTopology.ts, junctionGapGeometry.ts.
 * Public FiniteBoundsIndex, FiniteBounds. Local metres; stable original order,
 * inclusive exact query, duplicate-free, maximum 256 grid cells per entry or
 * query; oversized inputs retained in exact fallback. No geometry, IO, state
 * ownership or clipping. Invalid/nonfinite bounds throw explicitly.
 * Tests median-footprint-index.ts and civil-bounded-index.ts;
 * knowledge core-dependencies.md; CHANGELOG v0.1.100-alpha candidate.
 */
export type FiniteBounds={minX:number;maxX:number;minZ:number;maxZ:number};
type Cells=readonly[number,number,number,number];
const LIMIT=256;
function cells(b:FiniteBounds,cell:number):Cells|null{
 if(![b.minX,b.maxX,b.minZ,b.maxZ].every(Number.isFinite)||b.minX>b.maxX||b.minZ>b.maxZ)
  throw RangeError('Invalid finite spatial bounds');
 const x0=Math.floor(b.minX/cell),x1=Math.floor(b.maxX/cell),z0=Math.floor(b.minZ/cell),z1=Math.floor(b.maxZ/cell);
 return [x0,x1,z0,z1].every(Number.isSafeInteger)&&(x1-x0+1)*(z1-z0+1)<=LIMIT?[x0,x1,z0,z1]:null;
}
const overlaps=(a:FiniteBounds,b:FiniteBounds)=>a.minX<=b.maxX&&a.maxX>=b.minX&&a.minZ<=b.maxZ&&a.maxZ>=b.minZ;
export class FiniteBoundsIndex<T extends FiniteBounds>{
 private readonly grid=new Map<string,number[]>();
 private readonly large:number[]=[];
 private readonly all:readonly T[];
 constructor(entries:readonly T[],private readonly cell=24){
  if(!Number.isFinite(cell)||cell<=0)throw RangeError('Invalid finite spatial cell size');
  this.all=[...entries];
  // Preserve oversized entries in the exact fallback, never drop geometry.
  this.all.forEach((b,i)=>{
   const c=cells(b,cell);
   if(!c){this.large.push(i);return;}
   for(let x=c[0];x<=c[1];x++)for(let z=c[2];z<=c[3];z++){
    const k=x+'_'+z,list=this.grid.get(k)??[];list.push(i);this.grid.set(k,list);
   }
  });
 }
 /** Exact inclusive bounds in source order; a large query scans once. */
 query(bounds:FiniteBounds):T[]{
  const c=cells(bounds,this.cell);
  if(!c)return this.all.filter(v=>overlaps(v,bounds));
  const seen=new Set<number>();
  for(const i of this.large)if(overlaps(this.all[i],bounds))seen.add(i);
  for(let x=c[0];x<=c[1];x++)for(let z=c[2];z<=c[3];z++)
   for(const i of this.grid.get(x+'_'+z)??[])if(overlaps(this.all[i],bounds))seen.add(i);
  return [...seen].sort((a,b)=>a-b).map(i=>this.all[i]);
 }
}
