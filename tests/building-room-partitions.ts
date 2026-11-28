/**
 * File: tests/building-room-partitions.ts — physical divider/opening/slab and proxy audit.
 * Engineering layer; synthetic footprints, production geometry and collision registry.
 * Depends on node:assert/strict, three, buildingRoomPartitions.ts, buildingInteriorShell.ts,
 * buildingDoorGeometry.ts, chunkBuildingBuilder.ts, chunkGeodeticProjection.ts,
 * geospatialPipeline.ts, worldCollisionSystem.ts, worldRegistryTypes.ts, constants.ts.
 * Consumer scripts/validateGeometry.mjs. WGS84 degrees, local metres/ASL. No source writes.
 * Invariants: real room wall and door gap, closed leaf blocks/open clears,
 * physical ground slab, unresolved proxy has no fake entrance or glazing.
 * Deterministic; no real building survey or owner acceptance.
 * Issue #1; CHANGELOG.md v0.1.26-alpha; CI pending.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {planRoomPartition} from '../src/planet/buildingRoomPartitions.ts';
import {createInteriorShell} from '../src/planet/buildingInteriorShell.ts';
import {createEntryDoor,doorBarrier} from '../src/planet/buildingDoorGeometry.ts';
import {buildChunkBuildingsGeometry} from '../src/planet/chunkBuildingBuilder.ts';
import {ChunkGeodeticProjection} from '../src/planet/chunkGeodeticProjection.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {WorldCollisionSystem} from '../src/planet/worldCollisionSystem.ts';
import type {NarcoChunkData,NarcoBuilding} from '../src/world/worldRegistryTypes.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
const lat=17.5,lon=-88.2,my=111132,mx=111320*Math.cos(lat*Math.PI/180);
const ring=[{e:-10,s:-8},{e:-10,s:8},{e:10,s:8},{e:10,s:-8}];
const shell=createInteriorShell(ring,0,1.5,4.7,lat,lon,my,mx,'Fixture',1.06,2.15);assert.ok(shell);
const entry=createEntryDoor('fixture',ring,shell);
const input={id:'fixture',level:0,ring,shell,exteriorDoor:entry,flights:[],wideWindows:false};
assert.ok(planRoomPartition(input));
assert.equal(planRoomPartition({...input,ring:ring.map(p=>({e:p.e*.15,s:p.s*.15}))}),null);
assert.equal(planRoomPartition({...input,ring:[ring[0],ring[1],{e:-8,s:0},ring[3]]}),null);
// Use the production builder, not just the divider planner. Tall enough for
// a real one-storey room, dry foundation and a valid physical exterior threshold.
const geo=(e:number,s:number):[number,number]=>[lat-s/my,lon+e/mx];
const bounds={minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01};
const source:NarcoBuilding={id:'fixture',name:'Fixture',kind:'retail',height:4.3,
 heightEvidence:{source:'osm_levels_estimate',value:'1'},roofShape:'flat',center:[lat,lon],footprint:ring.map(p=>geo(p.e,p.s))};
const chunk:NarcoChunkData={id:'fixture',row:0,col:0,bounds,roads:[],buildings:[source],waterways:[],naturalAreas:[],pois:[]};
const pipe=new GeospatialPipeline();pipe.sampleElevation=()=>1.5;
const mesh=buildChunkBuildingsGeometry(chunk,lat,lon,my,mx,pipe);
const room=mesh.entryDoors.find(d=>d.id.includes(':room:'));assert.ok(room,mesh.inspectRecords[0].provenance);
const slab=mesh.interiorStrips.find(s=>s.solidThicknessM===.15);assert.ok(slab?.triangles);
assert.ok(mesh.walls&&mesh.interiorFloors&&mesh.interiorGlass);
assert.equal(mesh.windows,null);assert.equal(mesh.concreteSteps,null);
const registry=new WorldCollisionSystem();
const set=(open:boolean)=>registry.registerChunk({...bounds,chunkId:'fixture',strips:mesh.interiorStrips,disks:[],
 barriers:[...mesh.interiorBarriers,...mesh.entryDoors.map(d=>doorBarrier(d,d===room?open:true))],buildings:mesh.colliders,culvertCount:0});
const projection=new ChunkGeodeticProjection(lat,lon,my,mx),material=new T.MeshBasicMaterial({side:T.DoubleSide});
projection.geometry(mesh.walls);projection.geometry(mesh.interiorFloors);
const walls=new T.Mesh(mesh.walls,material),floors=new T.Mesh(mesh.interiorFloors,material);
walls.updateMatrixWorld(true);floors.updateMatrixWorld(true);
const p=(along:number,across:number)=>({e:room.hinge.e+room.ux*along-room.uz*across,s:room.hinge.s+room.uz*along+room.ux*across});
const local=(e:number,y:number,s:number)=>{const v=new T.Vector3();projection.point(e,y,s,v);return v;};
const alt=(e:number,s:number)=>room.floorY+(e*e+s*s)/(2*WGS84_MEAN_RADIUS);
const cross=(along:number)=>{const a=p(along,-1.5),b=p(along,1.5),[la,lo]=geo(a.e,a.s),[lb,ob]=geo(b.e,b.s);
 return registry.resolveHorizontalMovement(la,lo,lb,ob,alt(a.e,a.s),.34);};
const ray=(along:number)=>{const a=p(along,-1),b=p(along,1),x=local(a.e,room.floorY+1.3,a.s),y=local(b.e,room.floorY+1.3,b.s);
 return new T.Raycaster(x,y.clone().sub(x).normalize(),0,x.distanceTo(y)).intersectObject(walls);};
// Genuine masonry outside the aperture; closed leaf blocks where the mesh gap is.
assert.equal(ray(room.width/2).length,0);assert.ok(ray(-.65).length>0);
set(false);assert.equal(cross(room.width/2).blocked,true);
set(true);assert.equal(cross(room.width/2).blocked,false);assert.equal(cross(-.65).blocked,true);
// Independent upward ray detects the actual underside of the foundation-top slab.
const from=local(0,room.floorY-.25,0),to=local(0,room.floorY-.05,0);
const hit=new T.Raycaster(from,to.clone().sub(from).normalize(),0,from.distanceTo(to)).intersectObject(floors)[0];
assert.ok(hit);assert.ok(hit.point.distanceTo(local(0,room.floorY-.15,0))<.015);
assert.ok(registry.isCameraObstructed(lat,lon,room.floorY-.075,.01));
// Unsafe opening/headroom must not produce a cosmetic alternative.
const unresolved=buildChunkBuildingsGeometry({...chunk,buildings:[{...source,height:2.3,heightEvidence:{source:'osm_height',value:'2.3'}}]},lat,lon,my,mx,pipe);
assert.equal(unresolved.entryDoors.length,0);assert.equal(unresolved.windows,null);assert.equal(unresolved.interiorGlass,null);
assert.equal(unresolved.concreteSteps,null);assert.equal(unresolved.inspectRecords[0].doorHeightM,0);
assert.equal(unresolved.inspectRecords[0].constructedLevels,0);
for(const output of [mesh,unresolved])for(const g of Object.values(output))if(g instanceof T.BufferGeometry)g.dispose();
material.dispose();
console.log('Real room partition, hinged door, foundation slab and unresolved-envelope regression PASS');
