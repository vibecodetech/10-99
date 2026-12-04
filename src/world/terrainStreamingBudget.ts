/**
 * File: src/world/terrainStreamingBudget.ts — shared bounded geographical streaming admission.
 * Architecture L3: owns pre-hash descriptor admission, aggregate cache reservations, active read payload leases,
 * bounded FIFO chunk work and in-flight payload reservations. No storage, geography,
 * transport implementation, retries, gameplay priority, GPU or source deletion.
 * Depends on standard Promise/AbortSignal; consumers authenticatedTerrainRange.ts,
 * httpAuthenticatedTerrainRange.ts (option contract), terrainCatalogueSession.ts (manifest admission), asyncMaskedRegionalHeightfieldMosaic.ts
 * (shared session identity), tests/terrain-streaming-budget.ts.
 * Public createTerrainStreamingBudget, isTerrainStreamingBudget, TerrainStreamingBudget,
 * TerrainStreamingLimits. Bytes and integer counts; one explicitly shared instance per
 * world streaming session. Fail fast on exhausted reader/read/queue limits; queued
 * chunks cancel immediately; started work retains leases until actual settlement.
 * Pending admission counts against reader/read budgets; descriptor snapshot bytes
 * are charged, not decoded JSON, crypto or caller input. Cache reservation is conservative capacity, not measured process RAM. Read charge
 * includes output and one borrowed chunk; active chunk charge covers transport result
 * and verification copy, excluding browser/crypto internals and caller-retained output.
 * No permanent eviction; range owners release reservations only after close/drain.
 * Deterministic FIFO among admitted jobs, no starvation guarantee under stalled transport.
 * Tests/terrain-streaming-budget.ts; R62–R63 register, architecture.md, CHANGELOG.md.
 * R67 terrainReviewSession.ts uses this budget for explicit player-demand candidate sessions.
 * Experimental; not authoritative production world scheduler or deployed.
 */
