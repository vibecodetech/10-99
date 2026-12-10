/**
 * File: src/world/chunkRamCache.ts
 * Purpose: bounded, generation-safe L3 chunk residency and request deduplication.
 * Responsibilities: demand set, in-flight identity, LRU eviction, cooldown,
 * read-only lookup, explicit failure diagnostics, flush isolation.
 * Non-responsibilities: network, IndexedDB, checksums, hydrology, GPU ownership.
 * Layer L3; owns transient records and requests, never permanent world data.
 * Depends on worldRegistryTypes.ts, streaming/workLeasePool.ts, streaming/residentVictim.ts. Consumer: narcoWorldRepo.ts.
 * Public: ChunkRamCache; ChunkLoadResult; ChunkLoadFailure.
 * Units: monotonic milliseconds, chunk counts. Deterministic for injected clock.
 * Invariants: at most capacity records; never evict demanded or reserved ready chunks;
 * Reservations protect pending destination preparation without activating GPU or changing demand.
 * Consumer spawnPreparation.ts via narcoWorldRepo.ts; R99 streaming/chunkInspectionView.ts
 * reads peek/hasPending/getWorkStats and canAdmitWithRetention without mutation.
 * Optional retention applies only to that admission, never to required loads;
 * CHANGELOG.md v0.1.18-alpha; R99.
 * old generation cannot publish, remove newer requests or set failure status.
 * Failure: capacity or cooldown returns null; loader failure recorded and reported.
 * R97: outstanding work retains admission through actual settlement across flush;
 * bounded independently of the resident map. Admission denial returns null, with
 * observable work statistics; no byte-level memory claim.
 * R105: stageDemand reserves both neighborhoods without changing active demand;
 * generation and demand revision prevent superseded stage publication. Commit
 * transfers protection only after successful physical staging (narcoChunk3dManager).
 * Limits: outstanding external IO can finish after flush, but cannot publish.
 * Tests: tests/chunk-ram-cache.ts, tests/world-streaming-leases.ts; knowledge persistence.md; CHANGELOG.md.
 * R106: recheck generation after synchronous publication/readiness callbacks;
 * observer failures are logged without deleting verified records.
 * R107: source failure retains its original null/cooldown contract even when
 * failure reporting itself throws; callback errors remain explicit diagnostics.
 * Status: implemented, exact-build validation pending.
 */
import {WorkLeasePool,type WorkLeaseStats} from './streaming/workLeasePool.ts';
import {selectResidentVictim} from './streaming/residentVictim.ts';
import type {ChunkRuntimeRecord,NarcoChunkData} from './worldRegistryTypes.ts';
export type ChunkLoadResult={data:NarcoChunkData;source:'indexeddb'|'narco-repo'};
export type ChunkLoadFailure={id:string;message:string;retryAtMs:number};

/** One-use synchronous RAM demand transaction; release without commit preserves old demand. */
export interface ChunkDemandStage {
 readonly commit:()=>void;
 readonly release:()=>void;
}

