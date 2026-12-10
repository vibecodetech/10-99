/**
 * File: tests/split-roundabout-ownership.ts — actual multi-way roundabout.
 * Node assert/fs, Three.js; depends on chunkCorridorTopology.ts,
 * roundaboutSourceAssembly.ts, chunkRoundaboutBuilder.ts, chunkRoadBuilder.ts,
 * medianRoadFootprint.ts, roadMarkingPolicy.ts, localWgs84Metric.ts,
 * pedestrianDeckSupport.ts. Consumer validateGeometry.mjs.
 * Controlled flat grade and immutable archived Therese Felix source ways.
 * Test one ring and one island, exact mesh/support, no duplicate ownership,
 * no invented island for incomplete or ambiguous sources. Local metres/WGS84.
 * No surveyed radii, actual terrain or browser acceptance. Deterministic.
 * Knowledge recording-audit-register.md; CHANGELOG v0.1.97 candidate.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {roadTopFootprints} from '../src/planet/medianRoadFootprint.ts';
import {shouldDrawOpposingCenterline} from '../src/planet/roadMarkingPolicy.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';

const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r8_c5.json','utf8')) as Record<string,NarcoChunkData>;
const archive=pack.bz_r89_c57,ids=['w_25982009','w_979913183','w_1219109668'];
const roads=ids.map(id=>archive.roads.find(r=>r.id===id)!);
assert.ok(roads.every(Boolean));
const original=JSON.stringify(roads),lat=17.4957,lon=-88.199,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat),pipe={sampleElevation:()=>2};
const chunk={...archive,roads,buildings:[],waterways:[],naturalAreas:[],pois:[]};
const resolve=(c:NarcoChunkData)=>resolveChunkCorridorTopology(c,lat,lon,my,mx,pipe);
const top=resolve(chunk);
assert.equal(top.roundabouts.length,1);
const rb=top.roundabouts[0];
assert.deepEqual([...rb.sourceRoadIds!].sort(),[...ids].sort());
assert.equal(rb.roadId,[...ids].sort()[0]);
assert.ok(rb.curve?.circular&&rb.curve.sourceClosed&&!rb.curve.measured);
assert.ok(rb.info.avgR>16&&rb.info.avgR<18);
assert.equal(JSON.stringify(roads),original,'source coordinates immutable');
assert.ok(top.roads.every(r=>r.roundabout===rb));
const ctx={junctions:top.junctions,landings:new Map(),roundabouts:top.roundabouts};
for(const r of top.roads)assert.equal(roadTopFootprints(r,ctx).length,r.road.id===rb.roadId?2*rb.curve!.segments:0);
const built=buildChunkRoadsGeometry(chunk,lat,lon,my,mx,pipe,top);
assert.equal(built.roundabouts.length,1);
assert.equal(built.strips.filter(s=>s.kind==='roundabout').length,rb.curve.segments);
assert.ok(built.asphalt);
const material=new T.MeshBasicMaterial({side:T.DoubleSide}),mesh=new T.Mesh(built.asphalt,material);
const tris=built.strips.filter(s=>s.kind==='roundabout').flatMap(s=>s.triangles??[]);
let probes=0;
for(const fraction of [.2,.5,.8])for(let i=0;i<24;i++){
 const a=(i+.371)*Math.PI/12,r=rb.innerRadiusM+(rb.outerRadiusM-rb.innerRadiusM)*fraction;
 const x=rb.info.cx+r*Math.cos(a),z=rb.info.cz+r*Math.sin(a);
 const hits=new T.Raycaster(new T.Vector3(x,20,z),new T.Vector3(0,-1,0)).intersectObject(mesh).filter(h=>h.face&&h.face.normal.y>.5);
 const y=deckTriangleElevation(tris,lat-z/my,lon+x/mx);
 assert.equal(hits.length,1,'one circulating road at '+x+','+z);
 assert.ok(y!==null&&Math.abs(y-hits[0].point.y-(x*x+z*z)/(2*WGS84_MEAN_RADIUS))<.003);probes++;
}
assert.equal(deckTriangleElevation(tris,rb.info.lat,rb.info.lon),null,'no vehicle support in island');
// Real full archive must resolve the same single ring with approaches present.
const full=resolve(archive),matched=full.roundabouts.filter(r=>ids.includes(r.roadId));
assert.equal(matched.length,1);assert.equal(matched[0].sourceRoadIds?.length,3);
// Incomplete and branched cycles must not become artificial circular islands.
assert.equal(resolve({...chunk,roads:roads.slice(0,2)}).roundabouts.length,0);
assert.equal(resolve({...chunk,roads:[...roads,{...roads[0],id:'duplicate-arc'}]}).roundabouts.length,0);
assert.ok(roads.every(r=>!shouldDrawOpposingCenterline(r)));
const reversed=resolve({...chunk,roads:[...roads].reverse()});
assert.equal(reversed.roundabouts[0].roadId,rb.roadId);
assert.ok(Math.hypot(reversed.roundabouts[0].info.cx-rb.info.cx,reversed.roundabouts[0].info.cz-rb.info.cz)<1e-8);
for(const g of Object.values(built))if(g instanceof T.BufferGeometry)g.dispose();
material.dispose();
console.log('Actual Therese Felix assembled ring '+JSON.stringify({members:ids,owner:rb.roadId,radiusM:rb.info.avgR,coreProbes:probes,islands:built.roundabouts.length}));
