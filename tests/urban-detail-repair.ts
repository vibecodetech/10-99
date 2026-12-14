/**
 * File: tests/urban-detail-repair.ts
 * Purpose: guard owner-observed whole-red pavement, tree/building clashes,
 * missing source names and generic facade detail using production builders.
 * Layer: engineering regression; immutable pack and temporary mesh buffers.
 * Depends on: src/planet/curbEdgePaint.ts, chunkGeometryUtils.ts, chunkRoadBuilder.ts,
 * chunkBuildingBuilder.ts, propBuildingClearance.ts, chunkUrbanPropsBuilder.ts,
 * chunkCorridorTopology.ts, buildingNameSigns.ts, buildingFacadeDetail.ts,
 * src/world/buildingIdentity.ts, worldRegistryTypes.ts, geospatialPipeline.ts,
 * scripts/narco/namedFacilityKind.mjs, node:fs, child_process, assert/strict, three.
 * Consumer: scripts/validateGeometry.mjs. Units: local metres, WGS84 degrees.
 * Deterministic; flat ground isolates geometry and preserves raw records.
 * Non-responsibilities: real-world curb colors, sign logos, actual tree locations,
 * browser rendering, complete cross-chunk clearance or owner acceptance.
 * Failure: any invalid width, unsafe prop, invented identity or missing sign fails CI.
 * Knowledge: recording-audit-register.md; CHANGELOG.md (0.1.11-alpha).
 * R197: check actual builder's transferred building-only query against an
 * independent reference, separate reviewed-ground admission, and candidate wiring.
 * Source guard reads src/planet/chunkGpuCandidate.ts; no new external dependencies.
 * Knowledge r197-shared-prop-clearance-audit.md; changelog pending R199; integration pending.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import * as T from 'three';
import {emitCurbEdgePaint,CURB_LIP_M} from '../src/planet/curbEdgePaint.ts';
import {createPosNormUvBuf,createPosNormUvColBuf} from '../src/planet/chunkGeometryUtils.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {buildChunkBuildingsGeometry} from '../src/planet/chunkBuildingBuilder.ts';
import {buildPropBuildingClearance} from '../src/planet/propBuildingClearance.ts';
import {buildChunkUrbanProps} from '../src/planet/chunkUrbanPropsBuilder.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {createBuildingNameSign} from '../src/planet/buildingNameSigns.ts';
import {emitWindowJoinery} from '../src/planet/buildingFacadeDetail.ts';
import {resolveBuildingIdentities} from '../src/world/buildingIdentity.ts';
import {classifySemanticBuilding} from '../src/planet/chunkBuildingDetails.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import type {NarcoBuilding,NarcoPoi,NarcoChunkData} from '../src/world/worldRegistryTypes.ts';

const p=(x:number,y:number,z:number)=>({x,y,z});
// Two-sided straight fixtures: top lip is 12 cm, not 1.55 m, and no
// painted area at fully lowered crossing. The inside edge faces carriageway.
for(const left of [true,false]){
 const buf=createPosNormUvBuf(),side=left?-1:1;
 emitCurbEdgePaint(buf,p(0,0,0),p(0,0,10),p(side*1.55,.16,0),p(side*1.55,.16,10),.16,.16,left);
 assert.equal(buf.pos.length,36,'two quads only');
 assert.ok(Math.max(...buf.pos.filter((_,i)=>i%3===0).map(Math.abs))<=CURB_LIP_M+.00201);
 const empty=createPosNormUvBuf();
 emitCurbEdgePaint(empty,p(0,0,0),p(0,0,10),p(side*1.55,0,0),p(side*1.55,0,10),0,0,left);
 assert.equal(empty.pos.length,0);
}
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r8_c5.json','utf8')) as Record<string,NarcoChunkData>;
const chunk=pack.bz_r89_c58;assert.ok(chunk);
const lat=(chunk.bounds.minLat+chunk.bounds.maxLat)/2,lon=(chunk.bounds.minLon+chunk.bounds.maxLon)/2,my=111132,mx=111320*Math.cos(lat*Math.PI/180);
const pipe=new GeospatialPipeline();pipe.sampleElevation=()=>1.5;
const albert=chunk.roads.find(r=>r.id==='w_30669714'),walk=chunk.roads.find(r=>r.id==='w_1249370876');assert.ok(albert&&walk);
const fixture:NarcoChunkData={...chunk,roads:[albert,walk],buildings:[],waterways:[],naturalAreas:[],pois:[]};
const roads=buildChunkRoadsGeometry(fixture,lat,lon,my,mx,pipe);
assert.ok(roads.redCurb&&roads.curb);
function areaXZ(g:T.BufferGeometry){
 const p=g.getAttribute('position');let area=0;
 for(let i=0;i<p.count;i+=3){
   const ax=p.getX(i),az=p.getZ(i),bx=p.getX(i+1),bz=p.getZ(i+1),cx=p.getX(i+2),cz=p.getZ(i+2);
   area+=Math.abs((bx-ax)*(cz-az)-(bz-az)*(cx-ax))/2;
 }
 return area;
}
const paintArea=areaXZ(roads.redCurb),concreteArea=areaXZ(roads.curb);
assert.ok(paintArea>0&&paintArea/concreteArea<.12,'whole sidewalk paint regression');
const walkOnly=buildChunkRoadsGeometry({...fixture,roads:[walk]},lat,lon,my,mx,pipe);
assert.equal(walkOnly.redCurb,null,'standalone second sidewalk must not be painted');
for(const g of [...Object.values(roads),...Object.values(walkOnly)])if(g instanceof T.BufferGeometry)g.dispose();

// Actual source names remain exactly what the map provides; generic fallback
// names never become signs. Contained, ambiguous and conflicting POIs are tested.
const b:NarcoBuilding={id:'fixture',name:'',kind:'yes',height:5,roofShape:'',center:[0,0],footprint:[[-.0001,-.0001],[-.0001,.0001],[.0001,.0001],[.0001,-.0001],[-.0001,-.0001]]};
const bank:NarcoPoi={id:'bank-node',name:'Example bank fixture',kind:'bank',lat:0,lon:0};
assert.equal(resolveBuildingIdentities([b],[bank]).get(b.id)?.name,bank.name);
assert.equal(resolveBuildingIdentities([{...b,name:'Explicit source'}],[bank]).get(b.id)?.name,'Explicit source');
assert.equal(resolveBuildingIdentities([b,{...b,id:'overlap'}],[bank]).size,0);
assert.equal(resolveBuildingIdentities([b],[bank,{...bank,id:'different',name:'Conflicting tenant'}]).size,0);
assert.equal(resolveBuildingIdentities([b],[{...bank,lat:.001}]).size,0);
assert.equal(resolveBuildingIdentities([b],[{...bank,lat:.0001}]).size,0);
assert.equal(resolveBuildingIdentities([b],[{...bank,kind:'quarter'}]).size,0);
assert.equal(classifySemanticBuilding({...b,kind:'fire_station'}),'civic');
assert.equal(classifySemanticBuilding({...b,kind:'police'}),'civic');
assert.equal(classifySemanticBuilding({...b,kind:'shop:hardware'}),'retail');
const actual=resolveBuildingIdentities(chunk.buildings,chunk.pois);
assert.equal(chunk.buildings.filter(b=>b.name.trim()).length,208);
assert.ok(actual.size>=208);
const selected=chunk.buildings.filter(b=>/Atlantic Bank|Brodies|Blue Bird|Belize Global Travel|Mikado/i.test(b.name));
assert.ok(selected.length>=5);
const buildings=buildChunkBuildingsGeometry({...fixture,buildings:[...selected,{...selected[0],id:b.id,name:''}],pois:[]},lat,lon,my,mx,pipe);
for(const source of selected){
 const sign=buildings.nameSigns.find(s=>s.id===source.id);
 assert.ok(sign&&sign.name===source.name.trim(),'missing actual named facade '+source.name);
 assert.ok(sign.width>0&&sign.height<=.48);
}
assert.ok(!buildings.nameSigns.some(s=>s.id===b.id));
assert.equal(createBuildingNameSign('x','',0,0,1,0,10,0,3,2),null);
for(const g of Object.values(buildings))if(g instanceof T.BufferGeometry)g.dispose();

// Actual window joinery has a bounded physical projection and nonzero geometry.
const trim=createPosNormUvColBuf();emitWindowJoinery(trim,0,0,2,1.2,1,1,0,true);
assert.ok(trim.pos.length>0&&Math.max(...trim.pos.filter((_,i)=>i%3===0))<=.096);

// Polygon containment is not a centroid radius: a large building's far corner
// must be rejected, and an open point outside the required margin must pass.
const clear=buildPropBuildingClearance([b],0,0,100000,100000);
assert.equal(clear(9,9,0),false);assert.equal(clear(13,0,5.4),false);assert.equal(clear(20,0,5.4),true);
const corridor=resolveChunkCorridorTopology(chunk,lat,lon,my,mx,pipe);
const props=buildChunkUrbanProps(chunk,[],lat,lon,my,mx,pipe,corridor);
const actualClear=buildPropBuildingClearance(chunk.buildings,lat,lon,my,mx);
// Runtime occupancy must use the building-only query from this exact prop build.
for(const building of chunk.buildings.slice(0,200)){
 const x=(building.center[1]-lon)*mx,z=-(building.center[0]-lat)*my;
 for(const [dx,dz,radius] of [[0,0,0],[5,3,1.8],[12,-7,5.4],[25,25,2.5]])
  assert.equal(props.buildingClear(x+dx,z+dz,radius),actualClear(x+dx,z+dz,radius));
}
// A native-ground rejection must not leak into the retained building-only query.
const blockedGround=buildChunkUrbanProps({...fixture,roads:[]},[],0,0,100000,100000,pipe,
 undefined,()=>true,undefined,()=>false,[b]);
assert.equal(blockedGround.buildingClear(9,9,0),false);
assert.equal(blockedGround.buildingClear(20,0,5.4),true);
for(const g of Object.values(blockedGround))if(g instanceof T.BufferGeometry)g.dispose();
// Complement the behavior fixture with an explicit source-ownership regression:
// the GPU candidate must not independently allocate a duplicate building index.
const candidateSource=fs.readFileSync(new URL('../src/planet/chunkGpuCandidate.ts',import.meta.url),'utf8');
assert.match(candidateSource,/buildingClear:\s*props\.buildingClear\b/);
assert.doesNotMatch(candidateSource,/\bbuildPropBuildingClearance\s*\(/);
let trees=0;
for(const m of [...props.palmMatrices,...props.treeMatrices]){
 const x=m.elements[12],z=m.elements[14];assert.ok(actualClear(x,z,5.4),'tree crown intersects mapped building');
 assert.equal(props.buildingClear(x,z,5.4),actualClear(x,z,5.4));trees++;
}
assert.ok(trees>0,'no actual positive tree placements');
for(const g of Object.values(props))if(g instanceof T.BufferGeometry)g.dispose();

// Execute real construction classifier with named and missing-tag controls.
execFileSync(process.execPath,['--input-type=module','-e',
 "import assert from 'node:assert/strict';import {namedFacilityKind as k} from './scripts/narco/namedFacilityKind.mjs';for(const a of ['bank','hospital','police','fire_station','school'])assert.equal(k({name:'Fixture',amenity:a}),a);assert.equal(k({name:'Fixture',shop:'hardware'}),'shop:hardware');assert.equal(k({shop:'hardware'}),'');assert.equal(k({name:'Fixture',amenity:'bench'}),'');"]);
console.log('Urban detail repair',JSON.stringify({paintArea,concreteArea,paintRatio:paintArea/concreteArea,sourceNamed:208,actualIdentities:actual.size,fixtureSigns:buildings.nameSigns.length,trees}));
