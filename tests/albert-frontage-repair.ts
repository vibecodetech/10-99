/**
 * File: tests/albert-frontage-repair.ts
 * Purpose: validate provisional Albert frontage reconstruction against actual source
 * polygons, generated mesh, collision registry and continuous pedestrian support.
 * Responsibilities: exact source guards, raw/derived comparisons, independent
 * ray and horizontal collision probes, negative obstruction control.
 * Non-responsibilities: surveyed placement, owner acceptance, full city traversal.
 * Layer: engineering regression; immutable packaged inputs; transient geometry.
 * Depends on: src/world/albertFrontageOverlay.ts, albertFrontageOverlayData.ts,
 * albertStreetEvidence.ts, worldRegistryTypes.ts; src/geospatial/corridorScaleAudit.ts,
 * geospatialPipeline.ts; src/planet/chunkBuildingBuilder.ts, chunkRoadBuilder.ts,
 * chunkGeodeticProjection.ts, worldCollisionSystem.ts; three, node:fs, assert/strict.
 * Consumer: scripts/validateGeometry.mjs. Depends also on scripts/narco/deriveAlbertFrontage.mjs,
 * node:child_process. Units: metres, WGS84 degrees, ASL approximation.
 * Deterministic flat-ground fixture isolates geometry; no source or runtime persistence writes.
 * Failure: any missing correction, obstruction, support or parity failure blocks CI.
 * Knowledge: Belize City research.md; CHANGELOG.md (0.1.10-alpha).
 * Status: new regression, execution pending.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import * as T from 'three';
import {ALBERT_FRONTAGE_RECORDS} from '../src/world/albertFrontageOverlayData.ts';
import {resolveAlbertFrontage} from '../src/world/albertFrontageOverlay.ts';
import {ALBERT_SIDEWALK_IDS,isAlbertContinuousApron} from '../src/world/albertStreetEvidence.ts';
import {auditCorridorScale} from '../src/geospatial/corridorScaleAudit.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {buildChunkBuildingsGeometry} from '../src/planet/chunkBuildingBuilder.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {ChunkGeodeticProjection} from '../src/planet/chunkGeodeticProjection.ts';
import {WorldCollisionSystem,type BuildingCollider} from '../src/planet/worldCollisionSystem.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
import type {NarcoChunkData,NarcoBuilding,NarcoRoad} from '../src/world/worldRegistryTypes.ts';

const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r8_c5.json','utf8')) as Record<string,NarcoChunkData>;
const source=pack.bz_r89_c58;assert.ok(source);
const all=[...new Map(Object.values(pack).flatMap(c=>c.buildings).map(b=>[b.id,b])).values()];
const originals=JSON.stringify(all);
const corrected=all.map(b=>resolveAlbertFrontage(b));
assert.equal(ALBERT_FRONTAGE_RECORDS.length,32);
// Recompute the persisted overlay from the same raw source rather than trusting
// manually transcribed replacement rings. CLI is read-only and emits JSON.
const regenerated=JSON.parse(execFileSync(process.execPath,['scripts/narco/deriveAlbertFrontage.mjs','public/narco-world/regions/belize/chunk_packs/pack_r8_c5.json'],{encoding:'utf8'}));
assert.deepEqual(regenerated,ALBERT_FRONTAGE_RECORDS,'derived overlay drift');
assert.equal(corrected.filter(r=>r.status==='corrected').length,32);
assert.equal(corrected.filter(r=>r.status==='stale').length,0);
assert.equal(JSON.stringify(all),originals,'raw records must not mutate');
const derived=corrected.map(r=>r.building);
const known=all.find(b=>b.id==='b_375420728');assert.ok(known);
const stale={...known,footprint:known.footprint.map(([la,lo],i):[number,number]=>[la+(i===0?.00001:0),lo])};
assert.equal(resolveAlbertFrontage(stale).status,'stale');
assert.equal(resolveAlbertFrontage(stale).building,stale);
assert.equal(resolveAlbertFrontage({...known,id:'unrelated'}).status,'unchanged');
for(const record of ALBERT_FRONTAGE_RECORDS){
 const b=derived.find(b=>b.id===record.id);assert.ok(b);
 assert.deepEqual(b.footprint,record.corrected);
 assert.ok(record.retained>0&&record.retained<=1);
 assert.equal(b.height,all.find(a=>a.id===b.id)!.height);
}
const getRoad=(id:string):NarcoRoad=>{const r=source.roads.find(r=>r.id===id);assert.ok(r,'missing '+id);return r;};
const albert=getRoad('w_30669714'),east=getRoad(ALBERT_SIDEWALK_IDS[0]),west=getRoad(ALBERT_SIDEWALK_IDS[1]);
assert.equal(isAlbertContinuousApron(albert),true);
assert.equal(isAlbertContinuousApron({...albert,id:'unrelated'}),false);
const insideWindow=(s:{latDeg:number})=>s.latDeg>=17.4921&&s.latDeg<=17.4936;
let coordinateSamples=0;
// Test full half-metre cross sections of the recorded road and both paths.
// Nearest polygon boundary must stay outside each nominal envelope.
for(const [road,clearance] of [[albert,5.25],[east,1.1],[west,1.1]] as const){
 const samples=auditCorridorScale(road,derived,.5).samples.filter(insideWindow);
 assert.ok(samples.length>300);
 for(const s of samples){
   assert.equal(s.insideIds.length,0,road.id+' inside '+JSON.stringify(s));
   assert.ok((s.leftM===null||s.leftM>=clearance-.02)&&(s.rightM===null||s.rightM>=clearance-.02),road.id+' width '+JSON.stringify(s));
   coordinateSamples++;
 }
}
// All known full Albert centreline source overlaps must be removed, not only
// the exact owner recording interval. Raw negative control remains intact.
assert.equal(auditCorridorScale(albert,derived).samples.filter(s=>s.insideIds.length).length,0);
const rawAudit=auditCorridorScale(albert,all).samples;
assert.ok(rawAudit.filter(s=>s.insideIds.length).length>=100);

// Build the actual geometry for the complete local building neighborhood, not
// only corrected records, so nearby unmodified obstructions cannot be hidden.
const local=source.buildings.filter(b=>b.footprint.some(([la,lo])=>la>=17.4918&&la<=17.4939&&lo>=-88.1883&&lo<=-88.1868));
const routeIds=new Set([albert.id,east.id,west.id,'w_30669495','w_1115264781','w_30669504','w_30669616','w_1115264768']);
const fixture:NarcoChunkData={...source,buildings:local,roads:source.roads.filter(r=>routeIds.has(r.id)),waterways:[],naturalAreas:[],pois:[]};
const lat=(source.bounds.minLat+source.bounds.maxLat)/2,lon=(source.bounds.minLon+source.bounds.maxLon)/2,my=111132,mx=111320*Math.cos(lat*Math.PI/180);
const pipe=new GeospatialPipeline();pipe.sampleElevation=()=>1.5;
const buildings=buildChunkBuildingsGeometry(fixture,lat,lon,my,mx,pipe);
const roads=buildChunkRoadsGeometry(fixture,lat,lon,my,mx,pipe);
assert.ok(roads.redCurb,'Albert continuous red pavement not emitted');
assert.ok(buildings.inspectRecords.some(b=>b.id===known.id&&b.provenance.includes('provisional Albert ground envelope')));
const wall=buildings.colliders.find(b=>b.id===known.id);assert.ok(wall);
const envelope=buildings.inspectRecords.find(b=>b.id===known.id);assert.ok(envelope);
const correctedKnown=resolveAlbertFrontage(known).building;
assert.ok(wall.ring.every(p=>correctedKnown.footprint.some(q=>q[0]===p[0]&&q[1]===p[1])));
assert.ok(wall.ring.some(p=>!known.footprint.some(q=>q[0]===p[0]&&q[1]===p[1])),'wall collider still raw');
const registry=new WorldCollisionSystem();
registry.registerChunk({...source.bounds,chunkId:'albert-repair',strips:[...roads.strips,...buildings.interiorStrips],disks:roads.disks,barriers:[...roads.barriers,...buildings.interiorBarriers],buildings:buildings.colliders,culvertCount:0});
const projection=new ChunkGeodeticProjection(lat,lon,my,mx);
const material=new T.MeshBasicMaterial({side:T.DoubleSide});
function meshes(values:unknown[]){
 return values.filter((g):g is T.BufferGeometry=>g instanceof T.BufferGeometry).map(g=>{
   projection.geometry(g);
   const mesh=new T.Mesh(g,material);mesh.updateMatrixWorld(true);return mesh;
 });
}
const solids=meshes([buildings.walls,buildings.roofs,buildings.windows,buildings.interiorGlass,buildings.doorsTrim,buildings.accentPainted,buildings.concreteSteps]);
const surfaces=meshes([roads.asphalt,roads.curb,roads.redCurb]);
function projectedPoint(la:number,lo:number,alt:number){
 const x=(lo-lon)*mx,z=-(la-lat)*my,p={x:0,y:0,z:0};
 projection.point(x,alt-(x*x+z*z)/(2*WGS84_MEAN_RADIUS),z,p);
 return new T.Vector3(p.x,p.y,p.z);
}
let meshProbes=0,maxDelta=0;
// Compare independent rays through the actual projected buffers with registry
// support and collision at route centers; test every <=2 m of the owner window.
for(const road of [albert,east,west]){
 const samples=auditCorridorScale(road,derived,2).samples.filter(insideWindow);
 let previous:{latDeg:number;lonDeg:number}|undefined;
 for(const s of samples){
   const la=s.latDeg,lo=s.lonDeg,top=projectedPoint(la,lo,40),base=projectedPoint(la,lo,0);
   const down=base.clone().sub(top).normalize();
   const ray=new T.Raycaster(top,down);
   assert.equal(ray.intersectObjects(solids).length,0,'visible building obstruction '+road.id+' '+la+','+lo);
   const support=registry.querySpawnSurface(la,lo,1.5);
   const hit=ray.intersectObjects(surfaces)[0];
   assert.ok(support.hasCollider&&hit,'missing visible/physical street support '+road.id+' '+la+','+lo);
   const delta=hit.point.distanceTo(projectedPoint(la,lo,support.elevM));
   assert.ok(delta<.04,'street mesh/collider mismatch '+road.id+' '+delta+' '+la+','+lo);
   maxDelta=Math.max(maxDelta,delta);
   const move=registry.resolveHorizontalMovement(previous?.latDeg??la,previous?.lonDeg??lo,la,lo,support.elevM,.34);
   assert.equal(move.blocked,false,'character blocked '+road.id+' '+la+','+lo+' '+move.hitKind);
   previous=s;meshProbes++;
 }
}
// Confirm the identical physical query rejects an original obstruction.
const negative=rawAudit.find(s=>s.insideIds.includes(known.id));assert.ok(negative);
// The historical negative is a solid source obstruction, not an upper-floor
// volume. Use the independently recorded ground elevation and unchanged roof.
const rawWall:BuildingCollider={...wall,baseElevM:envelope.baseElevM,ring:known.footprint,
 minLat:Math.min(...known.footprint.map(p=>p[0])),maxLat:Math.max(...known.footprint.map(p=>p[0])),
 minLon:Math.min(...known.footprint.map(p=>p[1])),maxLon:Math.max(...known.footprint.map(p=>p[1]))};
const raw=new WorldCollisionSystem();
raw.registerChunk({...source.bounds,chunkId:'raw-obstruction',strips:[],disks:[],barriers:[],buildings:[rawWall],culvertCount:0});
assert.equal(raw.resolveHorizontalMovement(negative.latDeg,negative.lonDeg,negative.latDeg,negative.lonDeg,1.7,.34).hitKind,'building');
assert.equal(registry.resolveHorizontalMovement(negative.latDeg,negative.lonDeg,negative.latDeg,negative.lonDeg,1.7,.34).blocked,false);
// Optional browser fixture: find actual sidewalk-road-sidewalk transition along
// source footway using emitted support, not arbitrary intersection coordinates.
if(process.env.SMOKE_CROSSING_ROUTE){
 const candidates=[east,west].flatMap(road=>{
  const points=auditCorridorScale(road,derived,.25).samples.filter(insideWindow).map(p=>({lat:p.latDeg,lon:p.lonDeg,kind:registry.querySpawnSurface(p.latDeg,p.lonDeg,1.5).surfaceKind}));
  const routes:Array<{sourceId:string;start:typeof points[number];middle:typeof points[number];end:typeof points[number]}> = [];
  for(let i=1;i<points.length-1;i++){
   if(points[i-1].kind!=='sidewalk'||points[i].kind!=='road')continue;
   let j=i;while(j<points.length&&points[j].kind==='road')j++;
   if(j-i<4||j-i>60||points[j]?.kind!=='sidewalk')continue;
   const start=points[Math.max(0,i-4)],end=points[Math.min(points.length-1,j+3)];
   if(start.kind==='sidewalk'&&end.kind==='sidewalk')routes.push({sourceId:road.id,start,middle:points[Math.floor((i+j-1)/2)],end});
  }
  return routes;
 });
 // Absence is explicit NOT VERIFIED in the browser, never a fabricated route.
 fs.writeFileSync(process.env.SMOKE_CROSSING_ROUTE,JSON.stringify({provenance:'production road/footway geometry on flat fixture; live DEM checked separately',route:candidates[0]??null},null,2));
}
for(const mesh of [...solids,...surfaces])mesh.geometry.dispose();
for(const g of Object.values(roads))if(g instanceof T.BufferGeometry&&!surfaces.some(m=>m.geometry===g))g.dispose();
material.dispose();
console.log('Albert provisional repair',JSON.stringify({corrected:32,coordinateSamples,meshProbes,maxDelta,negativeControl:'PASS',sourceUnchanged:true}));
