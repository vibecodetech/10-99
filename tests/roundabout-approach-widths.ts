/**
 * File: tests/roundabout-approach-widths.ts — MS212549 recorded route regression.
 * Depends on node fs/assert, three, roundaboutApproachWidthEvidence.ts,
 * roadDimensionPolicy.ts, chunkCorridorTopology.ts, chunkRoadBuilder.ts,
 * localWgs84Metric.ts, pedestrianDeckSupport.ts, constants.ts, worldRegistryTypes.ts.
 * Consumer scripts/validateGeometry.mjs. Local metre/WGS84 chart, flat DEM
 * fixture, exact archived bz_r90_c57 source. No survey or browser acceptance.
 * Contract: four narrow connector widths are retained and new explicit
 * evidence wins; actual full-source road mesh and physical support release
 * former widened road footprint without losing centerline road support.
 * Knowledge recording-audit-register.md; CHANGELOG v0.1.75. Candidate.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {archivedNorthernApproachWidth} from '../src/world/roundaboutApproachWidthEvidence.ts';
import {resolveRoadDimensions} from '../src/planet/roadDimensionPolicy.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
import type {NarcoChunkData,NarcoRoad} from '../src/world/worldRegistryTypes.ts';
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const chunk=pack.bz_r90_c57,ids=new Set(['w_553113462','w_553113463','w_1157118197','w_1157118198']);
const sources=chunk.roads.filter(r=>ids.has(r.id));assert.equal(sources.length,4);
// Verify width precedence against exact archived identities, not a generic
// narrow road fixture. Contradictory/changed source data retains normal policy.
for(const r of sources){
 assert.equal(archivedNorthernApproachWidth(r),4);
 assert.deepEqual(resolveRoadDimensions(r),{widthM:4,basis:'legacy-estimate',pedestrianDeck:false});
 assert.equal(resolveRoadDimensions({...r,id:'unrelated'}).widthM,7.4);
 assert.equal(resolveRoadDimensions({...r,width:5.2,widthEvidence:{source:'osm_width',value:'5.2'}}).widthM,5.2);
 assert.equal(archivedNorthernApproachWidth({...r,oneway:'no'}),null);
 assert.equal(archivedNorthernApproachWidth({...r,coords:r.coords.map(([a,b],i):[number,number]=>[a+(i===0?.000001:0),b])}),null);
}
const lat=17.506,lon=-88.1963,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat),pipe={sampleElevation:()=>2};
const beforeChunk:NarcoChunkData={...chunk,roads:chunk.roads.map((r):NarcoRoad=>ids.has(r.id)?{...r,width:7.4,widthEvidence:{source:'osm_width',value:'7.4'}}:r)};
const beforeTop=resolveChunkCorridorTopology(beforeChunk,lat,lon,my,mx,pipe),afterTop=resolveChunkCorridorTopology(chunk,lat,lon,my,mx,pipe);
for(const id of ids){
 assert.equal(beforeTop.roads.find(r=>r.road.id===id)?.width,7.4);
 assert.equal(afterTop.roads.find(r=>r.road.id===id)?.width,4);
}
const before=buildChunkRoadsGeometry(beforeChunk,lat,lon,my,mx,pipe,beforeTop),after=buildChunkRoadsGeometry(chunk,lat,lon,my,mx,pipe,afterTop);
assert.ok(before.concreteRoad&&after.concreteRoad);
const mat=new T.MeshBasicMaterial({side:T.DoubleSide}),oldMesh=new T.Mesh(before.concreteRoad,mat),newMesh=new T.Mesh(after.concreteRoad,mat);
const roadTriangles=(b:typeof before)=>b.strips.filter(s=>s.kind==='road'||s.kind==='culvert'||s.kind==='roundabout').flatMap(s=>s.triangles??[]);
const old=roadTriangles(before),current=roadTriangles(after);
const source=sources.find(r=>r.id==='w_553113462')!;
const [a,b]=source.coords.map(([la,lo])=>({x:(lo-lon)*mx,z:(lat-la)*my}));
const len=Math.hypot(b.x-a.x,b.z-a.z),nx=-(b.z-a.z)/len,nz=(b.x-a.x)/len;
const ray=(mesh:T.Mesh,x:number,z:number)=>new T.Raycaster(new T.Vector3(x,20,z),new T.Vector3(0,-1,0)).intersectObject(mesh).find(h=>h.face&&h.face.normal.y>.5);
let gained=0;
// The independently selected finite south approach stations are outside
// the measured ring, between neighboring archived road ribbons. At 2.7m
// lateral offset the old 7.4m road owns pavement, the 4m road must not.
for(const t of [.30,.35,.40]){
 for(const offset of [0,-1.5,-2.7]){
  const x=a.x+(b.x-a.x)*t+nx*offset,z=a.z+(b.z-a.z)*t+nz*offset,la=lat-z/my,lo=lon+x/mx;
  const oldY=deckTriangleElevation(old,la,lo),newY=deckTriangleElevation(current,la,lo);
  const oldHit=ray(oldMesh,x,z),newHit=ray(newMesh,x,z);
  assert.ok(oldHit&&oldY!==null,'legacy road probe '+t+' '+offset);
  if(offset===-2.7){
   assert.equal(newY,null,'former widened pavement still has vehicle-road support');
   assert.equal(newHit,undefined,'former widened pavement still has concrete road mesh');
   gained++;
  }else{
   assert.ok(newHit&&newY!==null,'centerline/lane support lost');
   assert.ok(Math.abs(newHit.point.y+(x*x+z*z)/(2*WGS84_MEAN_RADIUS)-newY)<.003);
  }
 }
}
assert.equal(gained,3);
console.log('MS212549 exact northern approach widths: four source ways, 9 actual old/new road mesh/support probes, 3 reclaimed exterior stations');
for(const result of [before,after])for(const g of Object.values(result))if(g instanceof T.BufferGeometry)g.dispose();
mat.dispose();
