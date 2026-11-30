/**
 * File: tests/curb-finish-policy.ts — global finish selection and geometry parity.
 * Engineering fixture; node assert/fs, three, curbFinishPolicy.ts,
 * chunkRoadBuilder.ts, localWgs84Metric.ts, worldRegistryTypes.ts,
 * pedestrianDeckSupport.ts. Consumer validateGeometry.mjs.
 * Synthetic global side/roundabout evidence plus archived Belize controls.
 * WGS84/local metres. No browser, survey, source changes or external IO.
 * Tests absence of invented paint, explicit override, same physical surfaces,
 * and actual archived outer red geometry. Knowledge recording-audit-register.md.
 * CHANGELOG v0.1.86 candidate.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {resolveCurbFinish,resolveMedianFinish} from '../src/world/curbFinishPolicy.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import type {NarcoChunkData,NarcoRoad} from '../src/world/worldRegistryTypes.ts';
import type {MedianStripSpec} from '../src/planet/chunkCorridorTypes.ts';

const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const chunk=pack.bz_r90_c57,lat=17.5043,lon=-88.1964,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat),pipe={sampleElevation:()=>2};
const evidence=(finish:'red'|'yellow'|'concrete')=>({finish,source:'controlled fixture observation'});
const base:NarcoRoad={id:'global-straight',name:'Fixture',ref:'',highway:'secondary',width:6,bridge:false,surface:'concrete',sidewalk:'both',coords:[[lat,lon],[lat,lon+30/mx]]};
const fixture=(roads:NarcoRoad[]):NarcoChunkData=>({...chunk,roads,buildings:[],waterways:[],naturalAreas:[],pois:[]});
const build=(roads:NarcoRoad[])=>buildChunkRoadsGeometry(fixture(roads),lat,lon,my,mx,pipe);
const neutral=build([base]),painted=build([{...base,curbFinishes:{left:evidence('red'),right:evidence('yellow')}}]);
assert.equal(resolveCurbFinish(base,'left').finish,'unknown');
assert.equal(neutral.redCurb,null);assert.equal(neutral.yellowCurb,null);
assert.ok(painted.redCurb&&painted.yellowCurb&&neutral.curb&&painted.curb);
assert.deepEqual(painted.curb.getAttribute('position').array,neutral.curb.getAttribute('position').array);
assert.deepEqual(painted.strips,neutral.strips);
// Road direction east: left is north (negative local z), right is south.
// Paint is on narrow curb edges, never the full sidewalk.
const red=painted.redCurb.getAttribute('position'),yellow=painted.yellowCurb.getAttribute('position');
for(let i=0;i<red.count;i++)assert.ok(red.getZ(i)<0);
for(let i=0;i<yellow.count;i++)assert.ok(yellow.getZ(i)>0);
assert.ok(Math.max(...Array.from({length:red.count},(_,i)=>red.getZ(i)))-Math.min(...Array.from({length:red.count},(_,i)=>red.getZ(i)))<=.123);
assert.equal(resolveCurbFinish({...base,curbFinishes:{left:evidence('concrete')}},'left').basis,'explicit');
assert.throws(()=>resolveCurbFinish({...base,curbFinishes:{left:{finish:'red',source:''}}},'left'),/Invalid curb finish evidence/);
// Unknown roundabout lip is neutral. Painted lip is rebatched, not a second
// solid. Independent upward ray on the same outer island section and support.
const ring=chunk.roads.find(r=>r.id==='w_25976873')!;
const ringPlain=build([ring]),ringPaint=build([{...ring,curbFinishes:{roundaboutIsland:evidence('yellow')}}]);
assert.equal(ringPlain.redCurb,null);assert.equal(ringPlain.yellowCurb,null);
assert.ok(ringPaint.yellowCurb&&ringPlain.curb);
const island=ringPaint.roundabouts[0],radius=island.innerRadiusM-.06;
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
const meshes=[new T.Mesh(ringPlain.curb,mat),new T.Mesh(ringPaint.yellowCurb,mat)];
const supports=[ringPlain,ringPaint].map(b=>b.disks.find(d=>d.name.endsWith(' Island'))?.triangles??[]);
for(const a of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
 const x=island.centerEast+radius*Math.cos(a),z=island.centerSouth+radius*Math.sin(a);
 const ray=new T.Raycaster(new T.Vector3(x,20,z),new T.Vector3(0,-1,0));
 const hits=meshes.map(m=>ray.intersectObject(m).find(h=>h.face&&h.face.normal.y>.5));
 assert.ok(hits[0]&&hits[1]);assert.ok(Math.abs(hits[0].point.y-hits[1].point.y)<.001);
 const h=supports.map(t=>deckTriangleElevation(t,lat-z/my,lon+x/mx));
 assert.ok(h[0]!==null&&h[1]!==null&&Math.abs(h[0]-h[1])<.001);
}
// Explicit median owner finish is independent from side finish.
const m:MedianStripSpec={roadId:base.id,roadName:'fixture',ax:0,az:0,bx:5,bz:0,lat1:lat,lon1:lon,lat2:lat,lon2:lon+5/mx,widthM:2,yStart:2,yEnd:2,aslStart:2,aslEnd:2};
assert.equal(resolveMedianFinish(m,{...base,curbFinishes:{median:evidence('red')}}).finish,'red');
assert.equal(resolveMedianFinish(m,base).finish,'unknown');
// Real archived red outer candidate. Check actual production geometry, not
// just the policy's return value, using the complete source chunk.
const west=chunk.roads.find(r=>r.id==='w_1157114445')!;
const actual=buildChunkRoadsGeometry(chunk,lat,lon,my,mx,pipe);
const actualNeutral=buildChunkRoadsGeometry({...chunk,roads:chunk.roads.map(r=>r.id===west.id?{...r,curbFinishes:{...r.curbFinishes,right:evidence('concrete')}}:r)},lat,lon,my,mx,pipe);
const count=(g:T.BufferGeometry|null)=>g?.getAttribute('position').count??0;
assert.ok(count(actual.redCurb)>count(actualNeutral.redCurb),'archived western outer curb must actually emit red paint');
assert.deepEqual(actual.strips,actualNeutral.strips);
console.log('Global curb finish policy: side-specific paint, neutral unknown, roundabout physical parity; archived Belcan outer red additional vertices '+(count(actual.redCurb)-count(actualNeutral.redCurb)));
for(const b of [neutral,painted,ringPlain,ringPaint,actual,actualNeutral])for(const g of Object.values(b))if(g instanceof T.BufferGeometry)g.dispose();
mat.dispose();
