/**
 * File: tests/roundabout-approach-sidewalks.ts — owner route MS212549 regression.
 * Depends on fs/assert, three, corridorObstacleIndex.ts, roundaboutApproachSidewalks.ts,
 * chunkCorridorTopology.ts, chunkRoadBuilder.ts, localWgs84Metric.ts,
 * pedestrianDeckSupport.ts, worldRegistryTypes.ts, constants.ts.
 * Consumer scripts/validateGeometry.mjs. Actual archived bz_r90_c57 roads,
 * buildings and waterways; flat controlled DEM, local metres/WGS84.
 * Contract: positive new visible/support coverage vs old whole-zone
 * sidewalk suppression at measured roundabout approaches; no new support
 * within circulating disk, exact mesh height. No surveyed route or browser
 * acceptance. v0.1.77 grade-separated median exclusion controls.
 * Knowledge recording-audit-register.md; CHANGELOG v0.1.71.
 */
import assert from 'node:assert/strict';
import {medianGradesCompatible,finiteMedianSpan} from '../src/planet/medianPairPolicy.ts';
import {CorridorObstacleIndex} from '../src/planet/corridorObstacleIndex.ts';
import fs from 'node:fs';
import * as T from 'three';
import {roundaboutRibbonCut} from '../src/planet/roundaboutApproachSidewalks.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
// Independent inclusive linear oracle for indexed obstacle clearance.
const boxes=Array.from({length:600},(_,i)=>({minX:i%30*41-600,maxX:i%30*41-591,minZ:Math.floor(i/30)*43-400,maxZ:Math.floor(i/30)*43-389}));
boxes.push({minX:-5000,maxX:5000,minZ:800,maxZ:801});
const index=new CorridorObstacleIndex(boxes);
for(let i=0;i<1200;i++){const x=i*97%1600-800,z=i*71%1200-500,q={minX:x,maxX:x+i%7,minZ:z,maxZ:z+i%13};assert.equal(index.intersects(q),boxes.some(a=>a.minX<=q.maxX&&a.maxX>=q.minX&&a.minZ<=q.maxZ&&a.maxZ>=q.minZ));}
assert.equal(index.intersects({minX:-591,maxX:-591,minZ:-389,maxZ:-389}),true);
assert.equal(index.intersects({minX:-10000,maxX:10000,minZ:-10000,maxZ:10000}),true);
assert.throws(()=>index.intersects({minX:NaN,maxX:1,minZ:0,maxZ:1}),RangeError);
const cut=roundaboutRibbonCut({x:-10,z:0},{x:10,z:0},{x:0,z:0},5);
assert.deepEqual(cut,[.25,.75]);
assert.equal(roundaboutRibbonCut({x:-10,z:6},{x:10,z:6},{x:0,z:0},5),null);
assert.deepEqual(roundaboutRibbonCut({x:0,z:0},{x:2,z:0},{x:0,z:0},5),[0,1]);
// Finite opposing road grade controls; existing archived mesh/support probes remain.
const ga={e:0,s:0,y:2},gb={e:20,s:0,y:2},gc={e:20,s:8,y:2},gd={e:0,s:8,y:2};
const gs=finiteMedianSpan(ga,gb,gc,gd,3,3);assert.ok(gs);
assert.equal(medianGradesCompatible(ga,gb,gc,gd,0,0,gs.lo,gs.hi),true);
assert.equal(medianGradesCompatible(ga,gb,{...gc,y:4},{...gd,y:4},0,0,gs.lo,gs.hi),false);
assert.equal(medianGradesCompatible(ga,gb,{...gc,y:3},gd,0,0,gs.lo,gs.hi),false);
assert.equal(medianGradesCompatible(ga,gb,gc,gd,0,1,gs.lo,gs.hi),false);
// Use the complete source chunk, including actual opposing ways, mapped
// paths, channel obstructions and buildings rather than a fabricated T.
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const chunk=pack.bz_r90_c57,lat=17.506,lon=-88.1963,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat),pipe={sampleElevation:()=>2};
const top=resolveChunkCorridorTopology(chunk,lat,lon,my,mx,pipe);
const rings=top.roundabouts.filter(r=>r.curve?.measured&&r.curve.circular);assert.equal(rings.length,2);
const restored=top.roads.filter(r=>r.roundaboutSidewalkIntervals?.some(Boolean));
assert.ok(restored.length>0,'actual archive must activate new construction');
const ids=new Set(restored.map(r=>r.road.id)),names=new Set(restored.map(r=>(r.road.name||'Urban Street')+' Sidewalk'));
const legacy={...top,roads:top.roads.map(r=>({...r,roundaboutSidewalkIntervals:undefined,
 leftEdgeMode:r.leftEdgeMode.map((m,i)=>r.segInRoundaboutZone[i]?'none' as const:m),
 rightEdgeMode:r.rightEdgeMode.map((m,i)=>r.segInRoundaboutZone[i]?'none' as const:m)}))};
const before=buildChunkRoadsGeometry(chunk,lat,lon,my,mx,pipe,legacy),after=buildChunkRoadsGeometry(chunk,lat,lon,my,mx,pipe,top);
assert.ok(before.curb&&after.curb);
const material=new T.MeshBasicMaterial({side:T.DoubleSide}),mesh=new T.Mesh(after.curb,material);
const old=before.strips.filter(s=>s.kind==='sidewalk').flatMap(s=>s.triangles??[]);
const counts:Record<string,number>={};let gained=0;
for(const s of after.strips){
 if(s.kind!=='sidewalk'||!names.has(s.roadName))continue;
 for(const t of s.triangles??[]){
  const la=(t[0][0]+t[1][0]+t[2][0])/3,lo=(t[0][1]+t[1][1]+t[2][1])/3;
  const x=(lo-lon)*mx,z=(lat-la)*my;
  const ring=rings.find(r=>Math.hypot(x-r.info.cx,z-r.info.cz)<r.outerRadiusM+20);
  if(!ring||deckTriangleElevation(old,la,lo)!==null)continue;
  // New route probes must lie outside the actual measured ring. Check
  // all vertices as well as centroid and compare actual rendered surface.
  for(const [a,o] of t)assert.ok(Math.hypot((o-lon)*mx-ring.info.cx,(lat-a)*my-ring.info.cz)>=ring.outerRadiusM-.001,'new sidewalk inside ring');
  const hit=new T.Raycaster(new T.Vector3(x,20,z),new T.Vector3(0,-1,0)).intersectObject(mesh).find(h=>h.face&&h.face.normal.y>.5);
  const y=deckTriangleElevation([t],la,lo);
  assert.ok(hit&&y!==null);
  assert.ok(Math.abs(hit.point.y+(x*x+z*z)/(2*WGS84_MEAN_RADIUS)-y)<.003);
  counts[ring.roadId]=(counts[ring.roadId]??0)+1;gained++;
 }
}
assert.ok(gained>0,'real route must gain physical sidewalk coverage');
console.log('MS212549 actual archived roundabout approach new mesh/support probes',JSON.stringify({ids:[...ids],gained,counts}));
for(const b of [before,after])for(const v of Object.values(b))if(v instanceof T.BufferGeometry)v.dispose();
material.dispose();
