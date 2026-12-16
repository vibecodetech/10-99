/**
 * File: src/pocket/pocketResourceIndex.ts — identity-based creative resource lifecycle.
 * Owns resource identity, change detection and release; adapter owns actual GPU objects.
 * Depends on pocketModel.ts; consumers pocketViewport.ts, tests/pocket-resource-index.ts.
 * Public PocketResourceIndex; local metres inherited from model, no Earth/cache writes.
 * Deterministic reconciliation by object ID and primitive kind; no network or timers.
 * Adapter errors propagate; caller owns recovery from GPU failure. No GPU timing claim.
 * Knowledge: 10-99/knowledge/project_engineering_reference/artifacts/r251-pocket-audit.md.
 * Status: R251 uncommitted; CHANGELOG.md (R249 baseline).
 */
import {validateObject,type PocketObject} from './pocketModel.ts';
export interface ResourceAdapter<T>{
  create(object:PocketObject,wireframe:boolean):T;
  update(resource:T,object:PocketObject,wireframe:boolean):void;
  remove(resource:T):void;
}
interface Entry<T>{resource:T;shape:PocketObject['shape'];signature:string}
export class PocketResourceIndex<T>{
  private readonly entries=new Map<string,Entry<T>>();
  constructor(private readonly adapter:ResourceAdapter<T>){}
  sync(input:readonly PocketObject[],wireframe:boolean):void{
    // Validate the whole request before allocating or releasing anything.
    const objects=input.map(validateObject),ids=new Set(objects.map(o=>o.id));
    if(ids.size!==objects.length)throw Error('Duplicate resource identity');
    for(const object of objects){
      const signature=JSON.stringify([object,wireframe]);
      const previous=this.entries.get(object.id);
      if(previous?.shape===object.shape){
        if(previous.signature!==signature){this.adapter.update(previous.resource,object,wireframe);previous.signature=signature;}
      }else{
        // Allocate the replacement before releasing the old resource.
        const resource=this.adapter.create(object,wireframe);
        if(previous)this.adapter.remove(previous.resource);
        this.entries.set(object.id,{resource,shape:object.shape,signature});
      }
    }
    // Only deleted or replaced IDs lose their geometry/material ownership.
    for(const [id,entry] of this.entries){if(!ids.has(id)){this.adapter.remove(entry.resource);this.entries.delete(id);}}
  }
  get(id:string):T|undefined{return this.entries.get(id)?.resource;}
  clear():void{
    for(const [id,entry] of this.entries){this.adapter.remove(entry.resource);this.entries.delete(id);}
  }
}
