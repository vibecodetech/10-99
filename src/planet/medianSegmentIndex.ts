/**
 * File: src/planet/medianSegmentIndex.ts — exact finite pairing broad phase.
 * L3 pure spatial query; temporary per-way segment AABBs, no mesh, IO or
 * source/ownership mutation. Consumer chunkCorridorTypes.ts.
 * Public MedianSegmentIndex; local east/south metres. Deterministic order:
 * candidates returned in original segment index order, inclusive overlap.
 * Bounded grid insertion/query; oversized bounds use finite scan fallback.
 * Does not change pairing, grade, width or vehicle clearance contracts.
 * Tests median-continuity-bounds.ts; core-dependencies.md; v0.1.98 candidate.
 */
type P={e:number;s:number};
type Box={i:number;minX:number;maxX:number;minZ:number;maxZ:number};
const CELL=32,LIMIT=256;
const bounds=(a:P,b:P,pad:number,i:number):Box=>({i,minX:Math.min(a.e,b.e)-pad,maxX:Math.max(a.e,b.e)+pad,minZ:Math.min(a.s,b.s)-pad,maxZ:Math.max(a.s,b.s)+pad});
const overlap=(a:Box,b:Box)=>a.minX<=b.maxX&&a.maxX>=b.minX&&a.minZ<=b.maxZ&&a.maxZ>=b.minZ;
function cells(b:Box):[number,number,number,number]|null{
 const x0=Math.floor(b.minX/CELL),x1=Math.floor(b.maxX/CELL),z0=Math.floor(b.minZ/CELL),z1=Math.floor(b.maxZ/CELL);
 if(![x0,x1,z0,z1].every(Number.isFinite))throw RangeError('Nonfinite median segment bounds');
 return [x0,x1,z0,z1].every(Number.isSafeInteger)&&(x1-x0+1)*(z1-z0+1)<=LIMIT?[x0,x1,z0,z1]:null;
}
export class MedianSegmentIndex{
 private readonly grid=new Map<string,Box[]>();
 private readonly large:Box[]=[];
 private readonly all:Box[]=[];
 constructor(points:readonly P[]){
  for(let i=0;i+1<points.length;i++){
   const b=bounds(points[i],points[i+1],0,i),c=cells(b);this.all.push(b);
   // Oversized chords must remain discoverable without unbounded allocation.
   if(!c){this.large.push(b);continue;}
   for(let x=c[0];x<=c[1];x++)for(let z=c[2];z<=c[3];z++){
    const k=x+','+z,list=this.grid.get(k)??[];list.push(b);this.grid.set(k,list);
   }
  }
 }
 /** Exact same AABB predicate as the old nested scan; stable j ordering. */
 query(a:P,b:P,pad:number):number[]{
  if(!Number.isFinite(pad)||pad<0)throw RangeError('Invalid median query pad');
  const q=bounds(a,b,pad,-1),c=cells(q);
  if(!c)return this.all.filter(v=>overlap(v,q)).map(v=>v.i);
  const found=new Set<Box>();
  for(const v of this.large)if(overlap(v,q))found.add(v);
  for(let x=c[0];x<=c[1];x++)for(let z=c[2];z<=c[3];z++)
   for(const v of this.grid.get(x+','+z)??[])if(overlap(v,q))found.add(v);
  return [...found].map(v=>v.i).sort((a,b)=>a-b);
 }
}
