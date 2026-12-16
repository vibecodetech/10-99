/**
 * File: src/pocket/pocketStudio.ts — Pocket Dimension desktop authoring UI.
 * Owns active draft, selection, undo/redo, explicit save and export workflow.
 * Does not mutate Earth, authenticate administrators or run game physics.
 * Layer: authoring UI. Depends on pocketModel.ts, pocketDatabase.ts, pocketViewport.ts,
 * pocketField.ts, ../releaseVersion.ts; consumer ../index.ts (lazy mode entry).
 * Scoped pocketStudio.css is admitted by ../../index.html, not a TS side-effect import.
 * Public mountPocketStudio(); local metric units, explicit revision and validation.
 * Browser events update one draft; saves and exports report errors, no silent reset.
 * Browser-local storage, primitive modeling only; server publishing is not implemented.
 * Knowledge: 10-99/knowledge/project_engineering_reference/artifacts/r249-pocket-dimension.md.
 * Status: R252 candidate; tests/pocket-editor-policy.ts, tests/pocket-build-wiring.mjs;
 * r252-pocket-release.md; CHANGELOG.md.
 */
import {copyWorkspace,newObject,newWorkspace,shapes,validateWorkspace,MAX_OBJECTS,
  type PocketObject,type PocketWorkspace,type Shape,type Vec3} from './pocketModel.ts';
import {PocketDatabase} from './pocketDatabase.ts';
import {PocketViewport} from './pocketViewport.ts';
import {GAME_VERSION} from '../releaseVersion.ts';
import {createFieldCommit,finiteField} from './pocketField.ts';

