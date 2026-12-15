/**
 * File tests/deck-grade-clip.ts — finite deck and ground ownership regression.
 * Engineering only, invoked by package.json test:unit. No exports or IO.
 * Uses node:assert/strict, three and exact ../src/planet/ modules imported below.
 * Owns synthetic L2 records and disposable L3 buffers. WGS84 degrees, SI metres.
 * Deterministic. Assertions reject overlap, lost underpasses or unsupported paint.
 * No parcel survey or browser acceptance. R230 implemented. See r230-audit.md
 * and CHANGELOG.md. City archive replay in tests/city-landing-smoke.ts.
 */
import assert from 'node:assert/strict';
import * as T from 'three';
import {createDeckGradeClip} from '../src/planet/deckGradeClip.ts';
import {createPavementExclusionIndex,clipPavementTop} from '../src/planet/civilPavementClip.ts';
import {createRoadSurfaceProjector,type RoadSurfaceQuad} from '../src/planet/roadSurfaceTriangles.ts';
import {createJunctionGapIndex} from '../src/planet/junctionGapGeometry.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {signedPolygonArea} from '../src/planet/finitePolygonDifference.ts';
import type {NarcoChunkData,NarcoRoad} from '../src/world/worldRegistryTypes.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';

const lat=17,lon=-88,my=111132,mx=106000;
const coord=(x:number,z:number):[number,number]=>[lat-z/my,lon+x/mx];
const project=createRoadSurfaceProjector(lat,lon,my,mx);
// Define a 40 square metre sloping approach and an independently graded deck.
const quad=(offset:number,rise:number):RoadSurfaceQuad=>[
 {x:0,y:offset,z:-2},{x:0,y:offset,z:2},
 {x:10,y:offset+rise,z:2},{x:10,y:offset+rise,z:-2}
];
const strip=(h:number,r:number):SurfaceStripCollider=>({
 lat1:lat,lat2:lat,lon1:lon,lon2:lon+10/mx,kind:'bridge',isElevated:true,
 halfWidthM:2,startElevM:h,endElevM:h+r,roadName:'Fixture',roadWidthM:4,
 triangles:project(...quad(h,r))
});
const clip=(h:number,r:number)=>clipPavementTop(quad(0,1),null,createPavementExclusionIndex([]),
 createDeckGradeClip([strip(h,r)],lat,lon,my,mx));
// A parallel upper level keeps all support. A ramp with one metre relative
// rise owns only the first 35 percent, even when the road itself slopes.
assert.deepEqual(clip(0,1),[]);
assert.equal(clip(4,1),null);
assert.equal(clip(-4,1),null);
const residual=clip(0,2);
assert.ok(residual);
assert.ok(Math.abs(residual.reduce((n,t)=>n+Math.abs(signedPolygonArea(t)),0)-26)<1e-6);
for(const t of residual)for(const p of t)assert.ok(Math.abs(p.y-p.x/10)<1e-8);
assert.throws(()=>clip(NaN,0),/Invalid deck support/);
assert.throws(()=>createDeckGradeClip([],lat,lon,0,mx),/Invalid deck chart/);
// A landing reserves the residual fan only at a compatible height.
const node={lat,lon,key:'x',e:0,s:0,y:0,rawElev:0,maxLayer:0,maxHalfW:3,count:2,insideRoundabout:false};
for(const kind of ['bridge','culvert'] as const){
 const query=(y:number)=>createJunctionGapIndex([{...strip(y,0),kind,isElevated:kind==='bridge'}],lat,lon,my,mx)(node);
 assert.ok(query(0).length>0);
 assert.equal(query(5).length,0);
}
const road:NarcoRoad={id:'b',highway:'residential',name:'Fixture',ref:'',bridge:true,width:4,surface:'concrete',coords:[coord(-10,0),coord(10,0)]};
const chunk:NarcoChunkData={id:'fixture',row:0,col:0,bounds:{minLat:16.99,maxLat:17.01,minLon:-88.01,maxLon:-87.99},roads:[],buildings:[],waterways:[],naturalAreas:[],pois:[]};
const build=(roads:NarcoRoad[],buildings:NarcoChunkData['buildings']=[])=>buildChunkRoadsGeometry({...chunk,roads,buildings},lat,lon,my,mx,{sampleElevation:()=>3});
// Verify real output batches independently of the material selector.
for(const surface of ['concrete','gravel','asphalt']){
 const g=build([{...road,surface}]);
 assert.ok(g[surface==='concrete'?'concreteRoad':surface==='gravel'?'unpaved':'asphalt']);
 if(surface!=='asphalt')assert.equal(g.asphalt,null);
 assert.equal(g.laneWhite,null);
 assert.ok(g.strips.some(s=>s.kind==='bridge'&&s.triangles?.length));
}
assert.ok(build([{...road,width:7,lanes:2}]).laneWhite);
// A mapped ground path may graze a wall. Retain the open half and exempt
// explicitly indoor geometry. Probe emitted triangles independently of support.
const building={id:'house',kind:'residential',name:'House',center:coord(0,2),height:6,roofShape:'flat',footprint:[coord(-3,0),coord(3,0),coord(3,4),coord(-3,4),coord(-3,0)]};
for(const indoor of [false,true]){
 const g=build([{...road,bridge:false,highway:'footway',width:2,sourceTags:indoor?{indoor:'yes'}:{}}],[building]);
 assert.ok(g.curb);
 const mesh=new T.Mesh(g.curb,new T.MeshBasicMaterial({side:T.DoubleSide}));
 const hit=(z:number)=>new T.Raycaster(new T.Vector3(.1,10,z),new T.Vector3(0,-1,0)).intersectObject(mesh).length>0;
 assert.equal(hit(-.5),true);
 assert.equal(hit(.5),indoor);
 mesh.geometry.dispose();mesh.material.dispose();
}
console.log('PASS deck overlap, grade separation, sloped residual, finish, paint and ground path controls');
// A neighbouring chunk owns this deck. The local approach and fan must
// still leave space for it without publishing duplicate bridge collision.
const approach={...road,id:'approach',bridge:false,coords:[coord(-30,0),coord(-10,0)]};
const foreign=buildChunkRoadsGeometry({...chunk,roads:[road,approach]},lat,lon,my,mx,
 {sampleElevation:()=>3},undefined,id=>id===approach.id);
assert.equal(foreign.strips.some(s=>s.kind==='bridge'),false);
assert.ok(foreign.concreteRoad);
const top=new T.Mesh(foreign.concreteRoad,new T.MeshBasicMaterial({side:T.DoubleSide}));
for(const [x,expected] of [[-10.5,true],[-9.94,false],[-9,false]] as const){
 const hits=new T.Raycaster(new T.Vector3(x,10,.2),new T.Vector3(0,-1,0)).intersectObject(top);
 assert.equal(hits.length>0,expected,'Foreign deck reservation at '+x);
}
top.geometry.dispose();top.material.dispose();
console.log('PASS foreign deck exclusion and sole physical ownership');
