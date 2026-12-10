/**
 * File: tests/hotel-crossings.ts
 * Purpose: prove finite crossing cuts and actual Princess legacy reconstruction.
 * Layer engineering regression; uses immutable packaged WGS84 data and flat-ground fixture.
 * Depends on src/world/princessHotelEvidence.ts, src/planet/roadCrossingIntervals.ts,
 * roadSidewalkSpans.ts, chunkGeometryUtils.ts, chunkBuildingBuilder.ts, worldCollisionSystem.ts,
 * chunkGeodeticProjection.ts, chunkRoadBuilder.ts, chunkCorridorTopology.ts, three,
 * src/geospatial/geospatialPipeline.ts, src/constants.ts, node:fs and node:assert/strict.
 * Consumer scripts/validateGeometry.mjs. Units metres, degrees, ASL, normalized intervals.
 * Responsibilities: positive/negative crossing/door/wall/floor/upper volume checks,
 * raw source guard, independently raycast generated mesh. No source writes or network.
 * Non-responsibilities: surveyed hotel layout, actual road paint, real terrain or browser acceptance.
 * Door identity from buildingDoorGeometry.ts; ground glazing now owns real apertures.
 * v0.1.118-alpha recovery: protected landing must not consult an available
 * ground obstacle index or require ground-only topology metadata.
 * Failure: assertion fails CI. Knowledge world-reconstruction.md; CHANGELOG.md.
 * Status: validation pending.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {resolvePrincessHotelEvidence,PRINCESS_HOTEL_ID} from '../src/world/princessHotelEvidence.ts';
import {sidewalkVehicleCut} from '../src/planet/roadCrossingIntervals.ts';
import {emitRoadSidewalkSpans} from '../src/planet/roadSidewalkSpans.ts';
import {createPosNormUvBuf} from '../src/planet/chunkGeometryUtils.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import {buildChunkBuildingsGeometry} from '../src/planet/chunkBuildingBuilder.ts';
import {doorBarrier} from '../src/planet/buildingDoorGeometry.ts';
import {WorldCollisionSystem,type SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
import {ChunkGeodeticProjection} from '../src/planet/chunkGeodeticProjection.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
import type {ResolvedRoadCorridor} from '../src/planet/chunkCorridorTypes.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';

// Oblique vehicle crossing cuts meet opposite sidewalks at distinct chainages.
// Negative control: a finite incoming road ending short of the far sidewalk.
const seg=(ax:number,az:number,bx:number,bz:number,halfW:number)=>({ax,az,bx,bz,len:Math.hypot(bx-ax,bz-az),halfW});
const main=seg(-20,0,20,0,3.7),diagonal=seg(-15,-10,15,10,3.2);
const left=sidewalkVehicleCut(main,diagonal,-1,1.55),right=sidewalkVehicleCut(main,diagonal,1,1.55);
assert.ok(left&&right);assert.ok(left[1]<right[1]&&left[0]<right[0]);
const t=seg(0,-20,0,0,3.2);
assert.ok(sidewalkVehicleCut(main,t,-1,1.55));assert.equal(sidewalkVehicleCut(main,t,1,1.55),null);

// Real production span emitter: a detected cut is road-level asphalt, no
// concrete top or curb paint in its center; paint is only a 2 mm overlay.
const rc={road:{name:'Fixture'},leftEdgeMode:['sidewalk'],rightEdgeMode:['none'],leftSidewalkBreaks:[[[.3,.7]]],rightSidewalkBreaks:[[]]} as unknown as ResolvedRoadCorridor;
const curb=createPosNormUvBuf(),asphalt=createPosNormUvBuf(),paint=createPosNormUvBuf(),edge=createPosNormUvBuf(),strips:SurfaceStripCollider[]=[];
const p=(x:number,z:number,y=0)=>({x,y,z}),o=(x:number,z:number)=>({...p(x,z,.16),lat:-z/111132,lon:x/111320,asl:.16});
emitRoadSidewalkSpans({rc,i:0,segLen:10,trimStart:0,trimEnd:0,step:.16,width:1.55,v0:0,v1:1,
 left:[p(-3.7,0),p(-3.7,10),o(-5.25,0),o(-5.25,10)],right:[p(3.7,0),p(3.7,10),o(5.25,0),o(5.25,10)],
 // Even an available ground index must never be consulted by a protected landing.
 landing:true,groundExclusions:()=>{throw Error('Protected landing queried ground exclusions');},
 curb,edgePaint:edge,crossingAsphalt:asphalt,crossingPaint:paint,strips,supportTriangles:createRoadSurfaceProjector(0,0,111132,111320)});
assert.ok(asphalt.pos.length>0&&paint.pos.length>0&&curb.pos.length>0);
for(let i=0;i<curb.pos.length;i+=3)assert.ok(curb.pos[i+2]<=3.00001||curb.pos[i+2]>=6.99999,'concrete at crossing center');
for(let i=0;i<paint.pos.length;i+=3)assert.ok(Math.abs(paint.pos[i+1]-.002)<1e-8);
assert.ok(strips.some(s=>s.kind==='road'&&s.triangles?.length===2));
assert.ok(strips.some(s=>s.kind==='sidewalk'));

// Actual hotel source, not a fabricated rectangle. Preserve raw identity/ring.
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const source=pack.bz_r90_c58,hotel=source.buildings.find(b=>b.id===PRINCESS_HOTEL_ID);assert.ok(hotel);
const original=JSON.stringify(hotel),profile=resolvePrincessHotelEvidence(hotel);assert.ok(profile);
assert.equal(hotel.height,7);assert.equal(profile.levels,6);assert.equal(profile.heightM,20.2);
assert.equal(resolvePrincessHotelEvidence({...hotel,height:23}),null);
assert.equal(resolvePrincessHotelEvidence({...hotel,footprint:hotel.footprint.map(([a,b],i):[number,number]=>[a+(i===1?.00001:0),b])}),null);
const lat=(source.bounds.minLat+source.bounds.maxLat)/2,lon=(source.bounds.minLon+source.bounds.maxLon)/2,my=111132,mx=111320*Math.cos(lat*Math.PI/180);
const pipe=new GeospatialPipeline();pipe.sampleElevation=()=>1.5;
const mesh=buildChunkBuildingsGeometry({...source,buildings:[hotel]},lat,lon,my,mx,pipe);
assert.equal(JSON.stringify(hotel),original);
const rec=mesh.inspectRecords[0];assert.equal(rec.levels,6);assert.ok(Math.abs(rec.heightM-20.2)<1e-8);
assert.ok(rec.depthM>200&&rec.depthM<205);assert.ok(rec.provenance.includes('annex heights unverified'));
assert.ok(mesh.interiorFloors&&mesh.walls&&mesh.roofs);assert.equal(mesh.interiorStrips.length,1);
const upper=mesh.colliders[0];assert.ok(upper.baseElevM>rec.baseElevM+2.65);
assert.ok(mesh.interiorBarriers.length>20);
// Identify the real entry lintel by exact door endpoints, not the first high
// barrier (window lintels now share this collision registry).
assert.equal(mesh.entryDoors.length,1);assert.ok(mesh.interiorGlass);
const door=mesh.entryDoors[0],closed=doorBarrier(door,false);
const entry=mesh.interiorBarriers.find(b=>Math.abs(b.lat1-closed.lat1)<1e-9&&Math.abs(b.lon1-closed.lon1)<1e-9&&Math.abs(b.lat2-closed.lat2)<1e-9&&Math.abs(b.lon2-closed.lon2)<1e-9&&b.baseElevM>=closed.topElevM-1e-6);assert.ok(entry,'missing physical lintel/door gap');
const registry=new WorldCollisionSystem();
registry.registerChunk({...source.bounds,chunkId:'hotel',strips:mesh.interiorStrips,disks:[],barriers:[...mesh.interiorBarriers,doorBarrier(door,true)],buildings:mesh.colliders,culvertCount:0});
// Doorway midpoint and both sides at the same floor elevation. Derive the
// inward normal from the clockwise local ring and barrier orientation.
const midLat=(entry.lat1+entry.lat2)/2,midLon=(entry.lon1+entry.lon2)/2;
const dx=(entry.lon2-entry.lon1)*mx,dz=-(entry.lat2-entry.lat1)*my,len=Math.hypot(dx,dz);
const point=(m:number)=>({lat:midLat-dx/len*m/my,lon:midLon-dz/len*m/mx});
const outside=point(1),inside=point(-1);
const floor=registry.querySpawnSurface(inside.lat,inside.lon,1.5);
assert.equal(floor.surfaceKind,'building_floor');assert.ok(floor.hasCollider);
assert.equal(registry.resolveHorizontalMovement(outside.lat,outside.lon,inside.lat,inside.lon,floor.elevM,.34).blocked,false,'doorway blocked');
assert.equal(registry.isPointInsideBuilding(inside.lat,inside.lon,floor.elevM,.34),false);
assert.equal(registry.isCameraObstructed(inside.lat,inside.lon,floor.elevM+1.5),false);
assert.equal(registry.isPointInsideBuilding(inside.lat,inside.lon,upper.baseElevM+.2,.34),true,'unfinished upper floors must remain solid');
// Negative control on a non-door perimeter wall.
const wall=mesh.interiorBarriers.find(b=>b.baseElevM<rec.baseElevM+.5&&b.topElevM>rec.baseElevM+2&&Math.hypot((b.lat2-b.lat1)*my,(b.lon2-b.lon1)*mx)>.5);assert.ok(wall);
const wl=(wall.lat1+wall.lat2)/2,wo=(wall.lon1+wall.lon2)/2;
assert.equal(registry.isCameraObstructed(wl,wo,floor.elevM+1),true);
assert.equal(registry.resolveHorizontalMovement(wl,wo,wl,wo,floor.elevM,.34).hitKind,'building_wall');
// Independent projected mesh ray: floor hit agrees with the physical support.
const projection=new ChunkGeodeticProjection(lat,lon,my,mx);
const material=new T.MeshBasicMaterial({side:T.DoubleSide});
const project=(la:number,lo:number,alt:number)=>{
 const x=(lo-lon)*mx,z=-(la-lat)*my,q={x:0,y:0,z:0};
 projection.point(x,alt-(x*x+z*z)/(2*WGS84_MEAN_RADIUS),z,q);return new T.Vector3(q.x,q.y,q.z);
};
projection.geometry(mesh.interiorFloors);
const fmesh=new T.Mesh(mesh.interiorFloors,material);fmesh.updateMatrixWorld(true);
const from=project(inside.lat,inside.lon,floor.elevM+1.5),to=project(inside.lat,inside.lon,floor.elevM);
const hit=new T.Raycaster(from,to.clone().sub(from).normalize()).intersectObject(fmesh)[0];
assert.ok(hit);assert.ok(hit.point.distanceTo(to)<.02);
projection.geometry(mesh.walls);const wmesh=new T.Mesh(mesh.walls,material);wmesh.updateMatrixWorld(true);
const rayA=project(outside.lat,outside.lon,floor.elevM+1.3),rayB=project(inside.lat,inside.lon,floor.elevM+1.3);
assert.equal(new T.Raycaster(rayA,rayB.clone().sub(rayA).normalize(),0,rayA.distanceTo(rayB)).intersectObject(wmesh).length,0,'visible doorway is blocked');
for(const g of Object.values(mesh))if(g instanceof T.BufferGeometry)g.dispose();material.dispose();
// Optional route export uses the exact validated doorway, not an invented hotel layout.
// The browser independently validates approach and floor support on live DEM.
if(process.env.SMOKE_HOTEL_ROUTE)fs.writeFileSync(process.env.SMOKE_HOTEL_ROUTE,JSON.stringify({buildingId:hotel.id,provenance:'production footprint and derived doorway, flat-ground fixture; live terrain unverified',outside:point(1.5),inside:point(-1.5)},null,2));
console.log('Hotel and crossing regression',JSON.stringify({levels:rec.levels,estimatedHeightM:rec.heightM,sourceDepthM:rec.depthM,wallBarriers:mesh.interiorBarriers.length,floorTriangles:mesh.interiorStrips[0].triangles?.length,meshFloorDeltaM:hit.point.distanceTo(to),doorway:'PASS',upperSolid:'PASS'}));