function el<K extends keyof HTMLElementTagNameMap>(tag:K,text?:string):HTMLElementTagNameMap[K]{
  const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;
}
function download(name:string,blob:Blob):void{
  // Blob URLs are local; revoke after the browser has accepted the download.
  const url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=name;
  document.body.append(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function filename(name:string):string{return name.replace(/[^a-zA-Z0-9_-]+/g,'_').slice(0,80)||'pocket';}

export async function mountPocketStudio():Promise<void>{
  const store=await PocketDatabase.open();
  let catalogue:Awaited<ReturnType<PocketDatabase['read']>>;
  try{catalogue=await store.read();}catch(error){store.close();throw error;}
  let busy=false;
  let draft:PocketWorkspace|null=null,selected:string|null=null,dirty=false,wireframe=false;
  let undo:PocketObject[][]=[],redo:PocketObject[][]=[];
  let undoButton:HTMLButtonElement|undefined,redoButton:HTMLButtonElement|undefined,publishButton:HTMLButtonElement|undefined;
  const shell=el('main');shell.className='pd-shell';
  const bar=el('header'),workspaces=el('aside'),viewportHost=el('section'),inspector=el('aside');
  const status=el('footer');status.setAttribute('role','status');
  viewportHost.className='pd-viewport';workspaces.className='pd-side';inspector.className='pd-side';
  const heading=el('h1','10-99 · Pocket Dimension');bar.append(heading,el('span','v'+GAME_VERSION+' · Local creative workspace'));
  shell.append(bar,workspaces,viewportHost,inspector,status);
  document.body.append(shell);
  let viewport:PocketViewport;
  // Route selection through the same exclusive action and error boundary as inspector commands.
  try{viewport=new PocketViewport(viewportHost,id=>run(()=>{selected=id;viewport.setSelection(id);renderInspector();renderWorkspaces();}));}
  catch(error){store.close();shell.remove();throw error;}

  function report(message:string):void{status.textContent=message;}
  function run(action:()=>void|Promise<void>):void{
    if(busy)return;
    try{
      const pending=action();
      // Hold exclusive UI ownership during a native transaction or file import.
      // Synchronous field commits do not remove focus or swallow the pending click.
      if(pending){busy=true;shell.inert=true;void pending.catch((error:unknown)=>report('Error: '+String(error))).finally(()=>{busy=false;shell.inert=false;});}
    }catch(error){report('Error: '+String(error));}
  }
  function button(label:string,action:()=>void|Promise<void>,disabled=false):HTMLButtonElement{
    const b=el('button',label);b.type='button';b.disabled=disabled;b.onclick=()=>run(action);return b;
  }
  function setDirty(value:boolean):void{
    dirty=value;heading.textContent='10-99 · Pocket Dimension'+(dirty?' *':'');
    // Attach the warning only while unsaved work exists; do not block normal navigation.
    if(dirty)window.addEventListener('beforeunload',warn);else window.removeEventListener('beforeunload',warn);
  }
  function warn(e:BeforeUnloadEvent):void{e.preventDefault();e.returnValue='';}
  function mayLeave():boolean{return !dirty||confirm('Discard unsaved changes? Save first to preserve them.');}
  function requireDraft():PocketWorkspace{if(!draft)throw Error('Create or open a pocket dimension first');return draft;}
  function open(w:PocketWorkspace):void{
    draft=validateWorkspace(w);selected=null;undo=[];redo=[];setDirty(false);refresh();viewport.frame();
    report('Opened '+w.name+' · revision '+w.revision);
  }
  function refresh():void{
    viewport.setObjects(draft?.objects??[],selected,wireframe);renderWorkspaces();renderInspector();
  }
  async function save():Promise<void>{
    draft=await store.save(requireDraft());setDirty(false);catalogue=await store.read();
    renderWorkspaces();renderInspector();report('Saved revision '+draft.revision);
  }
  // Validate the whole candidate before replacing state or recording history.
  function change(objects:PocketObject[],rebuildInspector=true):void{
    const current=requireDraft(),next=validateWorkspace({...current,objects});
    undo.push(current.objects);if(undo.length>50)undo.shift();redo=[];draft=next;setDirty(true);
    if(rebuildInspector)refresh();else{
      // Preserve the focused input and pending button click during a field commit.
      viewport.setObjects(next.objects,selected,wireframe);syncHistoryButtons();
      for(const b of workspaces.querySelectorAll<HTMLButtonElement>('[data-pocket-object]')){
        const object=next.objects.find(o=>o.id===b.dataset.pocketObject);if(object)b.textContent=object.name;
      }
    }
  }
  function history(reverse:boolean):void{
    const current=requireDraft(),from=reverse?undo:redo,to=reverse?redo:undo;
    const previous=from.pop();if(!previous)return;
    to.push(current.objects);draft={...current,objects:previous};
    if(!previous.some(o=>o.id===selected))selected=null;
    setDirty(true);refresh();
  }
  function replace(id:string,edit:(current:PocketObject)=>PocketObject):void{
    const objects=requireDraft().objects;
    if(!objects.some(o=>o.id===id))throw Error('Object no longer exists');
    change(objects.map(o=>o.id===id?edit(o):o),false);
  }
  function syncHistoryButtons():void{
    if(undoButton)undoButton.disabled=!undo.length;
    if(redoButton)redoButton.disabled=!redo.length;
    if(publishButton)publishButton.disabled=dirty||!draft?.objects.length;
  }
  async function create(kind:PocketWorkspace['kind']):Promise<void>{
    if(!mayLeave())return;
    const title=prompt('Pocket dimension name',kind==='asset'?'New asset':'New environment');
    if(title===null)return;
    const w=await store.save(newWorkspace(title,kind));catalogue=await store.read();open(w);
  }
  async function clone(w:PocketWorkspace):Promise<void>{
    const title=prompt('Save independent copy as',w.name+' copy');if(title===null)return;
    const saved=await store.save(copyWorkspace(w,title));catalogue=await store.read();open(saved);
  }
  function add(shape:Shape):void{
    const w=requireDraft();if(w.objects.length>=MAX_OBJECTS)throw Error('Object limit reached');
    const o=newObject(shape);selected=o.id;change([...w.objects,o]);viewport.frame();
  }
  async function publish():Promise<void>{
    const w=requireDraft();
    if(dirty)throw Error('Save the workspace first');
    const a=await store.publish(w);catalogue=await store.read();renderWorkspaces();
    report('Published local library snapshot v'+a.version+' — not deployed to Earth');
  }
  function exportProject():void{
    const w=validateWorkspace(requireDraft());
    download(filename(w.name)+'.pocket.json',new Blob([JSON.stringify(w,null,2)+'\n'],{type:'application/json'}));
    report('Exported portable editable workspace');
  }
  async function exportGlb():Promise<void>{
    const w=validateWorkspace(requireDraft());
    const data=await viewport.exportGlb(w.objects);
    download(filename(w.name)+'.glb',new Blob([data],{type:'model/gltf-binary'}));
    report('Exported GLB geometry and materials; Earth placement/collision approval still required');
  }
  async function importProject(file:File):Promise<void>{
    if(!mayLeave())return;
    if(file.size>2_000_000)throw Error('Workspace import exceeds 2 MB');
    // Recheck after asynchronous file reading; do not discard a new edit made meanwhile.
    const captured=draft,wasDirty=dirty;
    const incoming=validateWorkspace(JSON.parse(await file.text()));
    if(draft!==captured||dirty!==wasDirty)throw Error('Workspace changed during import; retry');
    const w=await store.save(copyWorkspace(incoming,incoming.name));catalogue=await store.read();open(w);
  }
  // Use text nodes for all imported names; no user-controlled markup.
  function renderWorkspaces():void{
    workspaces.replaceChildren(el('h2','Dimensions'),button('+ New asset',()=>create('asset')),
      button('+ New environment',()=>create('environment')),button('Refresh saved catalogue',async()=>{catalogue=await store.read();renderWorkspaces();report('Saved catalogue refreshed');}));
    for(const w of catalogue.workspaces){
      const b=button(w.name+' · r'+w.revision,async()=>{if(mayLeave()){catalogue=await store.read();const latest=catalogue.workspaces.find(x=>x.id===w.id);if(!latest)throw Error('Workspace deleted');open(latest);}});
      b.setAttribute('aria-pressed',String(w.id===draft?.id));workspaces.append(b);
    }
    if(draft){
      workspaces.append(el('h2','Objects · '+draft.objects.length));
      for(const o of draft.objects){
        const b=button(o.name,()=>{selected=o.id;viewport.setSelection(o.id);renderInspector();renderWorkspaces();});
        b.dataset.pocketObject=o.id;b.setAttribute('aria-pressed',String(o.id===selected));workspaces.append(b);
      }
    }
    workspaces.append(el('h2','Local asset library'));
    for(const a of catalogue.assets){
      workspaces.append(button(a.workspace.name+' · v'+a.version+' · Open copy',()=>{if(mayLeave())return clone(a.workspace);}));
    }
    const picker=el('input');picker.type='file';picker.accept='.json,application/json';picker.setAttribute('aria-label','Import pocket workspace');
    picker.onchange=()=>{const file=picker.files?.[0];if(file)run(()=>importProject(file));};
    workspaces.append(el('h2','Import workspace'),picker);
  }
  function textField(title:string,value:string,onChange:(v:string)=>void,type='text'):HTMLElement{
    const label=el('label',title),input=el('input');input.type=type;input.value=value;
    const commit=createFieldCommit(input,raw=>{const next=type==='text'?raw.trim():raw;onChange(next);return next;});
    input.onchange=()=>run(commit);label.append(input);return label;
  }
  function numericField(title:string,value:number,min:number,max:number,onChange:(v:number)=>void):HTMLElement{
    const label=el('label',title),input=el('input');input.type='number';input.value=String(value);
    input.min=String(min);input.max=String(max);input.step='any';
    // Imported high-precision metric values must not be rejected by an arbitrary UI step.
    const commit=createFieldCommit(input,raw=>{const next=finiteField(raw,min,max);onChange(next);return String(next);});
    input.onchange=()=>run(commit);
    label.append(input);return label;
  }
  function renderInspector():void{
    inspector.replaceChildren(el('h2','Inspector'));undoButton=redoButton=publishButton=undefined;
    if(!draft){inspector.append(el('p','Create or open an independent workspace.'));return;}
    undoButton=button('Undo',()=>history(true),!undo.length);redoButton=button('Redo',()=>history(false),!redo.length);
    inspector.append(el('p',draft.kind+' · Save to preserve changes'),
      textField('Workspace name',draft.name,v=>{draft=validateWorkspace({...requireDraft(),name:v});setDirty(true);syncHistoryButtons();}),
      button('Save',save),button('Save as copy',()=>clone(requireDraft())),
      undoButton,redoButton,
      button('Frame scene',()=>viewport.frame()),button(wireframe?'Solid view':'Wireframe',()=>{wireframe=!wireframe;refresh();}));
    inspector.append(el('h2','Add primitive'));
    for(const shape of shapes)inspector.append(button('+ '+shape,()=>add(shape)));
    const o=draft.objects.find(x=>x.id===selected);
    if(o){
      inspector.append(el('h2','Selected object'),textField('Name',o.name,v=>replace(o.id,current=>({...current,name:v}))),
        textField('Color',o.color,v=>replace(o.id,current=>({...current,color:v})),'color'));
      for(const [key,title,min,max] of [
        ['position','Position (m)',-100000,100000],
        ['rotation','Rotation (°)',-36000,36000],
        ['size','Dimensions (m)',0.001,10000]
      ] as const){
        for(const [i,axis] of ['X','Y','Z'].entries()){
          inspector.append(numericField(title+' '+axis,o[key][i],min,max,v=>{
            replace(o.id,current=>{const next=[...current[key]] as Vec3;next[i]=v;return {...current,[key]:next};});
          }));
        }
      }
      inspector.append(numericField('Roughness',o.roughness,0,1,v=>replace(o.id,current=>({...current,roughness:v}))),
        numericField('Metalness',o.metalness,0,1,v=>replace(o.id,current=>({...current,metalness:v}))),
        button('Duplicate',()=>{const w=requireDraft();if(w.objects.length>=MAX_OBJECTS)throw Error('Object limit reached');const current=w.objects.find(x=>x.id===o.id);if(!current)throw Error('Object no longer exists');const copy={...current,id:crypto.randomUUID(),name:current.name.slice(0,95)+' copy'};selected=copy.id;change([...w.objects,copy]);}),
        button('Delete object',()=>{selected=null;change(requireDraft().objects.filter(x=>x.id!==o.id));}));
    }
    publishButton=button('Publish local snapshot',publish,dirty||!draft.objects.length);
    inspector.append(el('h2','Export and publish'),button('Export editable JSON',exportProject),
      button('Export GLB',exportGlb,!draft.objects.length),publishButton,
      button('Delete saved dimension',async()=>{const w=requireDraft();if(!confirm('Delete saved dimension and its draft? Published snapshots are retained.'))return;
        await store.remove(w.id,w.revision);draft=null;selected=null;undo=[];redo=[];setDirty(false);catalogue=await store.read();refresh();report('Dimension deleted');}));
  }
  bar.append(button('Return to Earth title',()=>{if(mayLeave()){setDirty(false);const url=new URL(location.href);url.searchParams.delete('mode');location.assign(url.href);}}));
  // Catalogue refresh is explicit across tabs; all writes are transactionally revision-checked.
  window.addEventListener('pagehide',e=>{if(!e.persisted){viewport.dispose();store.close();window.removeEventListener('beforeunload',warn);}});
  refresh();report('Local sandbox · drag to orbit, right drag to pan, scroll to zoom, click to select. Back up important work with JSON export.');
}
