/**
 * File: src/planet/architectureStream.ts — L3 asynchronous detail handoff.
 * Owns prepared packets and cancellable single-use workers. No scene mutation,
 * spawn selection, door pose ownership, collision publication or permanent deletion.
 * Depends on architectureDemand.ts, architectureDemandOverlap.ts, architectureAsset.ts,
 * architecture.worker.ts, architectureResultOwners.ts,
 * architectureBake.ts, ../world/narcoElevationGrid.ts, ../world/narcoHydrology.ts,
 * ../world/worldRegistryTypes.ts. Consumer narcoChunk3dManager.ts.
 * Public ArchitectureStream, ArchitecturePlan. WGS84 degrees; milliseconds.
 * Stage by exact source identity and revision. A stale response never publishes.
 * Worker failure or unavailable APIs use the same synchronous detail policy.
 * Implemented R211; R212 overlap and R213 worker admission candidates.
 * Monotonic absolute worker deadline; cancelled destination tickets detach first.
 * Tests: tests/architecture-stream.ts and architecture-worker-lifecycle.ts.
 * Knowledge r211-release-audit.md, r212-stream-overlap-audit.md,
 * r213-worker-lifecycle-audit.md, r214-release-audit.md, CHANGELOG.md.
 * R214 validates complete worker owner coverage before modifying a plan.
 * R215 adds structural packet admission through architectureResultOwners.ts.
 * Tests: tests/architecture-packet-shape.ts, tests/architecture-result-owners.ts;
 * knowledge r215-packet-shape-audit.md. R217 rechecks deadline after numeric admission;
 * tests/architecture-worker-lifecycle.ts, knowledge r217-release-audit.md.
 * R220 rejects cross-owner door pose aliasing before atomic packet merge;
 * tests/architecture-result-owners.ts, artifacts/r220-release-audit.md.
 */
import {narcoElevationGrid} from '../world/narcoElevationGrid.ts';
import {narcoHydrology} from '../world/narcoHydrology.ts';
import type {NarcoChunkData} from '../world/worldRegistryTypes.ts';
import {demandCell,detailMask,type DetailCell} from './architectureDemand.ts';
import {exceedsArchitectureOverlap} from './architectureDemandOverlap.ts';
import {matchesArchitectureOwners,hasUniqueArchitectureDoorOwners} from './architectureResultOwners.ts';
import type {ArchitecturePacket} from './architectureAsset.ts';
import type {ArchitectureJob,ArchitectureResult} from './architectureBake.ts';

export interface ArchitecturePlan{
 chunks:readonly NarcoChunkData[];revision:number;cell:DetailCell;
 masks:Map<string,string>;packets:Map<string,ArchitecturePacket>;
}
type Ticket={plan:ArchitecturePlan;cancel:()=>void;done:Promise<void>};
const WORKER_BUDGET_MS=35000;

// The source reader guarantees immutable records. A different object with the
// same ID can carry changed content and therefore must not consume old packets.
function sameSource(plan:ArchitecturePlan|undefined,chunks:readonly NarcoChunkData[],revision:number){
 return plan!==undefined&&plan.revision===revision&&plan.chunks.length===chunks.length&&
  plan.chunks.every((chunk,i)=>chunk===chunks[i]);
}
function matches(plan:ArchitecturePlan|undefined,chunks:readonly NarcoChunkData[],revision:number,cell:DetailCell){
 return plan!==undefined&&plan.cell.lat===cell.lat&&plan.cell.lon===cell.lon&&sameSource(plan,chunks,revision);
}

// Derive the selection once per demand cell, never on every render frame.
function select(chunks:readonly NarcoChunkData[],revision:number,cell:DetailCell):ArchitecturePlan{
 return {chunks:[...chunks],revision,cell,packets:new Map(),
  masks:new Map(chunks.map(chunk=>[chunk.id,detailMask(chunk,cell)]))};
}

export class ArchitectureStream{
 private active?:ArchitecturePlan;
 private destination?:Ticket;
 private moving?:Ticket;
 private ready?:ArchitecturePlan;

 // Keep destination staging separate from the prior world's live movement.
 // A request may supersede the prior destination at any worker boundary.
 async prepare(chunks:readonly NarcoChunkData[],revision:number,lat:number,lon:number):Promise<void>{
  // Detach before resolving cancellation: even an active-plan fast path
  // must invalidate the old await continuation and release its source references.
  const previous=this.destination;this.destination=undefined;
  this.ready=undefined;previous?.cancel();
  const cell=demandCell(lat,lon);
  if(matches(this.active,chunks,revision,cell))return;
  const ticket=this.start(select(chunks,revision,cell));
  this.destination=ticket;
  await ticket.done;
  if(this.destination===ticket){
   this.ready=ticket.plan;
   this.destination=undefined;
  }
 }

