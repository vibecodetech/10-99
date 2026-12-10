/**
 * File: src/world/streaming/chunkInspectionView.ts — optional warm map demand.
 * Purpose: preserve actor/destination residency when map cameras pan elsewhere.
 * Responsibilities: collect already-ready chunks; opportunistic bounded prefetch;
 * leave explicitly configured read headroom for required loads; count deferrals.
 * Non-responsibilities: active demand, destination reservations, geometry,
 * transport, geographical addressing, bytes, mandatory admission or L2 mutation.
 * Layer L3; owns optional admission leases only. Depends on ../chunkRamCache.ts
 * read-only methods, ../worldRegistryTypes.ts, ./workLeasePool.ts. Consumer:
 * ../narcoWorldRepo.ts getInspectionChunksAround; via ui/internalMapRenderer.ts.
 * Exports ChunkInspectionView, InspectionWorkStats. Units: operation counts.
 * Contracts: never invoke setDemand; ready and already-pending IDs consume no
 * optional lease; check required headroom and request-local retention before dispatch; release only on
 * settlement. No backlog. Unavailable fine map details fall back to overview.
 * Deterministic for supplied IDs/clock/settlement order. No external IO directly.
 * Failure: optional loader rejection logged and charged lease released. Headroom
 * is a policy count, not a guarantee against stalled required reads or GPU/RAM cost.
 * Tests tests/chunk-inspection-demand.ts; knowledge hierarchical-world-streaming.md,
 * persistence.md; GOV-005; CHANGELOG R99. Status: candidate, browser map unverified.
 */
import type {ChunkRamCache} from '../chunkRamCache.ts';
import type {NarcoChunkData} from '../worldRegistryTypes.ts';
import {WorkLeasePool,type WorkLeaseStats} from './workLeasePool.ts';
export interface InspectionWorkStats extends WorkLeaseStats {
 readonly headroomDeferred:number;
 readonly residencyDeferred:number;
}
type CacheView=Pick<ChunkRamCache,'peek'|'hasPending'|'getWorkStats'|'canAdmitWithRetention'>;
export class ChunkInspectionView {
 private readonly work:WorkLeasePool;
 private headroomDeferred=0;
 private residencyDeferred=0;
 constructor(private readonly cache:CacheView,limit:number,private readonly requiredHeadroom:number){
  this.work=new WorkLeasePool(limit);
  if(!Number.isSafeInteger(requiredHeadroom)||requiredHeadroom<1||requiredHeadroom>=cache.getWorkStats().capacity)throw new RangeError('Invalid required chunk read headroom');
 }
 getWorkStats():InspectionWorkStats{return Object.freeze({...this.work.stats(),headroomDeferred:this.headroomDeferred,residencyDeferred:this.residencyDeferred});}
 /** Inspect warm records in caller order; no active or reserved demand is changed. */
 collect(ids:readonly string[],load:(id:string,retained:ReadonlySet<string>)=>Promise<NarcoChunkData|null>):NarcoChunkData[]{
  const ready:NarcoChunkData[]=[];
  const retained=new Set(ids);
  for(const id of retained){
   // Reading existing detail never requires another lease or changes residency.
   const data=this.cache.peek(id);
   if(data){ready.push(data);continue;}
   if(this.cache.hasPending(id))continue;
   const {capacity,outstanding}=this.cache.getWorkStats();
   // Inspection is optional. Leave room for actor/destination work, even if
   // the optional pool could otherwise admit this missing map record.
   if(capacity-outstanding<=this.requiredHeadroom){
    this.headroomDeferred=Math.min(Number.MAX_SAFE_INTEGER,this.headroomDeferred+1);continue;
   }
   // Never trade one ready map record for another in this same footprint.
   // Retention is scoped to optional admission, not a required-actor pin.
   if(!this.cache.canAdmitWithRetention(retained)){
    this.residencyDeferred=Math.min(Number.MAX_SAFE_INTEGER,this.residencyDeferred+1);continue;
   }
   const release=this.work.tryAcquire();
   if(!release)continue;
   try{
    // The supplied repository load registers its read synchronously. Charge
    // the optional lease through settlement, including invalidation/flush.
    void load(id,retained).catch(error=>console.error('Map chunk prefetch failed',id,error)).finally(release);
   }catch(error){release();console.error('Map chunk prefetch dispatch failed',id,error);}
  }
  return ready;
 }
}
