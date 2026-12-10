/**
 * File: tests/building-native-entry-mesh.ts — actual mesh and collision offset regression.
 * Engineering fixture; uses production buildingInteriorShell.ts,
 * buildingDoorGeometry.ts, buildingGroundWindows.ts, buildingFoundationSkirt.ts,
 * buildingInteriorGrade.ts and buildingConstructionPolicy.ts. Consumer
 * scripts/validateGeometry.mjs. Synthetic metres/WGS84 degrees; no survey.
 * Assert actual aperture/leaf/barrier alignment and safe occupancy rejection.
 * Knowledge consolidated-repair-working.md; uncommitted, requires Three.js.
 */
import assert from 'node:assert/strict';
import {createInteriorShell,emitInteriorWallEdge} from '../src/planet/buildingInteriorShell.ts';
import {createEntryDoor,doorPose} from '../src/planet/buildingDoorGeometry.ts';
import {planGroundWindows} from '../src/planet/buildingGroundWindows.ts';
import {emitDryFoundationSkirt} from '../src/planet/buildingFoundationSkirt.ts';
import {resolveInteriorGrade} from '../src/planet/buildingInteriorGrade.ts';
import {planBuildingConstruction} from '../src/planet/buildingConstructionPolicy.ts';
import {buildChunkBuildingsGeometry} from '../src/planet/chunkBuildingBuilder.ts';
import type {NarcoBuilding,NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
import {createPosNormUvColBuf} from '../src/planet/chunkGeometryUtils.ts';
import type {BarrierSegmentCollider} from '../src/planet/worldCollisionSystem.ts';
const lat=17.5,lon=-88.2,my=111132,mx=106000;
const ring=[{e:0,s:0},{e:0,s:12},{e:9,s:12},{e:9,s:0}];
const shell=createInteriorShell(ring,0,1.15,4.35,lat,lon,my,mx,'Fixture',1.2,2.2,3);assert.ok(shell);
const door=createEntryDoor('fixture',ring,shell),closed=doorPose(door,false);
assert.ok(Math.abs(closed.a.s-2.4)<1e-9&&Math.abs(closed.b.s-3.6)<1e-9);
const windows=planGroundWindows(12,shell,0,false);
assert.ok(windows.every(w=>w.end<=2.15||w.start>=3.85));
const walls=createPosNormUvColBuf(),barriers:BarrierSegmentCollider[]=[];
emitInteriorWallEdge(walls,barriers,shell,ring[0],ring[1],0,[.5,.5,.5],windows);
const crosses=(b:BarrierSegmentCollider,s:number)=>{
 const a=(lat-b.lat1)*my,c=(lat-b.lat2)*my;return Math.min(a,c)<s&&Math.max(a,c)>s;
};
// The opening must be absent at walking height in the actual wall barrier list,
// whereas the old midpoint has real wall material (even if a window is present).
assert.ok(!barriers.some(b=>crosses(b,3)&&b.baseElevM<1.65&&b.topElevM>1.65));
assert.ok(barriers.some(b=>crosses(b,6)&&b.baseElevM<1.65&&b.topElevM>1.65));
const foundation:BarrierSegmentCollider[]=[];
emitDryFoundationSkirt(createPosNormUvColBuf(),foundation,ring,{...shell,floorY:1.8},()=>1);
assert.ok(!foundation.some(b=>crosses(b,3)&&Math.abs(b.lon1-lon)<1e-8&&Math.abs(b.lon2-lon)<1e-8));
const grade=resolveInteriorGrade(ring,shell,()=>-1);assert.equal(grade.status,'unresolved');
const plan=planBuildingConstruction({id:'fixture',ring,candidate:grade.shell,wallTopY:4.35,levels:1,reportedLevels:1,semantic:'residential',gradeClear:false,compoundUnresolved:false,footprintConflict:()=>false,clear:()=>true});
assert.equal(plan.interior,null);assert.equal(plan.outcome.constructedLevels,0);
const raised=resolveInteriorGrade(ring,shell,()=>1.2,()=>true);assert.equal(raised.status,'raised');assert.equal(raised.shell.doorCenterM,3);
// Exercise the complete production builder with a shared native entrance.
const geo=(e:number,s:number):[number,number]=>[lat-s/my,lon+e/mx];
const b:NarcoBuilding={id:'b_42',name:'Fixture',kind:'retail',height:4.2,heightEvidence:{source:'osm_height',value:'4.2'},reportedLevels:1,roofShape:'flat',center:geo(4.5,6),
 footprint:[geo(0,0),geo(0,3),geo(0,12),geo(9,12),geo(9,0),geo(0,0)],
 mappedEntrances:[{sourceNodeId:'7',coordinate:geo(0,3),tags:{entrance:'main',width:'1.2',height:'2.2'},widthM:1.2,heightM:2.2}]};
const chunk:NarcoChunkData={id:'fixture',row:0,col:0,bounds:{minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01},roads:[],buildings:[b],waterways:[],naturalAreas:[],pois:[]};
const built=buildChunkBuildingsGeometry(chunk,lat,lon,my,mx,{sampleElevation:()=>1});
const actualDoor=built.entryDoors.find(d=>d.id.startsWith('b_42:entry:'));assert.ok(actualDoor);
assert.ok(Math.abs(actualDoor.hinge.s+actualDoor.uz*actualDoor.width/2-3)<1e-6);
assert.ok(Math.abs(actualDoor.width-1.2)<1e-9&&Math.abs(actualDoor.height-2.2)<1e-9);
assert.equal(built.inspectRecords[0].constructedLevels,1);assert.match(built.inspectRecords[0].provenance,/OSM entrance node 7/);
// Explicit source restriction must not cause a guessed alternate opening.
const restricted={...b,mappedEntrances:[{...b.mappedEntrances![0],tags:{entrance:'no'}}]};
const denied=buildChunkBuildingsGeometry({...chunk,buildings:[restricted]},lat,lon,my,mx,{sampleElevation:()=>1});
assert.equal(denied.entryDoors.length,0);assert.equal(denied.inspectRecords[0].constructedLevels,0);
console.log('Actual off-center wall/door/window/foundation geometry and grade gate PASS');