 // Only the manager may consume a completed plan, immediately before
 // synchronous staging. Retain old physical support until its paired replacement.
 resolve(chunks:readonly NarcoChunkData[],revision:number,lat:number,lon:number,claim:boolean):ArchitecturePlan{
  const cell=demandCell(lat,lon);
  if(claim){
   // A direct claim supersedes any still-pending destination warmup. Its
   // completion may not repopulate ready after this admission boundary.
   const pending=this.destination;this.destination=undefined;pending?.cancel();
   this.moving?.cancel();this.moving=undefined;
   if(matches(this.ready,chunks,revision,cell))this.active=this.ready;
   this.ready=undefined;
  }
  if(this.active&&matches(this.active,chunks,revision,cell)){
   // Turning back cancels the outstanding request for the abandoned cell.
   this.moving?.cancel();this.moving=undefined;return this.active;
  }
  // Newly loaded sources and explicit teleports cannot share stale packets.
  // Use the exact same building policy synchronously if a job was invalidated.
  if(claim||!this.active||!sameSource(this.active,chunks,revision)){
   this.moving?.cancel();this.moving=undefined;
   this.active=select(chunks,revision,cell);
   return this.active;
  }
  if(!matches(this.moving?.plan,chunks,revision,cell)){
   this.moving?.cancel();
   const next=select(chunks,revision,cell);
   const changed=new Map<string,string>();
   for(const [id,mask] of next.masks){
    const packet=this.active.packets.get(id);
    if(this.active.masks.get(id)!==mask)changed.set(id,mask);
    else if(packet)next.packets.set(id,packet);
   }
   // Sending no work avoids reprojecting distant buildings at empty cell crossings.
   if(!changed.size){this.moving=undefined;this.active=next;return next;}
   const ticket=this.start(next,changed);
   this.moving=ticket;
   void ticket.done.then(()=>{
    if(this.moving===ticket){this.active=next;this.moving=undefined;}
   });
  }
  // If movement outpaces the worker, use the requested selection immediately
  // before exhausting the overlap. Never delay detail indefinitely on fast travel.
  if(exceedsArchitectureOverlap(this.active.cell,lat,lon)){
   this.moving?.cancel();this.moving=undefined;
   this.active=select(chunks,revision,cell);
  }
  return this.active;
 }

 // One batch per worker keeps the elevation and water stores isolated.
 private start(plan:ArchitecturePlan,masks=plan.masks):Ticket{
  let finish!:()=>void;
  const done=new Promise<void>(resolve=>{finish=resolve;});
  let worker:Worker|undefined,timer:ReturnType<typeof setTimeout>|undefined,closed=false;
  const cancel=()=>{
   if(closed)return;
   closed=true;clearTimeout(timer);worker?.terminate();finish();
  };
  const ticket={plan,cancel,done};
  // The worker emits one packet per requested occupied owner, never for an
  // empty chunk or an unchanged owner whose previous packet is retained.
  const expected=new Set(plan.chunks.filter(chunk=>chunk.buildings.length&&masks.has(chunk.id)).map(chunk=>chunk.id));
  if(!expected.size){cancel();return ticket;}
  const failed=(error:unknown)=>{
   if(!closed)console.warn('Architecture worker unavailable, using local builder',error);
   cancel();
  };
  try{
   const start=performance.now(),deadline=start+WORKER_BUDGET_MS;
   worker=new Worker(new URL('./architecture.worker.ts',import.meta.url),{type:'module'});
   worker.onerror=e=>failed(e.message);
   worker.onmessageerror=()=>failed('Invalid architecture transfer');
   worker.onmessage=(e:MessageEvent<{error?:string;result?:ArchitectureResult}>)=>{
    if(closed)return;
    // A queued reply can run before an overdue timer after main-thread stalls.
    // Use the monotonic deadline, not timer dispatch order, for packet admission.
    if(performance.now()>=deadline){failed('Architecture worker deadline');return;}
    const result=e.data?.result;
    if(!result||!matchesArchitectureOwners(expected,result.packets)){failed(e.data?.error??'Invalid architecture result owners or packet shape');return;}
    // Retained owners are part of the proposed plan. Reject a shared door
    // state key before any incoming owner can overwrite or alias it.
    if(!hasUniqueArchitectureDoorOwners(plan.packets,result.packets)){failed('Duplicate architecture door pose owner');return;}
    // Numeric and ownership validation traverse packet data; admission must still be
    // within the original deadline after that work.
    if(performance.now()>=deadline){failed('Architecture worker deadline');return;}
    // Admit the complete batch atomically; invalid batches leave retained
    // packets untouched and missing detail uses the existing local builder.
    for(const [id,packet] of result.packets)plan.packets.set(id,packet);
    console.info('ARCHITECTURE_READY',JSON.stringify({ms:performance.now()-start,
     chunks:result.packets.size,hits:result.hits,archives:result.archives,writes:result.writes}));
    cancel();
   };
   const job:ArchitectureJob={chunks:plan.chunks,masks,grids:narcoElevationGrid.constructionInputs(),
    water:narcoHydrology.constructionInputs()};
   // Worker initialization and source snapshot preparation share the budget.
   // Posting may synchronously clone large inputs; reply admission still checks
   // the same deadline if the clone blocks timer dispatch.
   const remaining=deadline-performance.now();
   if(remaining<=0){failed('Architecture worker deadline');return ticket;}
   timer=setTimeout(()=>failed('Architecture worker deadline'),Math.ceil(remaining));
   worker.postMessage(job);
  }catch(error){failed(error);}
  return ticket;
 }

 // RAM retirement does not touch durable packets.
 clear():void{
  this.destination?.cancel();this.moving?.cancel();
  this.active=undefined;this.ready=undefined;this.destination=undefined;this.moving=undefined;
 }
}
