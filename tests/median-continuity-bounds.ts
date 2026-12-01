/**
 * File: tests/median-continuity-bounds.ts — finite internal subdivision and
 * spatial broad-phase regressions. Node assert/fs, Three.js; depends on
 * medianSegmentIndex.ts, chunkCorridorTypes.ts, medianEndCaps.ts,
 * medianVehicleOpenings.ts, legacy/legacyMedianGeometry.ts, chunkGeometryUtils.ts,
 * roadSurfaceTriangles.ts, pedestrianDeckSupport.ts, chunkCorridorTopology.ts,
 * localWgs84Metric.ts. Consumer scripts/validateGeometry.mjs.
 * Local metres/WGS84, flat synthetic grade and actual archived route.
 * Verify internal 15cm source subdivision survives only with two real seams;
 * independently raycast grass and concrete across seams. Negative controls
 * reject unsupported micro islands, preserve transverse opening and cap
 * surviving neighbors. Index parity uses brute-force inclusive AABBs.
 * No runtime latency measurements, survey, browser or source mutation.
 * Knowledge recording-audit-register.md/core-dependencies.md; v0.1.98.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {MedianSegmentIndex} from '../src/planet/medianSegmentIndex.ts';
import {resolveDualCarriagewayMedians} from './legacy/legacyMedianPairing.ts';
import {type ResolvedRoadCorridor,type MedianStripSpec} from '../src/planet/chunkCorridorTypes.ts';
import {markExposedMedianEnds} from '../src/planet/medianEndCaps.ts';
import {cutMedianVehicleOpenings} from '../src/planet/medianVehicleOpenings.ts';
import {emitMedianGeometry} from './legacy/legacyMedianGeometry.ts';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import {resolveChunkCorridorTopology} from './legacy/legacyCorridorTopology.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
const my=111132,mx=111320,mat=new T.MeshBasicMaterial({side:T.DoubleSide});
function road(id:string,points:[number,number][],width=6,name='Fixture Boulevard'):ResolvedRoadCorridor{
 const coords=points.map(([e,s]):[number,number]=>[-s/my,e/mx]),n=points.length-1;
 return {road:{id,name,highway:'primary',surface:'asphalt',bridge:false,width,ref:'',oneway:'yes',coords},
 pts:points.map(([e,s],i)=>({e,s,y:1,rawElev:1,curveDrop:0,lat:coords[i][0],lon:coords[i][1],key:id+i,overCanal:false})),
 width,halfW:width/2,layerY:.14,isFootway:false,isMajor:true,isResidential:false,roundabout:null,
 leftEdgeMode:Array(n).fill('sidewalk'),rightEdgeMode:Array(n).fill('sidewalk'),
 leftSidewalkBreaks:Array.from({length:n},()=>[]),rightSidewalkBreaks:Array.from({length:n},()=>[]),
 segIsCulvert:Array(n).fill(false),segInRoundaboutZone:Array(n).fill(false)};
}
function build(ms:MedianStripSpec[]){
 const curb=createPosNormUvBuf(),turf=createPosNormUvBuf(),strips:SurfaceStripCollider[]=[];
 for(const m of ms)emitMedianGeometry(m,curb,turf,strips,createRoadSurfaceProjector(0,0,my,mx));
 return {meshes:[curb,turf].filter(b=>b.pos.length).map(b=>new T.Mesh(toBufferGeometry(b)!,mat)),strips};
}
let probes=0;
function probe(v:ReturnType<typeof build>,x:number,z:number,expected:boolean){
 const hit=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObjects(v.meshes).find(h=>h.face&&h.face.normal.y>.5);
 const y=Math.max(...v.strips.map(s=>deckTriangleElevation(s.triangles??[],-z/my,x/mx)??-Infinity));
 assert.equal(!!hit,expected,'mesh '+x+','+z);assert.equal(Number.isFinite(y),expected,'support '+x+','+z);
 if(hit)assert.ok(Math.abs(hit.point.y-y)<.001);probes++;
}
for(const gap of [7.3,10]){
 const a=road('a',[[0,0],[20,0]]),b=road('b',[[20,gap],[10.15,gap],[10,gap],[0,gap]]);
 const candidates=resolveDualCarriagewayMedians([a,b],my,mx);
 assert.equal(candidates.length,3);
 const tiny=candidates.find(m=>m.tinyContinuity);assert.ok(tiny);
 assert.ok(Math.abs(Math.hypot(tiny.bx-tiny.ax,tiny.bz-tiny.az)-.15)<1e-6);
 const ms=markExposedMedianEnds(candidates),micro=ms.find(m=>m.tinyContinuity);
 assert.ok(micro?.startJoin&&micro.endJoin);assert.equal(ms.length,3);
 const v=build(ms);
 for(const x of [9.99,10.025,10.075,10.125,10.16]){
  for(const z of [gap/2,3.15,gap-3.15])probe(v,x,z,true);
  probe(v,x,2.9,false);
 }
 assert.equal(v.meshes.length,gap>=10?2:1);
 if(gap>=10)assert.ok(v.strips.some(s=>s.kind==='median'&&deckTriangleElevation(s.triangles??[],-gap/2/my,10.075/mx)!==null));
 for(const mesh of v.meshes)mesh.geometry.dispose();
 // Removing a neighbor rejects the tiny segment and restores the surviving
 // cap rather than leaving an unclosed internal boundary.
 assert.equal(markExposedMedianEnds([tiny]).length,0);
 const left=candidates.find(m=>Math.abs(m.bx-10)<1e-7)!;assert.ok(left);
 const pruned=markExposedMedianEnds([left,tiny]);
 assert.equal(pruned.length,1);assert.equal(pruned[0].roundEnd,true);assert.equal(pruned[0].endJoin,undefined);
 // A mapped transverse crossing must never be reconnected by micro recovery.
 const cross=road('cross',[[10.075,-5],[10.075,15]],3,'Cross');
 const opened=build(markExposedMedianEnds(cutMedianVehicleOpenings(candidates,[cross])));
 probe(opened,10.075,gap/2,false);probe(opened,5,gap/2,true);probe(opened,15,gap/2,true);
 for(const mesh of opened.meshes)mesh.geometry.dispose();
}
// Index inclusive AABB equivalence including negatives, exact cell edges,
// duplicate retrieval from several cells, and oversized finite chords.
const points=Array.from({length:1201},(_,i)=>({e:i*5-3000,s:Math.sin(i*.2)*20}));
points.push({e:1e5,s:1e5});
const index=new MedianSegmentIndex(points);
let total=0,returned=0;
for(const [a,b,pad] of [[{e:-32,s:-32},{e:32,s:32},0],[{e:-3000,s:0},{e:-2995,s:0},25],[{e:90000,s:90000},{e:100000,s:100000},0],[{e:-100000,s:-100000},{e:100000,s:100000},0],...Array.from({length:80},(_,i)=>[{e:i*60-2400,s:-4},{e:i*60-2390,s:4},25] as const)] as const){
 const expected=points.slice(0,-1).flatMap((p,i)=>{const q=points[i+1];return Math.max(a.e,b.e)+pad<Math.min(p.e,q.e)||Math.min(a.e,b.e)-pad>Math.max(p.e,q.e)||Math.max(a.s,b.s)+pad<Math.min(p.s,q.s)||Math.min(a.s,b.s)-pad>Math.max(p.s,q.s)?[]:[i];});
 const found=index.query(a,b,pad);assert.deepEqual(found,expected);returned+=found.length;total+=points.length-1;
}
// Actual recorded boulevard archive: independently report micro candidates
// and joined seams. Diagnostic counts are not surveyed footprint acceptance.
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const chunk=pack.bz_r90_c57,lat=17.5000,lon=-88.1989,metric=localWgs84Metric(lat);
const top=resolveChunkCorridorTopology(chunk,lat,lon,metric.metersPerLat,metric.metersPerLon,{sampleElevation:()=>2});
const boulevard=top.medians.filter(m=>m.roadName.includes('Central American Boulevard'));
assert.ok(boulevard.length>0,'recorded corridor must exercise production medians');
console.log('Recorded boulevard median diagnostic '+JSON.stringify({spans:boulevard.length,micro:boulevard.filter(m=>m.tinyContinuity).length,joined:boulevard.filter(m=>m.startJoin||m.endJoin).length}));
console.log('Median continuity bounds: '+probes+' independent mesh/support probes; 84 index/brute-force queries, '+returned+' exact candidates vs '+total+' brute-force pairs PASS');
mat.dispose();
