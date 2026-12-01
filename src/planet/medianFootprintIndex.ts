/**
 * File: src/planet/medianFootprintIndex.ts — bounded obstacle broad phase.
 * L3 transient local-metre AABB index; owns only query buckets and references.
 * Depends on medianRoadFootprint.ts (type); consumer medianVehicleOpenings.ts.
 * Public MedianFootprintIndex, FootprintBounds. Deterministic original input
 * order; inclusive exact bounds, duplicate-free candidates; no geometry,
 * clipping, grade decisions, IO, persistence or source mutation.
 * At most 256 cells per footprint or query; oversized inputs use exact scan.
 * Nonfinite or inverted bounds fail explicitly. Dense inputs remain finite
 * but linear/quadratic downstream work is possible; no browser latency claim.
 * Tests median-footprint-index.ts; knowledge core-dependencies.md,
 * recording-audit-register.md; CHANGELOG v0.1.99-alpha candidate.
 */
import type {RoadTopFootprint} from './medianRoadFootprint.ts';
export type FootprintBounds=Pick<RoadTopFootprint,'minX'|'maxX'|'minZ'|'maxZ'>;
type Cells=readonly[number,number,number,number];
const CELL=24,LIMIT=256;
function cells(b:FootprintBounds):Cells|null{
 if(![b.minX,b.maxX,b.minZ,b.maxZ].every(Number.isFinite)||b.minX>b.maxX||b.minZ>b.maxZ)
  throw RangeError('Invalid median footprint bounds');
 const x0=Math.floor(b.minX/CELL),x1=Math.floor(b.maxX/CELL),z0=Math.floor(b.minZ/CELL),z1=Math.floor(b.maxZ/CELL);
 return [x0,x1,z0,z1].every(Number.isSafeInteger)&&(x1-x0+1)*(z1-z0+1)<=LIMIT?[x0,x1,z0,z1]:null;
}
const overlaps=(a:FootprintBounds,b:FootprintBounds)=>a.minX<=b.maxX&&a.maxX>=b.minX&&a.minZ<=b.maxZ&&a.maxZ>=b.minZ;
export class MedianFootprintIndex{
 private readonly grid=new Map<string,number[]>();
 private readonly large:number[]=[];
 private readonly all:readonly RoadTopFootprint[];
 constructor(footprints:readonly RoadTopFootprint[]){
  this.all=[...footprints];
  // Exact unpadded bounds suffice: caller's query includes its clearance.
  // Oversized triangles are retained outside the grid, not silently omitted.
  this.all.forEach((b,i)=>{
   const c=cells(b);
   if(!c){this.large.push(i);return;}
   for(let x=c[0];x<=c[1];x++)for(let z=c[2];z<=c[3];z++){
    const k=x+'_'+z,list=this.grid.get(k)??[];list.push(i);this.grid.set(k,list);
   }
  });
 }
 /** Return every inclusive AABB match in deterministic source order. */
 query(bounds:FootprintBounds):RoadTopFootprint[]{
  const c=cells(bounds);
  if(!c)return this.all.filter(v=>overlaps(v,bounds));
  const seen=new Set<number>();
  for(const i of this.large)if(overlaps(this.all[i],bounds))seen.add(i);
  for(let x=c[0];x<=c[1];x++)for(let z=c[2];z<=c[3];z++)
   for(const i of this.grid.get(x+'_'+z)??[])if(overlaps(this.all[i],bounds))seen.add(i);
  return [...seen].sort((a,b)=>a-b).map(i=>this.all[i]);
 }
}
