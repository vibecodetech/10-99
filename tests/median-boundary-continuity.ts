/**
 * File: tests/median-boundary-continuity.ts — finite pairing and rounded physical ends.
 * Engineering fixture; depends on medianPairPolicy.ts, medianEndCaps.ts,
 * legacy/legacyMedianGeometry.ts, roadCrossingIntervals.ts, roadSurfaceTriangles.ts,
 * pedestrianDeckSupport.ts, chunkGeometryUtils.ts, node assert and three.
 * Consumer validateGeometry.mjs. Local metres/WGS84, deterministic no survey/browser.
 * Positive and negative finite spans, actual mesh ray, no phantom cap support.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.58.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {canPairCarriageways,finiteMedianSpan} from '../src/planet/medianPairPolicy.ts';
import {markExposedMedianEnds} from '../src/planet/medianEndCaps.ts';
import {emitMedianGeometry} from './legacy/legacyMedianGeometry.ts';
import {sidewalkVehicleCut} from '../src/planet/roadCrossingIntervals.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import type {MedianStripSpec} from '../src/planet/chunkCorridorTypes.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
import type {NarcoRoad} from '../src/world/worldRegistryTypes.ts';
const road:NarcoRoad={id:'a',name:'Main Road',ref:'',highway:'secondary',width:6,surface:'concrete',bridge:false,coords:[[0,0],[0,.001]]};
assert.ok(canPairCarriageways(road,{...road,id:'b'}));
assert.equal(canPairCarriageways(road,{...road,id:'b',name:'Other'}),false);
assert.equal(canPairCarriageways(road,{...road,id:'b',oneway:'no'}),false);
const p=(e:number,s:number)=>({e,s});
const a=p(0,0),b=p(20,0),c=p(12,8),d=p(5,8);
const span=finiteMedianSpan(a,b,c,d,3,3);assert.ok(span);
assert.equal(span.lo,.25);assert.equal(span.hi,.6);assert.ok(Math.abs(span.width-1.88)<1e-9);
assert.equal(finiteMedianSpan(a,b,d,c,3,3),null);
assert.equal(finiteMedianSpan(a,b,p(30,8),p(25,8),3,3),null);
const seg=(z:number,halfW:number)=>({ax:0,az:z,bx:20,bz:z,len:20,halfW});
assert.ok(sidewalkVehicleCut(seg(0,3),seg(6,3),1,1.55,-.025));
assert.equal(sidewalkVehicleCut(seg(0,3),seg(7.55,3),1,1.55,-.025),null);
const my=111132,mx=111320;
const base:MedianStripSpec={roadId:'a',roadName:'Main Median',ax:0,az:0,bx:0,bz:10,lat1:0,lon1:0,lat2:-10/my,lon2:0,widthM:2,yStart:1,yEnd:1,aslStart:1,aslEnd:1};
const chain=markExposedMedianEnds([base,{...base,az:10,bz:20,lat1:-10/my,lat2:-20/my}]);
assert.equal(chain[0].roundStart,true);assert.equal(chain[0].roundEnd,false);
assert.equal(chain[1].roundStart,false);assert.equal(chain[1].roundEnd,true);
const cap=markExposedMedianEnds([base])[0],buf=createPosNormUvBuf(),turf=createPosNormUvBuf(),strips:SurfaceStripCollider[]=[];
emitMedianGeometry(cap,buf,turf,strips,createRoadSurfaceProjector(0,0,my,mx));
const mesh=new T.Mesh(toBufferGeometry(buf)!,new T.MeshBasicMaterial({side:T.DoubleSide}));
for(const [x,z,expected] of [[0,.1,true],[.95,.05,false],[.9,5,true],[0,-.1,false]] as const){
 const hit=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObject(mesh)[0];
 const support=deckTriangleElevation(strips[0].triangles!,-z/my,x/mx);
 assert.equal(!!hit,expected);assert.equal(support!==null,expected);
 if(hit&&support!==null)assert.ok(Math.abs(support-hit.point.y)<.001);
}
mesh.geometry.dispose();mesh.material.dispose();
console.log('Finite opposing carriageway pairing, parallel sidewalk exclusion and rounded median mesh/support PASS');
