/**
 * File tests/city-frontage-review.ts — building and canal source triage.
 * Manual engineering diagnostic via node --import tsx tests/city-frontage-review.ts.
 * Depends on node:fs, ../src/world/worldRegistryTypes.ts and imports below.
 * Owns disposable local geometry, no exports or mutations. WGS84 to east/south
 * metres. Deterministic. Missing packs, non-finite bounds or empty scans fail.
 * Includes contact. Source widths and footprints are provisional. No ownership,
 * parcel survey, structural bearing or rendered collision inference.
 * R232 compares exposed effective strips with source contacts. See r232-audit.md. See r230-audit.md, CHANGELOG.md, city-landing-smoke.ts.
 */
import rows from '../src/world/canalConstraints.json';
import {reconstructWaterway} from '../src/world/reconstructionCorrections.ts';
import {isSubsurfaceWaterway} from '../src/world/subsurfaceWaterwayPolicy.ts';
import {resolveWaterwayDimensions} from '../src/world/waterwayDimensions.ts';
import fs from 'node:fs';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
import {FiniteBoundsIndex} from '../src/planet/finiteBoundsIndex.ts';
import {polygonBounds} from '../src/planet/medianPolygonBudget.ts';
import {hasStoreyFootprintConflict} from '../src/planet/buildingFootprintConflict.ts';
import {isNonVehiclePath} from '../src/planet/roadPathOwnership.ts';
import {permitsGroundCorridorEvidence} from '../src/planet/roadProvisionalWidthEvidence.ts';
import {getEffectiveRoadWidth} from '../src/planet/roadDimensionPolicy.ts';

const groups=new Map<string,Set<string>>();
const ids=new Set<string>();
// Deduplicate complete source ways and include adjacent cell footprints.
const chunks:NarcoChunkData[]=[];
for(const row of [8,9]){
 const path='public/narco-world/regions/belize/chunk_packs/pack_r'+row+'_c5.json';
 const pack=JSON.parse(fs.readFileSync(path,'utf8')) as Record<string,NarcoChunkData>;
 for(const c of Object.values(pack))if(c.row>=87&&c.row<=92&&c.col>=53&&c.col<=59)chunks.push(c);
}
const mx=111320*Math.cos(17.5*Math.PI/180);
const local=([a,b]:[number,number])=>({e:(b+88.2)*mx,s:(17.5-a)*111132});
const bounds=(ring:{e:number;s:number}[])=>polygonBounds(ring.map(p=>({x:p.e,z:p.s})));
const buildings=new FiniteBoundsIndex(chunks.flatMap(c=>c.buildings.map(b=>{
 const ring=b.footprint.map(local);
 return {...bounds(ring),id:b.id,ring};
})));
// Test finite strips, avoiding the false positives of a bounding-box-only test.
function scan(id:string,coords:[number,number][],radius:number,category:string){
 if(!groups.has(category))groups.set(category,new Set());
 const affected=groups.get(category)!;
 for(let i=1;i<coords.length;i++){
  const a=local(coords[i-1]),b=local(coords[i]),length=Math.hypot(b.e-a.e,b.s-a.s);
  if(length<.05)continue;
  const dx=(a.s-b.s)*radius/length,dz=(b.e-a.e)*radius/length;
  const side=(p:typeof a,k:number)=>({e:p.e+k*dx,s:p.s+k*dz});
  const ring=[side(a,1),side(a,-1),side(b,-1),side(b,1)];
  for(const bld of buildings.query(bounds(ring))){
   if(hasStoreyFootprintConflict(ring,[bld.ring]))affected.add(id+'/'+bld.id);
  }
 }
}
for(const c of chunks){
 for(const r of c.roads){
  if(ids.has(r.id)||!permitsGroundCorridorEvidence(r))continue;
  ids.add(r.id);
  // Use a thin centre band to distinguish severe conflicts from edge contacts.
  if(isNonVehiclePath(r))scan(r.id,r.coords,getEffectiveRoadWidth(r)/2,'path');
  else{
   scan(r.id,r.coords,getEffectiveRoadWidth(r)/2,'road');
   scan(r.id,r.coords,.01,'roadCentre');
  }
 }
 for(const w of c.waterways){
  if(w.kind!=='canal'||ids.has(w.id))continue;
  ids.add(w.id);
  scan(w.id,w.coords,w.width/2,'canal');
  // Compare like-for-like surface strips, excluding known covered culverts.
  const resolved=reconstructWaterway(w);
  if(isSubsurfaceWaterway(resolved))continue;
  scan(w.id,resolved.coords,resolveWaterwayDimensions(resolved).halfW,'exposed');
  scan(w.id,resolved.coords,rows.some(row=>row.id===resolved.id)&&resolved!==w?7:resolveWaterwayDimensions(resolved).halfW,'legacyExposed');
 }
}
if(groups.size!==6)throw Error('Incomplete source review');
for(const [category,hits] of groups)console.log(JSON.stringify({category,count:hits.size,pairs:[...hits].sort()}));
