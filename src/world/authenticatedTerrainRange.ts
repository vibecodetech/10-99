/**
 * File: src/world/authenticatedTerrainRange.ts — bounded verified asynchronous pack bytes.
 * L2/L3 boundary; owns immutable verified chunk cache, pending dedup and lifecycle.
 * Depends on authenticatedTerrainManifest.ts, terrainStreamingBudget.ts and caller's immutable range transport.
 * Consumers asyncMaskedRegionalHeightfield.ts, asyncGeoidUndulationGrid.ts,
 * httpAuthenticatedTerrainRange.ts, asyncMaskedRegionalHeightfieldMosaic.ts, terrainCatalogueSession.ts (type/lifetime), tests/authenticated-terrain-range.ts, tests/http-terrain-range.ts.
 * Public openAuthenticatedTerrainRange, openAuthenticatedTerrainRangeWithTransport, isAuthenticatedTerrainRange, isAuthenticatedTerrainRangeInBudget, AuthenticatedTerrainRange, TerrainRangeTransport.
 * Units bytes; no source deletion, HTTP policy, rendering, physics or terrain mathematics.
 * Authenticates against trusted manifest SHA; private cache, fresh caller-owned result.
 * Limits: 1–16 cached chunks, 1–8 simultaneous transport chunks, 32 active reads,
 * max 4 MiB/read. Saturation rejects explicitly; pending chunks retained until settlement.
 * Caller cancellation detaches that caller; last waiter aborts the abandoned chunk.
 * Abandoned chunks remain counted until settlement; close aborts all and clears cache.
 * Transport must honor abort for timely release; no retries or indefinite internal queue.
 * Errors distinguish abort, integrity and resource limits; corrupt bytes never cached.
 * Tests and documentation: R59 register, world-reconstruction.md, CHANGELOG.md.
 * Optional shared R62–R64 session budget reserves descriptor admission, cache capacity before
 * transport factory invocation, read payload and chunk work; failed factory releases cache lease.
 * Standalone callers retain prior per-reader limits; production wiring remains experimental.
 */
