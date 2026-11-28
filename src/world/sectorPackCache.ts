/**
 * File: src/world/sectorPackCache.ts
 * Purpose: bounded L3 parsed transport pack LRU, with flush-safe async dedup.
 * Responsibilities: exactly capacity completed packs, concurrent request reuse,
 * generation isolation. Non-responsibilities: network policy, record validation,
 * permanent persistence, hydrology. Layer L3 transient cache.
 * Depends on worldRegistryTypes.ts. Consumer narcoWorldRepo.ts.
 * Public: SectorPackCache. Units: pack counts. No IO except supplied loader.
 * Deterministic LRU; failed fetch propagates; stale completion returns null.
 * Tests: tests/chunk-ram-cache.ts; knowledge persistence.md; CHANGELOG.md.
 * Status: implemented, validation pending.
 */
import type {NarcoChunkData} from './worldRegistryTypes.ts';
type Pack=Record<string,NarcoChunkData>;
export class SectorPackCache{
 private readonly ready=new Map<string,Pack>();
 private readonly pending=new Map<string,Promise<Pack|null>>();
 private generation=0;
 constructor(private readonly capacity=12){
   if(!Number.isInteger(capacity)||capacity<1)throw Error('Invalid sector cache capacity');
 }
 get size(){return this.ready.size;}
 get(id:string,loader:()=>Promise<Pack|null>):Promise<Pack|null>{
   const hit=this.ready.get(id);
   // Refresh recency only on actual use.
   if(hit){this.ready.delete(id);this.ready.set(id,hit);return Promise.resolve(hit);}
   const running=this.pending.get(id);if(running)return running;
   const generation=this.generation;
   const req=Promise.resolve().then(loader).then(pack=>{
     if(generation!==this.generation)return null;
     if(pack){
       while(this.ready.size>=this.capacity){
         const first=this.ready.keys().next().value;if(first===undefined)break;this.ready.delete(first);
       }
       this.ready.set(id,pack);
     }
     return pack;
   }).finally(()=>{
     if(generation===this.generation&&this.pending.get(id)===req)this.pending.delete(id);
   });
   this.pending.set(id,req);return req;
 }
 /** Reject a corrupt transport container so a later retry can fetch fresh bytes. */
 invalidate(id:string):void{this.ready.delete(id);}
 flush():void{this.generation++;this.ready.clear();this.pending.clear();}
}
