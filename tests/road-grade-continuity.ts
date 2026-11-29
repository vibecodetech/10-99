/**
 * File: tests/road-grade-continuity.ts — long road grade and dash regression.
 * Engineering fixture; depends on three, node:assert/strict, roadGradeSubdivision.ts,
 * roadDashIntervals.ts, chunkCorridorTopology.ts, chunkRoadBuilder.ts,
 * worldCollisionSystem.ts, localWgs84Metric.ts, constants.ts, registry types.
 * Consumer validateGeometry.mjs. WGS84 degrees and metres. Deterministic no IO.
 * Synthetic hill between former sample locations, actual builder mesh ray and
 * collision parity, source endpoints, no artificial junctions, phase continuity.
 * Not surveyed road grade, actual Belize DEM or browser acceptance.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.45-alpha. Candidate.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {roadGradeSubdivisionCount,MAX_ROAD_GRADE_STEPS} from '../src/planet/roadGradeSubdivision.ts';
import {roadDashIntervals} from '../src/planet/roadDashIntervals.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {WorldCollisionSystem} from '../src/planet/worldCollisionSystem.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
import type {NarcoChunkData,NarcoRoad} from '../src/world/worldRegistryTypes.ts';
const lat=16.97,lon=-88.95,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
const coord=(x:number,z:number):[number,number]=>[lat-z/my,lon+x/mx];
assert.deepEqual(roadGradeSubdivisionCount(10),{count:1,budgetLimited:false});
assert.deepEqual(roadGradeSubdivisionCount(400),{count:45,budgetLimited:false});
assert.deepEqual(roadGradeSubdivisionCount(5000),{count:MAX_ROAD_GRADE_STEPS,budgetLimited:true});
assert.throws(()=>roadGradeSubdivisionCount(NaN));
// 400 m original source span: old eight-step sampling used 50 m gaps and
// completely missed this dry hill at 80 m. No real road is inferred by fixture.
const hill=(x:number)=>100+12*Math.max(0,1-Math.abs(x-80)/18);
const pipe={sampleElevation:(_lat:number,lo:number)=>hill((lo-lon)*mx)};
const road:NarcoRoad={id:'fixture-grade',name:'Fixture hill road',ref:'',highway:'secondary',surface:'gravel',width:6,widthEvidence:{source:'osm_width',value:'6'},bridge:false,coords:[coord(0,0),coord(400,0)]};
const chunk:NarcoChunkData={id:'fixture-grade',row:0,col:0,bounds:{minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01},roads:[road],buildings:[],waterways:[],naturalAreas:[],pois:[]};
const corridor=resolveChunkCorridorTopology(chunk,lat,lon,my,mx,pipe),pts=corridor.roads[0].pts;
assert.equal(pts.length,46);assert.equal(corridor.junctions.size,2);
assert.deepEqual([pts[0].lat,pts[0].lon],road.coords[0]);assert.deepEqual([pts.at(-1)!.lat,pts.at(-1)!.lon],road.coords[1]);
for(let i=1;i<pts.length;i++)assert.ok(Math.hypot(pts[i].e-pts[i-1].e,pts[i].s-pts[i-1].s)<=9.001);
assert.ok(Math.max(...pts.map(p=>p.rawElev))>111.99);
const built=buildChunkRoadsGeometry(chunk,lat,lon,my,mx,pipe);
assert.ok(built.unpaved);assert.equal(built.asphalt,null);
const material=new T.MeshBasicMaterial({side:T.DoubleSide}),mesh=new T.Mesh(built.unpaved,material);
const sys=new WorldCollisionSystem();
sys.registerChunk({chunkId:chunk.id,...chunk.bounds,strips:built.strips,disks:built.disks,barriers:built.barriers,buildings:[],culvertCount:0});
for(const x of [1,25,60,70,80,90,100,155,399]){
 const [la,lo]=coord(x,0),hit=new T.Raycaster(new T.Vector3(x,150,0),new T.Vector3(0,-1,0)).intersectObject(mesh)[0];
 const support=sys.queryInfrastructureSupportElev(la,lo);
 assert.ok(hit&&support!==null,'missing hill road support '+x);
 assert.ok(Math.abs(support-(hit.point.y+x*x/(2*WGS84_MEAN_RADIUS)))<.003,'mesh/registry '+x);
 if(x===80)assert.ok(support>112,'crest lost');
}
const [outsideLat,outsideLon]=coord(80,5);
assert.equal(sys.queryInfrastructureSupportElev(outsideLat,outsideLon),null);
// Compare a continuous paint pattern against arbitrary short mesh subdivisions.
// Partial dashes at split boundaries must survive without restarting phase.
const full=roadDashIntervals(0,40,0,4.5,3.2);
const splits=[0,2.7,8.9,15.2,23.4,31.7,40];
const parts=splits.slice(1).flatMap((end,i)=>roadDashIntervals(0,end-splits[i],splits[i],4.5,3.2).map(([a,b])=>[a+splits[i],b+splits[i]]));
const total=(list:readonly number[][])=>list.reduce((n,[a,b])=>n+b-a,0);
assert.ok(Math.abs(total(full)-total(parts))<1e-9);
for(let x=.013;x<40;x+=.037){
 assert.equal(parts.some(([a,b])=>x>=a&&x<b),full.some(([a,b])=>x>=a&&x<b),'dash phase at '+x);
}
assert.ok(roadDashIntervals(0,.1,1,4.5,3.2).length===1);
assert.throws(()=>roadDashIntervals(0,1,0,0,3));
for(const g of Object.values(built))if(g instanceof T.BufferGeometry)g.dispose();
material.dispose();
console.log('Long road hill grade, exact mesh/support and continuous dash phase PASS');
