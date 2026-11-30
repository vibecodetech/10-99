/**
 * File: tests/inferred-sidewalk-fragments.ts — finite disconnected inference.
 * Engineering tests, synthetic metre fixtures and immutable actual Belize archive.
 * Depends on node fs/assert, three, inferredSidewalkFragments.ts,
 * roadSidewalkSpans.ts, chunkCorridorTopology.ts, chunkRoadBuilder.ts,
 * roadSurfaceTriangles.ts, chunkGeometryUtils.ts, pedestrianDeckSupport.ts,
 * localWgs84Metric.ts and worldRegistryTypes.ts. Consumer validateGeometry.mjs.
 * Independent mesh/support positive and negative rays; mapped/explicit/end
 * controls, multi-segment continuity, actual archive diagnostics. Flat DEM,
 * no survey or browser acceptance. Knowledge recording-audit-register.md.
 * CHANGELOG v0.1.85 candidate.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {pruneIsolatedInferredSidewalks} from '../src/planet/inferredSidewalkFragments.ts';
import {emitRoadSidewalkSpans} from '../src/planet/roadSidewalkSpans.ts';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {ResolvedRoadCorridor} from '../src/planet/chunkCorridorTypes.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';

const my=111132,mx=111320;
function road(id:string,xs:number[],z=0,foot=false):ResolvedRoadCorridor{
 const coords=xs.map(x=>[-z/my,x/mx] as [number,number]),n=xs.length-1,width=foot?2:6;
 return {road:{id,name:id,highway:foot?'footway':'secondary',surface:'concrete',bridge:false,width,ref:'',coords},
  pts:xs.map((e,i)=>({e,s:z,y:2,rawElev:2,curveDrop:0,lat:coords[i][0],lon:coords[i][1],key:id+i,overCanal:false})),
  width,halfW:width/2,layerY:0,isFootway:foot,isMajor:!foot,isResidential:false,roundabout:null,
  leftEdgeMode:Array(n).fill('sidewalk'),rightEdgeMode:Array(n).fill('sidewalk'),
  leftSidewalkBreaks:Array.from({length:n},()=>[]),rightSidewalkBreaks:Array.from({length:n},()=>[]),
  segIsCulvert:Array(n).fill(false),segInRoundaboutZone:Array(n).fill(false)};
}
const fixture=()=>{const r=road('fixture',[0,20]);r.rightSidewalkBreaks[0]=[[.2,.4],[.6,.8]];return r;};
const p=(x:number,z:number,y=2)=>({x,z,y});
const o=(x:number,z:number)=>({...p(x,z,2.16),lat:-z/my,lon:x/mx,asl:2.16});
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
function built(r:ResolvedRoadCorridor){
 const buf=createPosNormUvBuf(),strips:SurfaceStripCollider[]=[];
 emitRoadSidewalkSpans({rc:r,i:0,segLen:20,trimStart:0,trimEnd:0,step:.16,width:1.55,v0:0,v1:2.5,
  left:[p(0,-3),p(20,-3),o(0,-4.55),o(20,-4.55)],right:[p(0,3),p(20,3),o(0,4.55),o(20,4.55)],
  landing:false,curb:buf,strips,supportTriangles:createRoadSurfaceProjector(0,0,my,mx)});
 return {mesh:new T.Mesh(toBufferGeometry(buf)!,mat),triangles:strips.flatMap(s=>s.triangles??[])};
}
const r=fixture(),before=built(r),removed=pruneIsolatedInferredSidewalks([r],new Map(),new Map()),after=built(r);
assert.equal(removed.length,1);assert.equal(removed[0].left,false);
assert.deepEqual([removed[0].lo,removed[0].hi],[.4,.6]);
// Independent upward-face ray and geographic support: remove the center
// slab while retaining legitimate connected sidewalks on both sides.
for(const [x,z,oldExpected,newExpected] of [[10,3.75,true,false],[2,3.75,true,true],[18,3.75,true,true],[10,-3.75,true,true],[6,3.75,false,false]] as const){
 for(const [v,expected] of [[before,oldExpected],[after,newExpected]] as const){
  const hit=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObject(v.mesh).find(h=>h.face&&h.face.normal.y>.5);
  const h=deckTriangleElevation(v.triangles,-z/my,x/mx);
  assert.equal(!!hit,expected);assert.equal(h!==null,expected);
 }
}
assert.equal(pruneIsolatedInferredSidewalks([r],new Map(),new Map()).length,0);
const explicit=fixture();explicit.road.sidewalk='both';
assert.equal(pruneIsolatedInferredSidewalks([explicit],new Map(),new Map()).length,0);
assert.equal(pruneIsolatedInferredSidewalks([fixture(),road('mapped',[8,12],4,true)],new Map(),new Map()).length,0);
// A four metre island spanning multiple subdivisions is still one
// disconnected component. A whole connected short road is not removed.
const multi=road('multi',[0,8,10,12,20]);
multi.rightSidewalkBreaks[0]=[[.5,1]];multi.rightSidewalkBreaks[3]=[[0,.5]];
assert.equal(pruneIsolatedInferredSidewalks([multi],new Map(),new Map()).length,2);
assert.equal(pruneIsolatedInferredSidewalks([road('short',[0,4])],new Map(),new Map()).length,0);
const long=road('long',[0,40]);long.rightSidewalkBreaks[0]=[[.1,.2],[.5,.6]];
assert.equal(pruneIsolatedInferredSidewalks([long],new Map(),new Map()).length,0);
before.mesh.geometry.dispose();after.mesh.geometry.dispose();
// Actual archive: verify every removed interval remains excluded by the
// production topology; compare pre/post real emitted mesh at recorded centers.
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const chunk=pack.bz_r90_c57,lat=17.5043,lon=-88.1964,metric=localWgs84Metric(lat),pipe={sampleElevation:()=>2};
const top=resolveChunkCorridorTopology(chunk,lat,lon,metric.metersPerLat,metric.metersPerLon,pipe);
const records=top.inferredSidewalkRemovals??[];
const legacy={...top,roads:top.roads.map(r=>({...r,leftSidewalkBreaks:r.leftSidewalkBreaks.map(q=>[...q]),rightSidewalkBreaks:r.rightSidewalkBreaks.map(q=>[...q])}))};
for(const q of records){
 const r=legacy.roads.find(r=>r.road.id===q.roadId)!;
 const cuts=(q.left?r.leftSidewalkBreaks:r.rightSidewalkBreaks)[q.i];
 // Planner appends exactly one new cut for each removed surviving interval.
 const k=cuts.findLastIndex(v=>v[0]===q.lo&&v[1]===q.hi);assert.ok(k>=0);cuts.splice(k,1);
}
const old=buildChunkRoadsGeometry(chunk,lat,lon,metric.metersPerLat,metric.metersPerLon,pipe,legacy);
const next=buildChunkRoadsGeometry(chunk,lat,lon,metric.metersPerLat,metric.metersPerLon,pipe,top);
const oldTriangles=old.strips.filter(s=>s.kind==='sidewalk').flatMap(s=>s.triangles??[]);
const newTriangles=next.strips.filter(s=>s.kind==='sidewalk').flatMap(s=>s.triangles??[]);
const oldMesh=old.curb?new T.Mesh(old.curb,mat):null,newMesh=next.curb?new T.Mesh(next.curb,mat):null;
const evidence:object[]=[];
for(const q of records){
 const la=lat-q.z/metric.metersPerLat,lo=lon+q.x/metric.metersPerLon;
 // Do not label an overlapping legitimate replacement surface a removed slab.
 const h=deckTriangleElevation(oldTriangles,la,lo);
 if(h===null||deckTriangleElevation(newTriangles,la,lo)!==null||!oldMesh||!newMesh)continue;
 const ray=new T.Raycaster(new T.Vector3(q.x,20,q.z),new T.Vector3(0,-1,0));
 const hits=(m:T.Mesh)=>ray.intersectObject(m).filter(v=>v.face&&v.face.normal.y>.5);
 if(!hits(oldMesh).length||hits(newMesh).length)continue;
 evidence.push({roadId:q.roadId,lat:la,lon:lo,lengthM:q.lengthM});
 if(evidence.length>=12)break;
}
console.log('Isolated inferred sidewalk actual archive '+JSON.stringify({removedSpans:records.length,confirmedMeshAndSupportAbsence:evidence}));
for(const b of [old,next])for(const g of Object.values(b))if(g instanceof T.BufferGeometry)g.dispose();
mat.dispose();
console.log('Disconnected inferred sidewalk synthetic mesh/support and protected connectivity controls PASS');