export class ChunkRamCache {
 private readonly records=new Map<string,ChunkRuntimeRecord>();
 private readonly requests=new Map<string,Promise<NarcoChunkData|null>>();
 private readonly failures=new Map<string,ChunkLoadFailure>();
 private demand=new Set<string>();
 private readonly reservations=new Map<symbol,Set<string>>();
 private generation=0;
 private demandRevision=0;
 private readonly work:WorkLeasePool;
 constructor(private readonly capacity=36,private readonly retryMs=3000,
  private readonly now:()=>number=()=>performance.now()){
   if(!Number.isSafeInteger(capacity)||capacity<1||!Number.isFinite(retryMs)||retryMs<0)throw Error('Invalid chunk cache policy');
   this.work=new WorkLeasePool(capacity);
 }
 get size(){return this.records.size;}
 getWorkStats():WorkLeaseStats{return this.work.stats();}
 values(){return this.records.values();}
 keys(){return this.records.keys();}
 getFailure(id:string):ChunkLoadFailure|undefined{return this.failures.get(id);}
 // Inspection must not refresh LRU or change the active neighborhood.
 peek(id:string):NarcoChunkData|null{return this.records.get(id)?.data??null;}
 /** Deduplication inspection: no recency, generation or demand mutation. */
 hasPending(id:string):boolean{return this.requests.has(id);}
 setDemand(ids:readonly string[]):void{
   if(this.protectedIds(ids).size>this.capacity)throw Error('Chunk demand plus reservation exceeds residency capacity');
   this.demand=new Set(ids);
   this.demandRevision++;
   for(const rec of this.records.values()){
     if(rec.data){rec.memoryState=this.demand.has(rec.id)?'ACTIVE':'INACTIVE';if(this.demand.has(rec.id))rec.lastUsedMs=this.now();}
   }
 }
 /** Pin candidate records without changing the published actor's protection.
  * A competing demand publication or cache flush invalidates this stage. */
 stageDemand(ids:readonly string[]):ChunkDemandStage{
   const requested=[...new Set(ids)],generation=this.generation,revision=this.demandRevision;
   const retire=this.reserve(requested);
   let open=true;
   // Abandoning staging never restores a stale snapshot over newer demand.
   const release=()=>{if(open){open=false;retire();}};
   const commit=()=>{
     if(!open)throw Error('Chunk demand stage already retired');
     try{
       if(generation!==this.generation||revision!==this.demandRevision)throw Error('Chunk demand stage superseded');
       // Admission was reserved before expensive work; no eviction at publication.
       this.setDemand(requested);
     }finally{release();}
   };
   return {commit,release};
 }
 /** Reserve destination data without making it visible or changing active demand.
  * Leases are independent of render focus and are released explicitly. */
 reserve(ids:readonly string[]):()=>void{
   if(this.protectedIds([...this.demand,...ids]).size>this.capacity)throw Error('Chunk reservation exceeds residency capacity');
   const token=Symbol('destination reservation');this.reservations.set(token,new Set(ids));
   return ()=>{this.reservations.delete(token);};
 }
 private protectedIds(ids:Iterable<string>=this.demand):Set<string>{
   const result=new Set(ids);
   for(const reserved of this.reservations.values())for(const id of reserved)result.add(id);
   return result;
 }
 /** Only completed records outside required and request-local retention may retire. */
 private evictionCandidate(retained?:ReadonlySet<string>):ChunkRuntimeRecord|null{
   const protectedIds=this.protectedIds();
   return selectResidentVictim(this.records.values(),r=>r.data!==null&&!protectedIds.has(r.id)&&!retained?.has(r.id),r=>r.lastUsedMs,r=>r.id);
 }
 /** Read-only pressure check for optional views, not a persistent pin or lease. */
 canAdmitWithRetention(retained:ReadonlySet<string>):boolean{
   return this.records.size<this.capacity||this.evictionCandidate(retained)!==null;
 }
 private makeRoom(retained?:ReadonlySet<string>):boolean{
   if(this.records.size<this.capacity)return true;
   // Keep required demand, reservations and the admitting view's ready footprint.
   // Required loads pass no view retention and can still retire map-only data.
   const victim=this.evictionCandidate(retained);
   if(!victim)return false;
   victim.memoryState='UNLOADING';this.records.delete(victim.id);return true;
 }
 load(id:string,loader:(isCurrent:()=>boolean)=>Promise<ChunkLoadResult>,
  publish:(data:NarcoChunkData)=>void,onFailure:(failure:ChunkLoadFailure)=>void,onReady:()=>void=()=>{},retainedDuringAdmission?:ReadonlySet<string>):Promise<NarcoChunkData|null>{
   const rec=this.records.get(id);
   if(rec?.data){rec.lastUsedMs=this.now();return Promise.resolve(rec.data);}
   const pending=this.requests.get(id);if(pending)return pending;
   const failure=this.failures.get(id);
   if(failure&&this.now()<failure.retryAtMs)return Promise.resolve(null);
   // Bound failure metadata, including failures from old neighborhoods.
   for(const [key,value] of this.failures)if(value.retryAtMs<=this.now())this.failures.delete(key);
   // Charge before evicting any ready entry. A flush must not create free IO slots.
   const releaseWork=this.work.tryAcquire();
   if(!releaseWork)return Promise.resolve(null);
   if(!this.makeRoom(retainedDuringAdmission)){releaseWork();return Promise.resolve(null);}
   const generation=this.generation;
   const record:ChunkRuntimeRecord={id,memoryState:'LOADING',data:null,lastUsedMs:this.now(),source:'none'};
   this.records.set(id,record);
   const current=()=>generation===this.generation&&this.records.get(id)===record;
   // Start in a microtask so even synchronous loader exceptions cannot race
   // registration of the in-flight promise.
   const request=Promise.resolve().then(()=>{
     // If flushed before dispatch, do not start an obsolete read at all.
     if(!current())return null;
     return loader(current);
   }).then(result=>{
     if(!current()||result===null)return null;
     if(result.data.id!==id)throw Error('Chunk identity mismatch: '+id);
     publish(result.data);
     // A synchronous publication callback may retire this request generation.
     if(!current())return null;
     record.data=result.data;record.source=result.source;record.lastUsedMs=this.now();
     record.memoryState=this.demand.has(id)?'ACTIVE':'INACTIVE';
     this.failures.delete(id);
     // Readiness observers are diagnostic; a throwing observer must not delete
     // an otherwise verified ready record. A flush still invalidates the result.
     try{onReady();}catch(error){console.error('Chunk readiness observer failed',id,error);}
     return current()?result.data:null;
   }).catch((error:unknown)=>{
     if(!current())return null;
     this.records.delete(id);
     const value={id,message:error instanceof Error?error.message:String(error),retryAtMs:this.now()+this.retryMs};
     // Bound negative cache without discarding any ready world record.
     if(this.failures.size>=this.capacity&&!this.failures.has(id)){
       const first=this.failures.keys().next().value;if(first!==undefined)this.failures.delete(first);
     }
     this.failures.set(id,value);
     // Keep the public null/cooldown contract: callers may fire-and-forget
     // required prefetches. Diagnostic observers must not create rejections.
     try{onFailure(value);}catch(observerError){console.error('Chunk failure observer failed',id,observerError);}
     return null;
   }).finally(()=>{
     // Abandoned or failed reads are charged until this settlement, not flush.
     releaseWork();
     if(generation===this.generation&&this.requests.get(id)===request)this.requests.delete(id);
   });
   this.requests.set(id,request);
   return request;
 }
 flush():number{
   const count=this.records.size;
   this.generation++;this.records.clear();this.requests.clear();this.failures.clear();this.demand.clear();this.reservations.clear();
   return count;
 }
}
