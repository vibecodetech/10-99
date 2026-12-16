/**
 * File: src/pocket/pocketDatabase.ts — native transaction boundary for creative persistence.
 * Owns IndexedDB connection, one-record transactions and non-destructive legacy migration.
 * Depends on pocketStore.ts and browser IndexedDB; consumers pocketStudio.ts and
 * tests/browser/pocket_database_smoke.py. Does not own Earth, server storage or UI state.
 * Public PocketDatabase.open/read/save/remove/publish/saveIndividual/close; metres via pocketModel.ts.
 * Transactions resolve only on completion; errors abort. Legacy source retained, never rewritten.
 * Browser-local data remains subject to eviction; no cloud backup or authentication.
 * Knowledge: 10-99/knowledge/project_engineering_reference/artifacts/r251-pocket-audit.md.
 * Status: R256 implemented; CHANGELOG.md (R249 baseline).
 * R256 implemented. saveIndividual combines save and publish in one transaction.
 * Tests: tests/pocket-botany.ts, tests/foliage-stage-transaction.ts. ADR and map: artifacts/r256.md, CHANGELOG.md.
 */
import {PocketStore} from './pocketStore.ts';
import type {PocketWorkspace,PocketAsset} from './pocketModel.ts';
const DB='10-99-pocket';
const TABLE='catalogue';
const KEY='current';
const LEGACY='10-99.pocket.v1';

export class PocketDatabase{
  private constructor(private readonly db:IDBDatabase){
    // Do not keep another tab's schema upgrade blocked by a stale connection.
    db.onversionchange=()=>db.close();
  }
  static async open(factory:IDBFactory=indexedDB,legacy:()=>string|null=()=>localStorage.getItem(LEGACY)):Promise<PocketDatabase>{
    const db=await new Promise<IDBDatabase>((resolve,reject)=>{
      const request=factory.open(DB,1);let blocked=false;
      request.onupgradeneeded=()=>{request.result.createObjectStore(TABLE);};
      request.onblocked=()=>{blocked=true;reject(Error('Creative database upgrade blocked by another tab'));};
      request.onerror=()=>reject(request.error??Error('Creative database open failed'));
      request.onsuccess=()=>{if(blocked)request.result.close();else resolve(request.result);};
    });
    const store=new PocketDatabase(db);
    // Serialize first-run migration with all other writes; never replace an existing catalogue.
    try{await store.transaction('readwrite',core=>core.read(),legacy);return store;}
    catch(error){store.close();throw error;}
  }
  private transaction<T>(mode:IDBTransactionMode,operation:(core:PocketStore)=>T,initialize?:()=>string|null):Promise<T>{
    return new Promise((resolve,reject)=>{
      const tx=this.db.transaction(TABLE,mode),table=tx.objectStore(TABLE);
      let result:T;let failure:unknown;let completedOperation=false;
      tx.oncomplete=()=>{if(completedOperation)resolve(result);else reject(Error('Creative transaction completed without a result'));};
      tx.onabort=()=>reject(failure??tx.error??Error('Creative transaction aborted'));
      const get=table.get(KEY);
      get.onsuccess=()=>{
        try{
          // PocketStore owns schema/revision rules. Its storage port is transaction-local only.
          const missing=get.result===undefined;
          if(missing&&!initialize)throw Error('Creative catalogue missing; recovery required');
          let raw:unknown=missing?initialize!():get.result;
          if(raw===null&&missing)raw=JSON.stringify({schema:1,workspaces:[],assets:[]});
          if(typeof raw!=='string')throw Error('Invalid creative catalogue bytes');
          let bytes:string=raw;let changed=missing;
          const core=new PocketStore({getItem:()=>bytes,setItem:(_key,value)=>{bytes=value;changed=true;}});
          result=operation(core);
          // Keep get/put in the same active transaction; no await inside the callback.
          if(changed){if(mode!=='readwrite')throw Error('Read-only creative transaction attempted a write');table.put(bytes,KEY);}
          completedOperation=true;
        }catch(error){failure=error;tx.abort();}
      };
    });
  }
  read(){return this.transaction('readonly',core=>core.read());}
  save(value:PocketWorkspace):Promise<PocketWorkspace>{return this.transaction('readwrite',core=>core.save(value));}
  remove(id:string,revision:number):Promise<void>{return this.transaction('readwrite',core=>core.remove(id,revision));}
  publish(value:PocketWorkspace):Promise<PocketAsset>{return this.transaction('readwrite',core=>core.publish(value));}
  // Roll back both writes if either catalogue limit is reached during extraction.
  saveIndividual(value:PocketWorkspace):Promise<PocketAsset>{
    if(value.kind!=='asset'||value.objects.length!==1)throw Error('One asset required');
    return this.transaction('readwrite',core=>core.publish(core.save(value)));
  }
  close():void{this.db.close();}
}
