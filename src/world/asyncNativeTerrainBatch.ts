/**
 * File: src/world/asyncNativeTerrainBatch.ts — authenticated native corner frontier.
 * L2/L3 research; owns bounded chunk-local scheduling of already admitted queries.
 * Depends on asyncNativeTerrainBilinear.ts and nativeTerrainQueryBatch.ts; consumers
 * asyncMaskedRegionalHeightfield.ts, asyncMaskedRegionalHeightfieldMosaic.ts,
 * tests/async-terrain-chunk-frontier.ts. Exports sampleAsyncNativeTerrainBatch.
 * Native indices, integer chunk keys (caller assigns unique keys across packs), metres/null.
 * At most 8192 queries, four contributing corners each; heap of ready chunk keys.
 * Each query keeps scalar corner order and stops on its first null. No speculative
 * corner decode, extra payload cache, I/O ownership, geographical transforms or physics.
 * Sequential node reads; caller owns active-operation lease and cancellation check.
 * Deterministic lowest-ready-key traversal; different queries may interleave, but
 * same-query arithmetic and result index are unchanged. Any error rejects entire batch.
 * Logical query state is bounded, not charged as cached payload; no FPS/RAM claim.
 * Tests async-terrain-chunk-frontier.ts; R65 register, world-reconstruction.md, CHANGELOG.md.
 * Experimental, not production integrated.
 */
import {nativeTerrainCorners,interpolateNativeTerrainCorners} from './asyncNativeTerrainBilinear.ts';
import {MAX_NATIVE_TERRAIN_BATCH} from './nativeTerrainQueryBatch.ts';

type Position=readonly [number,number];
type Query={readonly index:number;readonly native:Position};
type State={query:Query;corners:Position[];values:number[]};

/** Small min-heap of ready chunk keys; one key per nonempty waiting bucket. */
function readyKeys(){
 const heap:number[]=[];
 const push=(key:number)=>{
  let i=heap.length;heap.push(key);
  // Restore heap order without repeatedly scanning all waiting geographical chunks.
  while(i>0){const p=Math.floor((i-1)/2);if(heap[p]<=key)break;heap[i]=heap[p];i=p;}
  heap[i]=key;
 };
 const pop=()=>{
  const first=heap[0],last=heap.pop()!;
  if(heap.length){let i=0;while(2*i+1<heap.length){let child=2*i+1;if(child+1<heap.length&&heap[child+1]<heap[child])child++;if(heap[child]>=last)break;heap[i]=heap[child];i=child;}heap[i]=last;}
  return first;
 };
 return {push,pop,has:()=>heap.length>0};
}

/** Interleave only ready corners, preserving each query's scalar dependency order. */
export async function sampleAsyncNativeTerrainBatch(
 count:number,queries:readonly Query[],chunkKey:(row:number,col:number)=>number,
 node:(row:number,col:number)=>Promise<number|null>,check:()=>void,
):Promise<(number|null)[]>{
 if(!Number.isSafeInteger(count)||count<0||count>MAX_NATIVE_TERRAIN_BATCH||queries.length>count)throw new RangeError('Native terrain: invalid frontier extent');
 const results=new Array<number|null>(count).fill(null),buckets=new Map<number,State[]>(),keys=readyKeys();
 // Only the next contributing corner is eligible. Earlier nulls must suppress later reads.
 const keyFor=(state:State)=>{
  const [r,c]=state.corners[state.values.length],key=chunkKey(r,c);
  if(!Number.isSafeInteger(key))throw new RangeError('Native terrain: invalid frontier key');
  return key;
 };
 const enqueue=(state:State,key=keyFor(state))=>{
  const bucket=buckets.get(key);
  if(bucket)bucket.push(state);else{buckets.set(key,[state]);keys.push(key);}
 };
 // The internal planner supplies native coordinates and indices; enforce bounded
 // result correspondence even if another caller constructs a plan directly.
 const seen=new Set<number>();
 for(const query of queries){
  check();const index=query.index,[x,y]=query.native;
  if(!Number.isSafeInteger(index)||index<0||index>=count||seen.has(index)||!Number.isFinite(x)||!Number.isFinite(y)||x<0||y<0)throw new RangeError('Native terrain: invalid frontier query');
  seen.add(index);enqueue({query:{index,native:[x,y]},corners:nativeTerrainCorners(x,y),values:[]});
 }
 while(keys.has()){
  check();const key=keys.pop(),bucket=buckets.get(key)!;buckets.delete(key);
  // Consume all currently ready nodes in this chunk. Newly ready nodes with the
  // same key remain local, while other chunks wait for their heap turn.
  for(let i=0;i<bucket.length;i++){
   check();const state=bucket[i], [r,c]=state.corners[state.values.length];
   const value=await node(r,c);check();
   if(value===null)continue;
   state.values.push(value);
   if(state.values.length===state.corners.length){results[state.query.index]=interpolateNativeTerrainCorners(state.query.native,state.values);continue;}
   const next=keyFor(state);
   if(next===key)bucket.push(state);else enqueue(state,next);
  }
 }
 check();return results;
}