import {sha256Hex,verifyTerrainRangeManifest,type TerrainRangeManifest} from './authenticatedTerrainManifest.ts';
import {isTerrainStreamingBudget,type TerrainStreamingBudget} from './terrainStreamingBudget.ts';
export type TerrainRangeTransport=(offset:number,length:number,signal:AbortSignal)=>Promise<ArrayBuffer>;
export interface AuthenticatedTerrainRange {
 readonly manifest:TerrainRangeManifest;
 readonly size:number;
 read(offset:number,length:number,signal?:AbortSignal):Promise<ArrayBuffer>;
 close():void;
 stats():Readonly<{cachedBytes:number;cachedChunks:number;pendingChunks:number;waitingReaders:number;activeReads:number;closed:boolean}>;
}
const invalid=(reason:string):never=>{throw new RangeError('Authenticated terrain range: '+reason);};
// Brand the range reader so a structurally similar unchecked provider cannot
// cross the asynchronous terrain admission boundary.
const admittedRanges=new WeakMap<object,TerrainStreamingBudget|undefined>();
export function isAuthenticatedTerrainRange(value:unknown):value is AuthenticatedTerrainRange{
 return typeof value==='object'&&value!==null&&admittedRanges.has(value);
}
/** Prove actual shared reservation identity; structural labels cannot forge a session. */
export function isAuthenticatedTerrainRangeInBudget(value:unknown,budget:TerrainStreamingBudget):value is AuthenticatedTerrainRange{
 return isTerrainStreamingBudget(budget)&&isAuthenticatedTerrainRange(value)&&admittedRanges.get(value)===budget;
}
const abortError=()=>new DOMException('Terrain range cancelled','AbortError');
// Each pending chunk owns a bounded-by-active-reads set of subscribers. Remove
// cancelled waiters immediately, even if the external transport never settles.
type Waiter={resolve:(bytes:ArrayBuffer)=>void;reject:(error:unknown)=>void};
type Pending={waiters:Set<Waiter>;controller:AbortController};
function waitFor(entry:Pending,signal:AbortSignal):Promise<ArrayBuffer>{
 return new Promise((resolve,reject)=>{
  const cleanup=()=>{entry.waiters.delete(waiter);signal.removeEventListener('abort',abort);};
  const waiter:Waiter={resolve:b=>{cleanup();resolve(b);},reject:e=>{cleanup();reject(e);}};
  // Only cancellation can abandon a live request; normal settlement is not cancellation.
  const abort=()=>{waiter.reject(abortError());if(entry.waiters.size===0)entry.controller.abort();};
  if(signal.aborted){abort();return;}
  entry.waiters.add(waiter);signal.addEventListener('abort',abort,{once:true});
 });
}
/** Establish a range reader only after descriptor authentication. */
export async function openAuthenticatedTerrainRange(input:ArrayBuffer,expectedSha256:string,transport:TerrainRangeTransport,maxCachedChunks=4,maxPendingChunks=4,budget?:TerrainStreamingBudget):Promise<AuthenticatedTerrainRange>{
 if(typeof transport!=='function')return invalid('invalid transport or resource budget');
 return openAuthenticatedTerrainRangeWithTransport(input,expectedSha256,()=>transport,maxCachedChunks,maxPendingChunks,budget);
}
/** Bind a transport to exactly one verified descriptor, under an optional session admission lease. */
export async function openAuthenticatedTerrainRangeWithTransport(input:ArrayBuffer,expectedSha256:string,makeTransport:(manifest:TerrainRangeManifest)=>TerrainRangeTransport,maxCachedChunks=4,maxPendingChunks=4,budget?:TerrainStreamingBudget):Promise<AuthenticatedTerrainRange>{
 if(typeof makeTransport!=='function'||!Number.isInteger(maxCachedChunks)||maxCachedChunks<1||maxCachedChunks>16||
 !Number.isInteger(maxPendingChunks)||maxPendingChunks<1||maxPendingChunks>8||(budget!==undefined&&!isTerrainStreamingBudget(budget)))return invalid('invalid transport or resource budget');
 if(!(input instanceof ArrayBuffer)||input.byteLength<1||input.byteLength>1048576)return invalid('invalid descriptor extent');
 // Before any snapshot or asynchronous digest, reserve a reader and descriptor bytes.
 const releaseAdmission=budget?.reserveAdmission(input.byteLength);
 let manifest:TerrainRangeManifest,transport:TerrainRangeTransport;
 try{manifest=await verifyTerrainRangeManifest(input,expectedSha256);}
 finally{releaseAdmission?.();}
 // Synchronous handoff: reserve cache before invoking any caller-owned factory.
 // A rejected reader must not allocate transport resources or reenter uncharged.
 const releaseReader=budget?.reserveReader(Math.min(manifest.size,maxCachedChunks*manifest.chunkBytes));
 try{
  transport=makeTransport(manifest);
  if(typeof transport!=='function')return invalid('invalid transport or resource budget');
 }catch(error){releaseReader?.();throw error;}
 const cache=new Map<number,ArrayBuffer>(),pending=new Map<number,Pending>();
 const lifetime=new AbortController();let activeReads=0;
 // A closed reader may still own abandoned transport work and active output leases.
 const releaseIfDrained=()=>{if(lifetime.signal.aborted&&activeReads===0&&pending.size===0)releaseReader?.();};
 // One promise per immutable chunk, shared across overlapping readers.
 const chunk=(index:number,signal:AbortSignal):Promise<ArrayBuffer>=>{
  if(lifetime.signal.aborted)throw abortError();
  const hit=cache.get(index);
  if(hit){cache.delete(index);cache.set(index,hit);return Promise.resolve(hit);}
  const existing=pending.get(index);
  // Do not attach to an already abandoned transport or exceed the real I/O budget.
  if(existing){if(existing.controller.signal.aborted)return invalid('abandoned chunk awaiting settlement');return waitFor(existing,signal); }
  if(pending.size>=maxPendingChunks)return invalid('pending chunk budget exhausted');
  const offset=index*manifest.chunkBytes,length=Math.min(manifest.chunkBytes,manifest.size-offset);
  // Register before invoking external transport; reentrant calls cannot duplicate this chunk.
  const entry:Pending={waiters:new Set(),controller:new AbortController()};
  pending.set(index,entry);
  const result=waitFor(entry,signal);
  const transportSignal=AbortSignal.any([lifetime.signal,entry.controller.signal]);
  const work=async()=>{
   if(transportSignal.aborted)throw abortError();
   const received=await transport(offset,length,transportSignal);
   if(transportSignal.aborted)throw abortError();
   if(!(received instanceof ArrayBuffer)||received.byteLength!==length)return invalid('short or invalid transport range');
   const owned=new Uint8Array(length);owned.set(new Uint8Array(received));
   if(await sha256Hex(owned.buffer)!==manifest.chunks[index])return invalid('chunk checksum mismatch');
   if(transportSignal.aborted)throw abortError();
   if(cache.size>=maxCachedChunks){const oldest=cache.keys().next();if(!oldest.done)cache.delete(oldest.value);}
   cache.set(index,owned.buffer);return owned.buffer;
  };
  // Charge the transport result and verification copy through hash completion.
  const task=budget?budget.runChunk(length*2,transportSignal,work):Promise.resolve().then(work);
  void task.then(bytes=>{pending.delete(index);for(const waiter of entry.waiters)waiter.resolve(bytes);releaseIfDrained();},
   error=>{pending.delete(index);for(const waiter of entry.waiters)waiter.reject(error);releaseIfDrained();});
  return result;
 };
 const read=async(offset:number,length:number,signal?:AbortSignal):Promise<ArrayBuffer>=>{
  if(lifetime.signal.aborted||signal?.aborted)throw abortError();
  if(!Number.isSafeInteger(offset)||!Number.isSafeInteger(length)||offset<0||length<1||length>4*1024*1024||offset+length>manifest.size)return invalid('invalid requested extent');
  if(activeReads>=32)return invalid('active read budget exhausted');
  // Reserve output plus a borrowed cached chunk, before allocating output.
  const releaseRead=budget?.reserveRead(length+Math.min(manifest.chunkBytes,manifest.size));
  activeReads++;
  try{
   const cancellation=signal?AbortSignal.any([signal,lifetime.signal]):lifetime.signal;
   const output=new Uint8Array(length);let written=0;
   // Sequential per-reader chunk traversal bounds in-flight verification memory.
   while(written<length){
    if(cancellation.aborted)throw abortError();
    const position=offset+written,index=Math.floor(position/manifest.chunkBytes),inside=position%manifest.chunkBytes;
    const verified=await chunk(index,cancellation);
    if(cancellation.aborted)throw abortError();
    const count=Math.min(length-written,verified.byteLength-inside);
    output.set(new Uint8Array(verified,inside,count),written);written+=count;
   }
   return output.buffer;
  }finally{activeReads--;releaseRead?.();releaseIfDrained();}
 };
 // Eviction and shutdown affect only volatile RAM; permanent pack remains caller-owned.
 const close=()=>{lifetime.abort();cache.clear();releaseIfDrained();};
 const stats=()=>Object.freeze({cachedBytes:[...cache.values()].reduce((n,b)=>n+b.byteLength,0),cachedChunks:cache.size,pendingChunks:pending.size,waitingReaders:[...pending.values()].reduce((n,p)=>n+p.waiters.size,0),activeReads,closed:lifetime.signal.aborted});
 const result=Object.freeze({manifest,size:manifest.size,read,close,stats});
 admittedRanges.set(result,budget);return result;
}
