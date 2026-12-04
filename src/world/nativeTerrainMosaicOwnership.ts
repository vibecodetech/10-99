/**
 * File: src/world/nativeTerrainMosaicOwnership.ts — shared native node ownership.
 * L2/L3 research; owns bounded overlap enumeration and canonical node selection,
 * including coincident signed endpoints, R75 one-cell closing alias and R77 exact pole rows.
 * Depends on nativeTerrainMosaicGrid.ts (placement contract); consumers
 * regionalHeightfieldMosaic.ts and maskedTerrainMosaicOwnership.ts.
 * Exports NativeMosaicIntersection, planNativeMosaicOwnership. Native integer
 * row/column units; immutable canonical input order supplied by callers.
 * Every duplicated physical node pair counts against the existing overlap budget,
 * including both endpoints of a single full-span pack. Offset aliases reference
 * original sample storage; no dense allocation, new terrain, I/O, mask policy,
 * resampling, geographic LOD, or live authority. Missing nonpolar rows remain missing.
 * Pole source rows are already validated by native readers; every pack representative pair is compared.
 * Deterministic; bounded by pack and overlap counts, fails before payload reads.
 * Tests terrain-periodic-seam.ts, terrain-antimeridian-mosaic.ts,
 * terrain-polar-ownership.ts; R74/R77 registers.
 * Experimental. Multi-cell trimmed gaps and mixed-resolution periodic tiers excluded.
 */
import type {NativePlacement} from './nativeTerrainMosaicGrid.ts';
export type NativeMosaicIntersection<P>={p:NativePlacement<P>;q:NativePlacement<P>;r0:number;r1:number;c0:number;c1:number};
/** Offset the chart index only, retaining the same native source and local index. */
function shift<P>(p:NativePlacement<P>,delta:number):NativePlacement<P>{
 return {...p,col:p.col+delta,lastCol:p.lastCol+delta};
}
/** Preflight both ordinary and periodic duplicate samples under one work budget. */
export function planNativeMosaicOwnership<P>(placements:readonly NativePlacement<P>[],period:number|null,maxComparisons:number,fail:(message:string)=>never,polarRows:readonly number[]=[]){
 const intersections:NativeMosaicIntersection<P>[]=[];let compared=0;
 const add=(p:NativePlacement<P>,q:NativePlacement<P>,r0:number,r1:number,c0:number,c1:number)=>{
  if(r1<r0||c1<c0)return;
  const count=(r1-r0+1)*(c1-c0+1);
  if(!Number.isSafeInteger(count)||count>maxComparisons-compared)fail('overlap comparison budget exceeded');
  compared+=count;intersections.push({p,q,r0,r1,c0,c1});
 };
 // Ordinary shared grid nodes use the same pairwise comparison contract.
 for(let a=0;a<placements.length;a++)for(let b=a+1;b<placements.length;b++){
  const p=placements[a],q=placements[b];
  add(p,q,Math.max(p.row,q.row),Math.min(p.lastRow,q.lastRow),Math.max(p.col,q.col),Math.min(p.lastCol,q.lastCol));
 }
 const endpoints=period===null?[]:placements.map(p=>({p,west:p.col===0,east:p.lastCol===period,asWest:shift(p,-period),asEast:shift(p,period)}));
 // The 0 and period columns refer to one physical longitude. On trimmed grids
 // the virtual final column has no stored east representation. Cross every
 // native west/east representation, including self pairs, only on shared rows.
 if(period!==null)for(const a of endpoints)if(a.west)for(const b of endpoints)if(b.east){
  add(a.p,b.asWest,Math.max(a.p.row,b.p.row),Math.min(a.p.lastRow,b.p.lastRow),0,0);
 }
 // Every longitude at an exact pole is physically coincident, even across
 // disjoint rectangular sectors. Compare each validated pack representative.
 const poles=new Map<number,NativePlacement<P>>();
 for(const row of polarRows){
  const owners=placements.filter(p=>row>=p.row&&row<=p.lastRow);
  if(owners.length)poles.set(row,owners[0]);
  for(let a=0;a<owners.length;a++)for(let b=a+1;b<owners.length;b++){
   const p=shift(owners[a],-owners[a].col),q=shift(owners[b],-owners[b].col);
   add(p,q,row,row,0,0);
  }
 }
 const owner=(row:number,col:number):NativePlacement<P>|undefined=>{
  const pole=poles.get(row);if(pole)return shift(pole,col-pole.col);
  if(period!==null&&(col===0||col===period)){
   // Both signs and neighboring stencils use the same canonical source node.
   // Prefer its western representation if that source contains both endpoints.
   for(const e of endpoints){
    if(row<e.p.row||row>e.p.lastRow)continue;
    if(e.west)return col===0?e.p:e.asEast;
    if(e.east)return col===0?e.asWest:e.p;
   }
   return undefined;
  }
  return placements.find(p=>row>=p.row&&row<=p.lastRow&&col>=p.col&&col<=p.lastCol);
 };
 return {intersections,compared,owner};
}
