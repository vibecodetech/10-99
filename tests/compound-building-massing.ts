/**
 * File: tests/compound-building-massing.ts — actual archived hotel source regression.
 * Engineering layer; reads unchanged local pack, synthetic flat terrain, independent
 * mesh rays and active registry. No survey or actual player acceptance.
 * Depends on node:fs, node:assert/strict, three, princessHotelMassing.ts,
 * containedBuildingMassing.ts, chunkBuildingBuilder.ts, chunkGeodeticProjection.ts,
 * geospatialPipeline.ts, worldCollisionSystem.ts, buildingDoorGeometry.ts.
 * Consumer scripts/validateGeometry.mjs. WGS84 degrees, local metres, ASL.
 * Invariants: exact source preserved, no child facade or solid collider at
 * ground level, upper masses remain supported and retain their peak estimates,
 * no activation for changed/missing/adjacent record. Issue #1; CHANGELOG.md.
 * Status CI pending, inferred massing only.
 */
import fs from 'node:fs';
import assert from 'node:assert/strict';
import * as T from 'three';
import {resolvePrincessHotelMassing} from '../src/world/princessHotelMassing.ts';
import {strictlyContainsFootprint} from '../src/world/containedBuildingMassing.ts';
import {buildChunkBuildingsGeometry} from '../src/planet/chunkBuildingBuilder.ts';
import {ChunkGeodeticProjection} from '../src/planet/chunkGeodeticProjection.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {WorldCollisionSystem} from '../src/planet/worldCollisionSystem.ts';
import {doorBarrier} from '../src/planet/buildingDoorGeometry.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const chunk=pack.bz_r90_c58,plan=resolvePrincessHotelMassing(chunk.buildings);
assert.ok(plan);assert.equal(plan.parts.length,2);assert.equal(plan.podiumHeightM,7);
assert.equal(resolvePrincessHotelMassing([plan.parent]),null);
assert.equal(resolvePrincessHotelMassing([plan.parent,...plan.parts.map((p,i)=>i===0?{...p,height:p.height+.1}:p)]),null);
assert.equal(strictlyContainsFootprint(plan.parent,{...plan.parts[0],footprint:plan.parts[0].footprint.map(([a,b])=>[a,b+.01])}),false);
const buildings=[plan.parent,...plan.parts],original=JSON.stringify(buildings);
const lat=(chunk.bounds.minLat+chunk.bounds.maxLat)/2,lon=(chunk.bounds.minLon+chunk.bounds.maxLon)/2,my=111132,mx=111320*Math.cos(lat*Math.PI/180);
const pipe=new GeospatialPipeline();pipe.sampleElevation=()=>1.5;
const mesh=buildChunkBuildingsGeometry({...chunk,buildings},lat,lon,my,mx,pipe);
assert.equal(JSON.stringify(buildings),original);
assert.equal(mesh.colliders.length,3);assert.equal(mesh.entryDoors.length,1,'upper masses must not emit ground entry leaves');
const podium=mesh.inspectRecords.find(r=>r.id===plan.parent.id)!;
assert.equal(podium.levels,2);assert.equal(podium.constructedLevels,1);assert.ok(Math.abs(podium.heightM-7)<1e-8);
const parent=mesh.colliders.find(c=>c.id===plan.parent.id)!;
for(const b of plan.parts){
 const c=mesh.colliders.find(v=>v.id===b.id)!,r=mesh.inspectRecords.find(v=>v.id===b.id)!;
 assert.ok(c.baseElevM>parent.baseElevM+2,'child collider enters ground hall');
 assert.ok(Math.abs(r.heightM-(b.height-7))<1e-8);
 assert.equal(r.constructedLevels,0);assert.equal(r.doorHeightM,0);
 assert.ok(c.roofElevM>parent.roofElevM+10);
}
const registry=new WorldCollisionSystem();
registry.registerChunk({...chunk.bounds,chunkId:'compound',strips:mesh.interiorStrips,disks:[],barriers:[...mesh.interiorBarriers,doorBarrier(mesh.entryDoors[0],true)],buildings:mesh.colliders,culvertCount:0});
const projection=new ChunkGeodeticProjection(lat,lon,my,mx),mat=new T.MeshBasicMaterial({side:T.DoubleSide});
assert.ok(mesh.walls&&mesh.interiorFloors);projection.geometry(mesh.walls);
const wall=new T.Mesh(mesh.walls,mat);wall.updateMatrixWorld(true);
const pt=(la:number,lo:number,y:number)=>{const e=(lo-lon)*mx,z=-(la-lat)*my,p=new T.Vector3();projection.point(e,y-(e*e+z*z)/(2*WGS84_MEAN_RADIUS),z,p);return p;};
for(const b of plan.parts){
 // Cross the midpoint of the longest child edge, one metre on either
 // side. Both positions lie inside the outer podium (archived margin >1.5m).
 let i=0,max=0;
 for(let j=1;j<b.footprint.length;j++){
  const a=b.footprint[j-1],q=b.footprint[j],len=Math.hypot((q[0]-a[0])*my,(q[1]-a[1])*mx);
  if(len>max){max=len;i=j;}
 }
 const a=b.footprint[i-1],q=b.footprint[i],la=(a[0]+q[0])/2,lo=(a[1]+q[1])/2;
 const dn=(q[0]-a[0])*my/max,de=(q[1]-a[1])*mx/max;
 const left=[la+de*.65/my,lo-dn*.65/mx] as const,right=[la-de*.65/my,lo+dn*.65/mx] as const;
 const floor=registry.querySpawnSurface(la,lo,1.5);assert.equal(floor.surfaceKind,'building_floor');
 assert.equal(registry.resolveHorizontalMovement(left[0],left[1],right[0],right[1],floor.elevM,.34).blocked,false);
 const from=pt(left[0],left[1],floor.elevM+1.3),to=pt(right[0],right[1],floor.elevM+1.3);
 assert.equal(new T.Raycaster(from,to.clone().sub(from).normalize(),0,from.distanceTo(to)).intersectObject(wall).length,0,'duplicate ground facade');
 const upper=mesh.colliders.find(c=>c.id===b.id)!;
 assert.ok(registry.isPointInsideBuilding(la,lo,upper.baseElevM+1,.05),'upper mass must stay solid');
}
for(const g of Object.values(mesh))if(g instanceof T.BufferGeometry)g.dispose();mat.dispose();
console.log('Archived compound podium and raised mass ground-wall regression PASS');
