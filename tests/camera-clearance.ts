/**
 * File: tests/camera-clearance.ts — regression for finite camera obstruction.
 * Purpose: exercise positive and negative building/railing and sweep cases.
 * Responsibilities: pure assertions and registered collision query.
 * Non-responsibilities: live camera visuals or hardware performance.
 * Depends on cameraArm.ts, cameraObstruction.ts, worldCollisionSystem.ts.
 * Consumer: scripts/validateGeometry.mjs. Units: metres, degrees, fractions.
 * State: isolated fixtures; deterministic; no external calls.
 * Failure: assertions fail geometry suite. Status: execution pending.
 * Knowledge: artifacts/planetary-continuity.md.
 */
import assert from 'node:assert/strict';
import {clearCameraFraction} from '../src/character/cameraArm.ts';
import {cameraSurfaceFloor} from '../src/character/cameraSurfaceFloor.ts';
import {cameraPointBlocked} from '../src/planet/cameraObstruction.ts';
import {WorldCollisionSystem,type BarrierSegmentCollider,type BuildingCollider} from '../src/planet/worldCollisionSystem.ts';
const lat=17.5,lon=-88.2,my=111132,mx=111320*Math.cos(lat*Math.PI/180);
const at=(x:number,y:number):[number,number]=>[lat+y/my,lon+x/mx];
const bar:BarrierSegmentCollider={lat1:at(0,0)[0],lon1:at(0,0)[1],lat2:at(0,2)[0],lon2:at(0,2)[1],baseElevM:1,topElevM:2,endBaseElevM:2,endTopElevM:3,thicknessM:.1,kind:'bridge_railing'};
const ring=[at(3,0),at(5,0),at(5,2),at(3,2)];
const building:BuildingCollider={id:'fixture',name:'fixture',ring,minLat:lat,maxLat:at(0,2)[0],minLon:at(3,0)[1],maxLon:at(5,0)[1],baseElevM:0,roofElevM:4};
const blocked=(x:number,y:number,z:number)=>cameraPointBlocked(...at(x,y),z,.24,[bar],[building]);
assert.equal(blocked(.1,1,1.8),true);
assert.equal(blocked(.1,3,1.8),false); // no infinite railing
assert.equal(blocked(.1,1,4),false); // above actual top
assert.equal(blocked(4,1,2),true);
assert.equal(blocked(4,1,4.5),false); // above roof
assert.equal(blocked(2.6,1,2),false);
const fraction=clearCameraFraction(6,t=>blocked(-2+6*t,1,1.8));
assert.ok(fraction<.34&&fraction>.2,'camera must contract before first rail');
assert.equal(clearCameraFraction(6,()=>false),1);
assert.equal(clearCameraFraction(6,()=>true),0);
// The indexed runtime query must agree with direct geometry fixtures.
const sys=new WorldCollisionSystem();
sys.registerChunk({chunkId:'fixture',minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01,strips:[],disks:[],barriers:[bar],buildings:[building],culvertCount:0});
assert.equal(sys.isCameraObstructed(...at(.1,1),1.8),true);
sys.setChunkActive('fixture',false);
assert.equal(sys.isCameraObstructed(...at(.1,1),1.8),false);
console.log('Finite camera clearance, altitude, contraction and inactive registry verified');

// Dry player near a negative canal bed must not put the chase eye underwater.
assert.equal(cameraSurfaceFloor(-2,true,false),0.38);
assert.equal(cameraSurfaceFloor(-2,true,true),-1.62);
assert.equal(cameraSurfaceFloor(1.5,true,false),1.88);
assert.equal(cameraSurfaceFloor(-2,false,false),-1.62);
