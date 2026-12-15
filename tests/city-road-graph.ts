/**
 * File tests/city-road-graph.ts — archived Belize City network audit.
 * Manual engineering diagnostic via node --import tsx tests/city-road-graph.ts.
 * Depends on node:fs, ../src/world/worldRegistryTypes.ts and
 * ../src/planet/roadPathOwnership.ts. Reads the same two archived chunk packs
 * as tests/city-landing-smoke.ts. Owns a disposable undirected node graph.
 * WGS84 degree pairs at stored precision. Deterministic. No writes or exports.
 * Throws on missing source, invalid vertices or empty graph. No invented joins.
 * Disconnected groups need review for private roads, islands, grade or missing
 * data. No routing, lane direction, parcel survey or collision certification.
 * R230 implemented. See r230-audit.md and CHANGELOG.md.
 */
import fs from 'node:fs';
import type {NarcoChunkData,NarcoRoad} from '../src/world/worldRegistryTypes.ts';
import {isNonVehiclePath} from '../src/planet/roadPathOwnership.ts';

const outside=new Map<string,Set<string>>();
const ways=new Map<string,NarcoRoad>();
// Preserve full ways where the review window intersects a chunk boundary.
for(const row of [8,9]){
 const file='public/narco-world/regions/belize/chunk_packs/pack_r'+row+'_c5.json';
 const pack=JSON.parse(fs.readFileSync(file,'utf8')) as Record<string,NarcoChunkData>;
 for(const c of Object.values(pack)){
  // Retain boundary evidence from the rest of both packs without counting
  // distant roads in the city population.
  if(c.row<87||c.row>92||c.col<53||c.col>59){
   for(const r of c.roads)if(!isNonVehiclePath(r))for(const p of r.coords){
    const k=p.join(',');
    if(!outside.has(k))outside.set(k,new Set());
    outside.get(k)!.add(r.id);
   }
   continue;
  }
  for(const r of c.roads)if(!isNonVehiclePath(r)&&r.coords.length>=2)ways.set(r.id,r);
 }
}
const edges=new Map<string,Set<string>>(),owners=new Map<string,Set<string>>();
const key=(p:readonly number[])=>p.join(',');
// Source topology joins only common nodes. A geometric crossing alone
// cannot authorize a turn, particularly under an elevated road.
for(const r of ways.values()){
 let previous:string|undefined;
 for(const p of r.coords){
  if(!p.every(Number.isFinite))throw Error('Invalid coordinate '+r.id);
  const k=key(p);
  if(!edges.has(k)){edges.set(k,new Set());owners.set(k,new Set());}
  owners.get(k)!.add(r.id);
  if(previous&&previous!==k){
   edges.get(k)!.add(previous);
   edges.get(previous)!.add(k);
  }
  previous=k;
 }
}
if(!edges.size)throw Error('Empty network');
const seen=new Set<string>(),groups:string[][]=[];
// Iterative traversal handles long cross-cell ways without recursion limits.
for(const k of edges.keys()){
 if(seen.has(k))continue;
 const stack=[k],group=new Set<string>();
 while(stack.length){
  const node=stack.pop()!;
  if(seen.has(node))continue;
  seen.add(node);
  for(const id of owners.get(node)!)group.add(id);
  for(const n of edges.get(node)!)if(!seen.has(n))stack.push(n);
 }
 groups.push([...group].sort());
}
groups.sort((a,b)=>b.length-a.length);
const detached:string[]=[];
// Count both exact ends independently and retain the source position for triage.
let ends=0;
for(const road of ways.values())if(road.bridge){
 for(const p of [road.coords[0],road.coords.at(-1)!]){
  ends++;
  if(owners.get(key(p))!.size<2)detached.push(road.id+'@'+key(p));
 }
}
// Report out-of-window neighbours instead of declaring boundary failures.
const boundary=new Map<string,string[]>();
for(const id of groups.slice(1).flat()){
 const adjacent=new Set<string>();
 for(const p of ways.get(id)!.coords)for(const candidate of outside.get(key(p))??[]){
  if(!ways.has(candidate))adjacent.add(candidate);
 }
 if(adjacent.size)boundary.set(id,[...adjacent].sort());
}
console.log(JSON.stringify({boundary:Object.fromEntries(boundary),ways:ways.size,nodes:edges.size,groups:groups.length,largest:groups[0].length,ends,detached,otherGroups:groups.slice(1)}));
