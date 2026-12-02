/**
 * File: src/planet/civilGroundPartitionPlan.ts — immutable reviewed-ground shard plan.
 * L2 construction planning; owns derived serializable fragments only.
 * Depends on civilGroundGridClip.ts and ../world/civilGroundAssembly.ts.
 * Consumers: future multi-owner persistence and residency integration;
 * tests/civil-ground-grid-partition.ts. Public partitionReviewedCivilGround.
 * WGS84 degrees/ASL metres. Stable grid cell owner, source identity and
 * source triangle ordinal. Existing walls are split, never synthesized.
 * All physical tops/walls/markings/removals share one partition grid.
 * Deterministic; reject missing provenance, duplicates or budget overflow.
 * No authorizing live replacement, LOD reduction, IO or legacy deletion.
 * The old self-contained replacement adapter cannot consume these shards.
 * Status: isolated construction plan only; notes/continuation.md.
 */
import type {CivilGroundAssembly,CivilGroundTop,CivilGroundWall,CivilGroundMarking,CivilGroundRemoval,CivilGroundTriangle} from '../world/civilGroundAssembly.ts';
import {requireCivilGroundGrid,splitCivilGroundTriangle,type CivilGroundGrid} from './civilGroundGridClip.ts';
type Fragment<T>={fragmentId:string;sourceTriangleOrdinal:number;value:T};
export type CivilGroundShard={cellId:string;row:number;col:number;tops:Fragment<CivilGroundTop>[];walls:Fragment<CivilGroundWall>[];markings:Fragment<CivilGroundMarking>[];removals:Fragment<CivilGroundRemoval>[]};
export type CivilGroundPartition={schema:1;assemblyId:string;reviewReference:string;markingReviewReference:string;sourceIds:readonly string[];roadIds:readonly string[];junctionKeys:readonly string[];roundaboutIds:readonly string[];grid:CivilGroundGrid;shards:CivilGroundShard[]};
/** Partition each original record exactly once. IDs do not depend on an
 * active neighborhood, chunk load order or selected LOD. */
export function partitionReviewedCivilGround(asset:CivilGroundAssembly,assemblyId:string,grid:CivilGroundGrid):CivilGroundPartition{
 requireCivilGroundGrid(grid);
 if(asset.schema!==1||!assemblyId.trim()||!asset.reviewReference.trim()||!asset.markingReviewReference.trim()||!asset.tops.length)throw Error('Missing reviewed ground partition provenance');
 const sourceIds=new Set(asset.sourceIds);
 if(sourceIds.size!==asset.sourceIds.length||[...asset.tops,...asset.walls,...asset.markings].some(v=>!sourceIds.has(v.sourceId))||asset.removals.some(v=>!v.reference.trim()))throw Error('Unresolved ground partition source');
 const shards=new Map<string,CivilGroundShard>();let emitted=0;
 const get=(row:number,col:number)=>{
  const cellId=`bz_r${row}_c${col}`;let shard=shards.get(cellId);
  if(!shard){shard={cellId,row,col,tops:[],walls:[],markings:[],removals:[]};shards.set(cellId,shard);}return shard;
 };
 const add=<T extends {triangle:CivilGroundTriangle}>(key:'tops'|'walls'|'markings',items:readonly T[],append:(s:CivilGroundShard,f:Fragment<T>)=>void)=>{
  for(const [ordinal,value] of items.entries())for(const [i,piece] of splitCivilGroundTriangle(value.triangle,grid).entries()){
   if(++emitted>200_000)throw Error('Civil ground shard inventory budget exceeded');
   append(get(piece.row,piece.col),{fragmentId:JSON.stringify([assemblyId,key,ordinal,i]),sourceTriangleOrdinal:ordinal,value:{...value,triangle:piece.triangle}});
  }
 };
 add('tops',asset.tops,(s,f)=>s.tops.push(f));add('walls',asset.walls,(s,f)=>s.walls.push(f));add('markings',asset.markings,(s,f)=>s.markings.push(f));
 for(const [ordinal,value] of asset.removals.entries()){
  const geo=value.triangle.map(p=>[p[0],p[1],0]) as unknown as CivilGroundTriangle;
  for(const [i,piece] of splitCivilGroundTriangle(geo,grid).entries()){
   if(++emitted>200_000)throw Error('Civil ground shard inventory budget exceeded');
   const triangle=piece.triangle.map(p=>[p[0],p[1]]) as unknown as CivilGroundRemoval['triangle'];
   get(piece.row,piece.col).removals.push({fragmentId:JSON.stringify([assemblyId,'removals',ordinal,i]),sourceTriangleOrdinal:ordinal,value:{...value,triangle}});
  }
 }
 return {schema:1,assemblyId,reviewReference:asset.reviewReference,markingReviewReference:asset.markingReviewReference,sourceIds:[...asset.sourceIds],roadIds:[...asset.roadIds],junctionKeys:[...asset.junctionKeys],roundaboutIds:[...asset.roundaboutIds],grid:{...grid},shards:[...shards.values()].sort((a,b)=>a.row-b.row||a.col-b.col)};
}
