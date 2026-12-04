/**
 * File: tests/building-entry-admission-native.ts — native inferred/mapped entry.
 * Purpose: exercise actual chunk construction, not merely an isolated policy.
 * Responsibilities: valid direct threshold, blocking neighboring footprint,
 * alternate inferred route and fixed mapped entry rejection, source envelope.
 * Non-responsibilities: surveyed architecture, browser, continuous player input.
 * L3 deterministic synthetic fixtures; no persistent data or terrain edits.
 * Depends on chunkBuildingBuilder.ts, localWgs84Metric.ts, GeospatialPipeline,
 * worldRegistryTypes.ts, node:assert/strict, three; consumer validateGeometry.mjs.
 * Units local metres and WGS84 degrees/ASL. Failure: nonzero assertion.
 * Knowledge consolidated-repair-working.md; CHANGELOG.md. R39 native pending.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildChunkBuildingsGeometry} from '../src/planet/chunkBuildingBuilder.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import type {NarcoBuilding,NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
let direct=0,blocked=0,mappedPositive=0,mappedReject=0;
for(const [lat,lon] of [[17.5,-88.2],[-33,151],[70,20]]){
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
 const geo=(e:number,s:number):[number,number]=>[lat-s/my,lon+e/mx];
 const source:NarcoBuilding={id:'r39-house',name:'Fixture',kind:'residential',height:3,
  heightEvidence:{source:'osm_height',value:'3'},reportedLevels:1,roofShape:'flat',center:[lat,lon],
  footprint:[geo(-8,-7),geo(-8,7),geo(8,7),geo(8,-7)]};
 const bounds={minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01};
 const pipe=new GeospatialPipeline();pipe.sampleElevation=()=>1.5;
 const build=(buildings:NarcoBuilding[])=>{
  const chunk:NarcoChunkData={id:'r39',row:0,col:0,bounds,roads:[],buildings,waterways:[],naturalAreas:[],pois:[]};
  const old=JSON.stringify(chunk),result=buildChunkBuildingsGeometry(chunk,lat,lon,my,mx,pipe);
  assert.equal(JSON.stringify(chunk),old);return result;
 };
 const dispose=(result:ReturnType<typeof build>)=>{for(const v of Object.values(result))if(v instanceof T.BufferGeometry)v.dispose();};
 const dry=build([source]),record=dry.inspectRecords.find(r=>r.id===source.id)!;
 assert.ok(record);assert.equal(record.constructedLevels,1);assert.ok(Math.abs(record.heightM-3)<1e-8);
 const door=dry.entryDoors.find(d=>d.id.startsWith(source.id+':entry:'));assert.ok(door);
 assert.equal(dry.interiorStrips.filter(s=>s.kind==='building_entry').length,0);direct++;
 // Construct a finite obstruction entirely outside the source footprint,
 // across the actual inferred doorway; do not alter the source building.
 const pt=(a:number,o:number)=>geo(door.hinge.e+door.ux*a-door.uz*o,door.hinge.s+door.uz*a+door.ux*o);
 const m=door.width/2;
 const neighbor:NarcoBuilding={id:'r39-obstruction',name:'Obstacle',kind:'yes',height:3,roofShape:'flat',center:pt(m,.175),
  footprint:[pt(m-.12,.06),pt(m+.12,.06),pt(m+.12,.29),pt(m-.12,.29)]};
 const obstructed=build([source,neighbor]);
 const after=obstructed.inspectRecords.find(r=>r.id===source.id)!;assert.ok(after);
 assert.ok(Math.abs(after.heightM-record.heightM)<1e-8);
 assert.ok(Math.abs(after.widthM-record.widthM)<1e-8&&Math.abs(after.depthM-record.depthM)<1e-8);
 // A legitimate alternate is permitted, but the blocked primary cannot remain.
 assert.ok(!obstructed.entryDoors.some(d=>d.id===door.id));blocked++;
 const mappedPoint=pt(m,0);
 // The synthetic mapped node is a genuine collinear shared footprint node.
 const edge=source.footprint.findIndex((a,i)=>{
  const b=source.footprint[(i+1)%source.footprint.length];
  const ae=(a[1]-lon)*mx,az=-(a[0]-lat)*my,be=(b[1]-lon)*mx,bz=-(b[0]-lat)*my;
  const pe=(mappedPoint[1]-lon)*mx,pz=-(mappedPoint[0]-lat)*my;
  const dx=be-ae,dz=bz-az,t=((pe-ae)*dx+(pz-az)*dz)/(dx*dx+dz*dz);
  return t>0&&t<1&&Math.hypot(pe-ae-t*dx,pz-az-t*dz)<1e-6;
 });
 assert.ok(edge>=0);
 const mapped:NarcoBuilding={...source,footprint:[...source.footprint.slice(0,edge+1),mappedPoint,...source.footprint.slice(edge+1)],mappedEntrances:[{sourceNodeId:'r39-entry',coordinate:mappedPoint,
  tags:{entrance:'main',door:'hinged',level:'0'},widthM:door.width,heightM:door.height}]};
 const allowed=build([mapped]),mappedDoor=allowed.entryDoors.find(d=>d.id.startsWith(source.id+':entry:'));
 assert.ok(mappedDoor);assert.equal(allowed.inspectRecords.find(r=>r.id===source.id)?.constructedLevels,1);
 const mappedCenter=geo(mappedDoor.hinge.e+mappedDoor.ux*mappedDoor.width/2,mappedDoor.hinge.s+mappedDoor.uz*mappedDoor.width/2);
 assert.ok(Math.hypot((mappedCenter[0]-mappedPoint[0])*my,(mappedCenter[1]-mappedPoint[1])*mx)<1e-6);mappedPositive++;
 const denied=build([mapped,neighbor]),deniedRecord=denied.inspectRecords.find(r=>r.id===source.id)!;
 assert.ok(deniedRecord);assert.equal(deniedRecord.constructedLevels,0);
 assert.ok(!denied.entryDoors.some(d=>d.id.startsWith(source.id+':entry:')));
 assert.ok(Math.abs(deniedRecord.heightM-3)<1e-8);mappedReject++;
 for(const b of [dry,obstructed,allowed,denied])dispose(b);
}
console.log('ENTRY_ADMISSION_NATIVE_PASS',JSON.stringify({direct,blocked,mappedPositive,mappedReject}));
