/**
 * File: src/world/sectorPackCache.ts
 * Purpose: bounded L3 parsed transport pack LRU, with flush-safe async dedup.
 * Responsibilities: exactly capacity completed packs, concurrent request reuse,
 * generation and request identity isolation. Non-responsibilities: network policy, record validation,
 * permanent persistence, hydrology. Layer L3 transient cache.
 * Depends on worldRegistryTypes.ts, streaming/workLeasePool.ts. Consumer narcoWorldRepo.ts.
 * Public: SectorPackCache. Units: pack counts. No IO except supplied loader.
 * Deterministic LRU; current failed fetch propagates; stale success/failure returns null.
 * R97: independent pending-work cap survives flush; denied admission returns null
 * for the repository's existing individual-chunk fallback. Counts are not bytes.
 * R98 invalidation retires pending identity without releasing unfinished work;
 * conditional invalidation protects newer pack identities from delayed integrity checks.
 * Tests: tests/chunk-ram-cache.ts, tests/world-streaming-leases.ts, tests/sector-pack-invalidation.ts; knowledge persistence.md; CHANGELOG.md.
 * Status: implemented, validation pending.
 */
import {WorkLeasePool,type WorkLeaseStats} from './streaming/workLeasePool.ts';
import type {NarcoChunkData} from './worldRegistryTypes.ts';
type Pack=Record<string,NarcoChunkData>;
export class SectorPackCache{
 private readonly ready=new Map<string,Pack>();
 private readonly pending=new Map<string,Promise<Pack|null>>();
 private generation=0;
 private readonly work:WorkLeasePool;
 constructor(private readonly capacity=12){
   this.work=new WorkLeasePool(capacity);
 }
 get size(){return this.ready.size;}
 getWorkStats():WorkLeaseStats{return this.work.stats();}
 get(id:string,loader:()=>Promise<Pack|null>):Promise<Pack|null>{
   const hit=this.ready.get(id);
   // Refresh recency only on actual use.
   if(hit){this.ready.delete(id);this.ready.set(id,hit);return Promise.resolve(hit);}
   const running=this.pending.get(id);if(running)return running;
   // Pack work has its own pool because a chunk load may await a pack read.
   // A shared nested semaphore could deadlock at saturation.
   const releaseWork=this.work.tryAcquire();
   if(!releaseWork)return Promise.resolve(null);
   const generation=this.generation;
   const current=()=>generation===this.generation&&this.pending.get(id)===req;
   const req:Promise<Pack|null>=Promise.resolve().then(()=>current()?loader():null).then(pack=>{
     if(!current())return null;
     if(pack){
       while(this.ready.size>=this.capacity){
         const first=this.ready.keys().next().value;if(first===undefined)break;this.ready.delete(first);
       }
       this.ready.set(id,pack);
     }
     return pack;
   }).catch((error:unknown)=>{
     // Retired operations cannot publish errors into a newer request lifecycle.
     if(!current())return null;
     throw error;
   }).finally(()=>{
     // Keep stale generation work charged until the loader really finishes.
     releaseWork();
     if(current())this.pending.delete(id);
   });
   this.pending.set(id,req);return req;
 }
 /** Reject a corrupt transport container so a later retry can fetch fresh bytes. */
 invalidate(id:string,expected?:Pack):void{
   // A delayed verifier may only withdraw the exact ready pack it inspected.
   // An unconditional owner invalidation also retires the current pending identity.
   if(expected!==undefined){if(this.ready.get(id)===expected)this.ready.delete(id);return;}
   // Invalidate only this identity, not unrelated ready or pending packs.
   // The old promise retains its work lease until the loader settles.
   this.ready.delete(id);this.pending.delete(id);
 }
 flush():void{this.generation++;this.ready.clear();this.pending.clear();}
}