export interface TerrainStreamingLimits {
 readonly maxReaders:number;
 readonly maxCacheBytes:number;
 readonly maxActiveReads:number;
 readonly maxReadBytes:number;
 readonly maxActiveChunks:number;
 readonly maxQueuedChunks:number;
 readonly maxInFlightBytes:number;
}
export interface TerrainStreamingBudget {
 readonly limits:TerrainStreamingLimits;
 reserveAdmission(descriptorBytes:number):()=>void;
 reserveReader(cacheBytes:number):()=>void;
 reserveRead(bytes:number):()=>void;
 runChunk<T>(bytes:number,signal:AbortSignal,work:()=>Promise<T>):Promise<T>;
 stats():Readonly<{readers:number;reservedCacheBytes:number;activeReads:number;reservedReadBytes:number;activeChunks:number;queuedChunks:number;reservedInFlightBytes:number}>;
}
const admitted=new WeakSet<object>();
const fail=(reason:string):never=>{throw new RangeError('Terrain streaming budget: '+reason);};
const integer=(n:number,max:number,min=1)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const MiB=1024*1024;
/** Reject forged structural budget providers before attaching them to a range. */
export function isTerrainStreamingBudget(value:unknown):value is TerrainStreamingBudget{
 return typeof value==='object'&&value!==null&&admitted.has(value);
}
type Job={bytes:number;signal:AbortSignal;start:()=>void;cancel:()=>void};
/** Explicit session-wide limits; callers choose one shared budget across all admitted packs. */
export function createTerrainStreamingBudget(input:TerrainStreamingLimits):TerrainStreamingBudget{
 // Snapshot options once, then validate the exact retained limits.
 const {maxReaders,maxCacheBytes,maxActiveReads,maxReadBytes,maxActiveChunks,maxQueuedChunks,maxInFlightBytes}=input;
 if(!integer(maxReaders,128)||!integer(maxCacheBytes,512*MiB)||!integer(maxActiveReads,256)||!integer(maxReadBytes,512*MiB)||
 !integer(maxActiveChunks,64)||!integer(maxQueuedChunks,256,0)||!integer(maxInFlightBytes,128*MiB))return fail('invalid limits');
 const limits=Object.freeze({maxReaders,maxCacheBytes,maxActiveReads,maxReadBytes,maxActiveChunks,maxQueuedChunks,maxInFlightBytes});
 let readers=0,reservedCacheBytes=0,activeReads=0,reservedReadBytes=0,activeChunks=0,reservedInFlightBytes=0;
 const queue:Job[]=[];
 // Leases release exactly once even when callers close repeatedly.
 const once=(release:()=>void)=>{let live=true;return()=>{if(live){live=false;release();}};};
 const reserveReader=(bytes:number)=>{
  if(!integer(bytes,maxCacheBytes)||readers>=maxReaders||reservedCacheBytes+bytes>maxCacheBytes)return fail('reader/cache capacity exhausted');
  readers++;reservedCacheBytes+=bytes;
  return once(()=>{readers--;reservedCacheBytes-=bytes;});
 };
 const reserveRead=(bytes:number)=>{
  if(!integer(bytes,maxReadBytes)||activeReads>=maxActiveReads||reservedReadBytes+bytes>maxReadBytes)return fail('active read capacity exhausted');
  activeReads++;reservedReadBytes+=bytes;
  return once(()=>{activeReads--;reservedReadBytes-=bytes;});
 };
 // Reserve a reader slot and private descriptor snapshot before hashing. The
 // read lease accounts for the explicit snapshot, not crypto/JSON internals.
 const reserveAdmission=(bytes:number)=>{
  if(readers>=maxReaders)return fail('reader/cache capacity exhausted');
  if(!integer(bytes,MiB))return fail('invalid descriptor extent');
  const release=reserveRead(bytes);readers++;
  return once(()=>{readers--;release();});
 };
 const fits=(bytes:number)=>activeChunks<maxActiveChunks&&reservedInFlightBytes+bytes<=maxInFlightBytes;
 // FIFO prevents later jobs overtaking an already admitted job at a memory boundary.
 const drain=()=>{
  while(queue.length){
   const next=queue[0];
   if(next.signal.aborted){next.cancel();continue;}
   if(!fits(next.bytes))break;
   queue.shift();next.start();
  }
 };
 const runChunk=<T>(bytes:number,signal:AbortSignal,work:()=>Promise<T>):Promise<T>=>{
  if(!integer(bytes,maxInFlightBytes)||typeof work!=='function')return Promise.reject(new RangeError('Terrain streaming budget: invalid chunk charge'));
  if(signal.aborted)return Promise.reject(signal.reason);
  return new Promise<T>((resolve,reject)=>{
   const cancel=()=>{
    // A queued job never consumes transport or verification memory; remove it eagerly.
    const index=queue.indexOf(job);
    if(index>=0){queue.splice(index,1);signal.removeEventListener('abort',cancel);reject(signal.reason);drain();}
   };
   const start=()=>{
    signal.removeEventListener('abort',cancel);activeChunks++;reservedInFlightBytes+=bytes;
    // Charge through actual settlement, including noncooperative abandoned work.
    void Promise.resolve().then(()=>{signal.throwIfAborted();return work();}).then(
     value=>{activeChunks--;reservedInFlightBytes-=bytes;resolve(value);drain();},
     error=>{activeChunks--;reservedInFlightBytes-=bytes;reject(error);drain();});
   };
   const job:Job={bytes,signal,start,cancel};
   if(queue.length===0&&fits(bytes)){start();return;}
   if(queue.length>=maxQueuedChunks){reject(new RangeError('Terrain streaming budget: chunk queue exhausted'));return;}
   queue.push(job);signal.addEventListener('abort',cancel,{once:true});drain();
  });
 };
 const stats=()=>Object.freeze({readers,reservedCacheBytes,activeReads,reservedReadBytes,activeChunks,queuedChunks:queue.length,reservedInFlightBytes});
 const result=Object.freeze({limits,reserveAdmission,reserveReader,reserveRead,runChunk,stats});admitted.add(result);return result;
}
