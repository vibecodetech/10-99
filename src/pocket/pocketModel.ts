/**
 * File: src/pocket/pocketModel.ts — versioned, portable creative workspace contract.
 * Owns schema admission and object creation; never renders or touches Earth/storage.
 * Layer: authoring domain. Dependencies: platform crypto for IDs; consumers
 * pocketStore.ts, pocketViewport.ts, pocketStudio.ts, tests/pocket-dimension.ts.
 * Public: workspace/object/library types, validators and constructors. Metres,
 * right-handed Y-up coordinates, Euler degrees XYZ; dimensions strictly positive.
 * Validation is deterministic; creation uses random IDs. No network or world effects.
 * Rejects malformed, nonfinite and oversized records; primitives only, no code/assets by URL.
 * Knowledge: 10-99/knowledge/project_engineering_reference/artifacts/r249-pocket-dimension.md.
 * Status: R249 candidate; tests/pocket-dimension.ts; CHANGELOG.md.
 */
export const shapes = ['box','sphere','cylinder','cone','plane'] as const;
export type Shape = typeof shapes[number];
export type Vec3 = [number,number,number];
export interface PocketObject {
  id:string; name:string; shape:Shape; position:Vec3; rotation:Vec3;
  size:Vec3; color:string; roughness:number; metalness:number;
}
export interface PocketWorkspace {
  schema:1; id:string; name:string; kind:'asset'|'environment'; revision:number;
  objects:PocketObject[];
}
export interface PocketAsset {
  id:string; sourceId:string; version:number; workspace:PocketWorkspace;
}
export const MAX_OBJECTS=500;
export const MAX_WORKSPACES=40;
export const MAX_ASSETS=80;

function record(value:unknown):Record<string,unknown>{
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Expected a record');
  return value as Record<string,unknown>;
}
// Narrow imported values before they can reach GPU allocation or persistence.
function name(value:unknown):string{
  if(typeof value!=='string'||!value.trim()||value.length>100)throw Error('Name must contain 1–100 characters');
  return value.trim();
}
function id(value:unknown):string{
  if(typeof value!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(value))throw Error('Invalid identity');
  return value;
}
function number(value:unknown,min:number,max:number):number{
  if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max)throw Error('Value outside permitted numeric range');
  return value;
}
function integer(value:unknown):number{
  const n=number(value,0,Number.MAX_SAFE_INTEGER);
  if(!Number.isSafeInteger(n))throw Error('Invalid revision');
  return n;
}
function vector(value:unknown,min:number,max:number):Vec3{
  if(!Array.isArray(value)||value.length!==3)throw Error('Expected three coordinates');
  return [number(value[0],min,max),number(value[1],min,max),number(value[2],min,max)];
}
export function validateObject(value:unknown):PocketObject{
  const v=record(value);
  if(!shapes.includes(v.shape as Shape))throw Error('Unsupported primitive');
  if(typeof v.color!=='string'||!/^#[0-9a-fA-F]{6}$/.test(v.color))throw Error('Invalid material color');
  return {id:id(v.id),name:name(v.name),shape:v.shape as Shape,
    position:vector(v.position,-100000,100000),rotation:vector(v.rotation,-36000,36000),
    size:vector(v.size,0.001,10000),color:v.color,roughness:number(v.roughness,0,1),
    metalness:number(v.metalness,0,1)};
}
export function validateWorkspace(value:unknown):PocketWorkspace{
  const v=record(value);
  if(v.schema!==1||(v.kind!=='asset'&&v.kind!=='environment'))throw Error('Unsupported workspace schema or kind');
  if(!Array.isArray(v.objects)||v.objects.length>MAX_OBJECTS)throw Error('Object count exceeds workspace limit');
  const objects=v.objects.map(validateObject);
  if(new Set(objects.map(o=>o.id)).size!==objects.length)throw Error('Duplicate object identity');
  return {schema:1,id:id(v.id),name:name(v.name),kind:v.kind,revision:integer(v.revision),objects};
}
export function validateAsset(value:unknown):PocketAsset{
  const v=record(value), workspace=validateWorkspace(v.workspace);
  const sourceId=id(v.sourceId), version=integer(v.version);
  if(sourceId!==workspace.id||version<1||!workspace.objects.length)throw Error('Invalid library snapshot');
  return {id:id(v.id),sourceId,version,workspace};
}
// New identities make importing or copying independent of an original save.
export function newWorkspace(title:string,kind:PocketWorkspace['kind']):PocketWorkspace{
  return validateWorkspace({schema:1,id:crypto.randomUUID(),name:title,kind,revision:0,objects:[]});
}
export function copyWorkspace(source:PocketWorkspace,title:string):PocketWorkspace{
  return validateWorkspace({...source,id:crypto.randomUUID(),name:title,revision:0,
    objects:source.objects.map(o=>({...o,id:crypto.randomUUID()}))});
}
export function newObject(shape:Shape):PocketObject{
  return validateObject({id:crypto.randomUUID(),name:shape[0].toUpperCase()+shape.slice(1),
    shape,position:[0,shape==='plane'?0:0.5,0],rotation:[0,0,0],
    size:shape==='plane'?[10,0.02,10]:[1,1,1],color:'#9caab8',roughness:0.7,metalness:0});
}
