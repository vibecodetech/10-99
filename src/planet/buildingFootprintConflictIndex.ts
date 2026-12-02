/**
 * File: src/planet/buildingFootprintConflictIndex.ts — indexed storey overlap candidates.
 * L3 construction; owns transient projected footprint buckets per chunk.
 * Depends on buildingFootprintConflict.ts (exact overlap predicate),
 * buildingInteriorShell.ts and ../world/worldRegistryTypes.ts types.
 * Consumer chunkBuildingBuilder.ts; tests/building-footprint-index.ts.
 * Public buildFootprintConflictIndex. Local east/south metres, WGS84 degrees at input.
 * Deterministic, no IO/source writes. Same source-ring intersection/touch
 * semantics as the old exhaustive test. Broad phase never excludes touching
 * bounding boxes; exact predicate remains authoritative. Ignore only own ID.
 * Non-responsibilities: cross-chunk ownership, source survey, collision or mesh.
 * Failure: nonfinite source/query coordinates throw explicitly, no silent omission.
 * Knowledge core-dependencies.md, world-reconstruction.md; CHANGELOG v0.1.27-alpha.
 * Status experimental, CI and measured performance pending.
 */
import {hasStoreyFootprintConflict} from './buildingFootprintConflict.ts';
import type {InteriorPoint} from './buildingInteriorShell.ts';
import type {NarcoBuilding} from '../world/worldRegistryTypes.ts';

type Bounds={minE:number;maxE:number;minS:number;maxS:number};
type Record={id:string;ring:InteriorPoint[];bounds:Bounds};
const CELL_M=40,MAX_BUCKETS=4096;

function bounds(ring:readonly InteriorPoint[]):Bounds{
 let minE=Infinity,maxE=-Infinity,minS=Infinity,maxS=-Infinity;
 for(const p of ring){
  if(!Number.isFinite(p.e)||!Number.isFinite(p.s))throw Error('Nonfinite building footprint');
  minE=Math.min(minE,p.e);maxE=Math.max(maxE,p.e);
  minS=Math.min(minS,p.s);maxS=Math.max(maxS,p.s);
 }
 return {minE,maxE,minS,maxS};
}
function cells(b:Bounds){
 const e0=Math.floor(b.minE/CELL_M),e1=Math.floor(b.maxE/CELL_M);
 const s0=Math.floor(b.minS/CELL_M),s1=Math.floor(b.maxS/CELL_M);
 return {e0,e1,s0,s1,count:(e1-e0+1)*(s1-s0+1)};
}
function overlaps(a:Bounds,b:Bounds){
 return a.minE<=b.maxE&&a.maxE>=b.minE&&a.minS<=b.maxS&&a.maxS>=b.minS;
}
/** Project each raw source ring once. Oversized polygons use a separate list
 * rather than allocating an unbounded number of grid entries. */
export function buildFootprintConflictIndex(buildings:readonly NarcoBuilding[],lat:number,lon:number,my:number,mx:number){
 const grid=new Map<string,Record[]>(),all:Record[]=[],large:Record[]=[];
 if(![lat,lon,my,mx].every(Number.isFinite)||my<=0||mx<=0)throw Error('Invalid footprint projection');
 for(const b of buildings){
  if(b.footprint.length<3)continue;
  const ring=b.footprint.map(([a,o])=>({e:(o-lon)*mx,s:-(a-lat)*my}));
  const record={id:b.id,ring,bounds:bounds(ring)};
  all.push(record);
  const c=cells(record.bounds);
  if(c.count>MAX_BUCKETS){large.push(record);continue;}
  for(let e=c.e0;e<=c.e1;e++)for(let s=c.s0;s<=c.s1;s++){
   const key=e+':'+s,bucket=grid.get(key)??[];
   bucket.push(record);grid.set(key,bucket);
  }
 }
 return (ring:readonly InteriorPoint[],ownId:string):boolean=>{
  if(ring.length<3)return false;
  const box=bounds(ring),c=cells(box);
  // Short-circuit exact conflicts as buckets are visited instead of materializing
  // every candidate first. Deduplicate records spanning multiple grid cells.
  const seen=new Set<Record>();
  const conflict=(r:Record):boolean=>{
   if(seen.has(r))return false;
   seen.add(r);
   return r.id!==ownId&&overlaps(box,r.bounds)&&hasStoreyFootprintConflict(ring,[r.ring]);
  };
  if(c.count>MAX_BUCKETS){
   for(const r of all)if(conflict(r))return true;
  }else{
   for(const r of large)if(conflict(r))return true;
   for(let e=c.e0;e<=c.e1;e++)for(let s=c.s0;s<=c.s1;s++){
    const bucket=grid.get(e+':'+s);
    if(bucket)for(const r of bucket)if(conflict(r))return true;
   }
  }
  return false;
 };
}
