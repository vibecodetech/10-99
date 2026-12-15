/**
 * File: src/planet/architectureStream.ts — L3 asynchronous detail handoff.
 * Owns prepared packets and cancellable single-use workers. No scene mutation,
 * spawn selection, door pose ownership, collision publication or permanent deletion.
 * Depends on architectureDemand.ts, architectureAsset.ts, architecture.worker.ts,
 * architectureBake.ts, ../world/narcoElevationGrid.ts, ../world/narcoHydrology.ts,
 * ../world/worldRegistryTypes.ts. Consumer narcoChunk3dManager.ts.
 * Public ArchitectureStream, ArchitecturePlan. WGS84 degrees; milliseconds.
 * Stage by exact source identity and revision. A stale response never publishes.
 * Worker failure or unavailable APIs use the same synchronous detail policy.
 * Implemented R211; R212 candidate fixes periodic longitude overlap.
 * tests/architecture-stream.ts, r211-release-audit.md,
 * r212-architecture-seam-audit.md, CHANGELOG.md (next release pending).
 */
import {narcoElevationGrid} from '../world/narcoElevationGrid.ts';
import {narcoHydrology} from '../world/narcoHydrology.ts';
import type {NarcoChunkData} from '../world/worldRegistryTypes.ts';
import {demandCell,detailMask,architectureLongitudeOffset,type DetailCell} from './architectureDemand.ts';
import type {ArchitecturePacket} from './architectureAsset.ts';
import type {ArchitectureJob,ArchitectureResult} from './architectureBake.ts';

export interface ArchitecturePlan{
 chunks:readonly NarcoChunkData[];revision:number;cell:DetailCell;
 masks:Map<string,string>;packets:Map<string,ArchitecturePacket>;
}
type Ticket={plan:ArchitecturePlan;cancel:()=>void;done:Promise<void>};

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
  this.destination?.cancel();
  this.ready=undefined;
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
  // before exhausting the overlap. Wrap longitude at the antimeridian so a
  // nearby cell across the seam does not cancel valid background construction.
  // Never delay detail indefinitely on fast travel.
  if(Math.abs(this.active.cell.lat-lat)>.0024||Math.abs(architectureLongitudeOffset(lon,this.active.cell.lon))>.0024){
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
  if(!plan.chunks.some(chunk=>chunk.buildings.length&&masks.has(chunk.id))){cancel();return ticket;}
  const failed=(error:unknown)=>{
   if(!closed)console.warn('Architecture worker unavailable, using local builder',error);
   cancel();
  };
  try{
   const start=performance.now();
   worker=new Worker(new URL('./architecture.worker.ts',import.meta.url),{type:'module'});
   worker.onerror=e=>failed(e.message);
   worker.onmessageerror=()=>failed('Invalid architecture transfer');
   worker.onmessage=(e:MessageEvent<{error?:string;result?:ArchitectureResult}>)=>{
    if(closed)return;
    const result=e.data?.result;
    if(!result||!(result.packets instanceof Map)){failed(e.data?.error??'Invalid architecture result');return;}
    for(const [id,packet] of result.packets)plan.packets.set(id,packet);
    console.info('ARCHITECTURE_READY',JSON.stringify({ms:performance.now()-start,
     chunks:result.packets.size,hits:result.hits,archives:result.archives,writes:result.writes}));
    cancel();
   };
   timer=setTimeout(()=>failed('Architecture worker deadline'),35000);
   const job:ArchitectureJob={chunks:plan.chunks,masks,grids:narcoElevationGrid.constructionInputs(),
    water:narcoHydrology.constructionInputs()};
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
