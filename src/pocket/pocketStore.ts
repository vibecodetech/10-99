/**
 * File: src/pocket/pocketStore.ts — isolated browser-local workspace and asset library.
 * Owns versioned saves, stale-save checks, immutable library snapshots over a supplied storage port.
 * Does not write Earth, GitHub, server or runtime caches. Layer: authoring persistence.
 * Depends on pocketModel.ts and Storage contract; consumers pocketDatabase.ts,
 * tests/pocket-dimension.ts. Public PocketStore; units inherited from model.
 * Synchronous one-key writes, schema validation before commit; no background work.
 * Quota/corruption/conflict errors propagate; no automatic destructive recovery.
 * Production caller pocketDatabase.ts supplies the native transaction boundary; this core alone does not lock.
 * Knowledge: 10-99/knowledge/project_engineering_reference/artifacts/r249-pocket-dimension.md.
 * Status: R251 uncommitted transaction-local core; tests/pocket-dimension.ts; CHANGELOG.md (R249).
 */
import {MAX_ASSETS,MAX_WORKSPACES,validateAsset,validateWorkspace,
  type PocketAsset,type PocketWorkspace} from './pocketModel.ts';

const KEY='10-99.pocket.v1';
interface Catalogue {schema:1; workspaces:PocketWorkspace[]; assets:PocketAsset[]}
type StoragePort=Pick<Storage,'getItem'|'setItem'>;

export class PocketStore{
  constructor(private readonly storage:StoragePort){}
  // Never silently replace a damaged catalogue with an empty one.
  read():Catalogue{
    const raw=this.storage.getItem(KEY);
    if(raw===null)return {schema:1,workspaces:[],assets:[]};
    const v=JSON.parse(raw) as Partial<Catalogue>|null;
    if(!v||v.schema!==1||!Array.isArray(v.workspaces)||!Array.isArray(v.assets)||
      v.workspaces.length>MAX_WORKSPACES||v.assets.length>MAX_ASSETS)throw Error('Invalid pocket catalogue');
    const workspaces=v.workspaces.map(validateWorkspace),assets=v.assets.map(validateAsset);
    if(new Set(workspaces.map(w=>w.id)).size!==workspaces.length||
      new Set(assets.map(a=>a.id)).size!==assets.length||
      new Set(assets.map(a=>a.sourceId+':'+a.version)).size!==assets.length)throw Error('Duplicate saved identity');
    return {schema:1,workspaces,assets};
  }
  private write(value:Catalogue):void{
    this.storage.setItem(KEY,JSON.stringify(value));
  }
  // New workspaces start at revision zero; existing saves must match the stored revision.
  save(value:PocketWorkspace):PocketWorkspace{
    const w=validateWorkspace(value),c=this.read();
    const at=c.workspaces.findIndex(old=>old.id===w.id);
    if(at<0){
      if(w.revision!==0)throw Error('Workspace no longer exists');
      if(c.workspaces.length>=MAX_WORKSPACES)throw Error('Workspace limit reached');
    }else if(c.workspaces[at].revision!==w.revision)throw Error('Newer saved revision exists; reopen or Save as copy');
    const next=validateWorkspace({...w,revision:w.revision+1});
    if(at<0)c.workspaces.push(next);else c.workspaces[at]=next;
    this.write(c);
    return next;
  }
  remove(id:string,revision:number):void{
    const c=this.read(),at=c.workspaces.findIndex(w=>w.id===id);
    if(at<0||c.workspaces[at].revision!==revision)throw Error('Workspace changed; reopen before deleting');
    c.workspaces.splice(at,1);
    this.write(c);
  }
  // Register a frozen local snapshot only after the exact revision has been saved.
  publish(value:PocketWorkspace):PocketAsset{
    const w=validateWorkspace(value),c=this.read();
    const saved=c.workspaces.find(old=>old.id===w.id);
    if(!saved||JSON.stringify(saved)!==JSON.stringify(w))throw Error('Save current revision before publishing');
    if(!w.objects.length)throw Error('Cannot publish an empty workspace');
    if(c.assets.length>=MAX_ASSETS)throw Error('Library limit reached');
    const version=Math.max(0,...c.assets.filter(a=>a.sourceId===w.id).map(a=>a.version))+1;
    const asset=validateAsset({id:crypto.randomUUID(),sourceId:w.id,version,workspace:w});
    c.assets.push(asset);
    this.write(c);
    return asset;
  }
}
