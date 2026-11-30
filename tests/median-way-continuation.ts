/**
 * File: tests/median-way-continuation.ts — opposing archive way seam regression.
 * Engineering fixtures; node assert/fs, three, medianEndCaps.ts,
 * chunkMedianGeometry.ts, roadSurfaceTriangles.ts, pedestrianDeckSupport.ts,
 * chunkGeometryUtils.ts, chunkCorridorTypes.ts, chunkCorridorTopology.ts,
 * localWgs84Metric.ts. Consumer validateGeometry.mjs. Metres/WGS84.
 * Verify shared concrete and grass mesh/support, negative unmatched/cut/
 * displaced/ambiguous junctions and actual archive diagnostics. Flat DEM;
 * no survey, browser acceptance or source mutation.
 * Knowledge recording-audit-register.md; CHANGELOG v0.1.89 candidate.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {markExposedMedianEnds} from '../src/planet/medianEndCaps.ts';
import {emitMedianGeometry} from '../src/planet/chunkMedianGeometry.ts';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {MedianStripSpec,JunctionNodeInfo} from '../src/planet/chunkCorridorTypes.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';

const my=111132,mx=111320;
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
const node:JunctionNodeInfo={key:'opponent-seam',count:1,maxHalfW:3,y:1,rawElev:1,
 lat:-10/my,lon:10/mx,e:10,s:10,maxLayer:.14,insideRoundabout:false,
 continuation:{aId:'opponent-a',bId:'opponent-b',aEnd:false,bEnd:true,a:{nx:0,nz:-1,scale:1},b:{nx:0,nz:-1,scale:1}}};
const nodes=new Map([[node.key,node]]);
for(const width of [1.2,4]){
 const st=(opponentId:string)=>({opponentId,station:1,e:10,s:0,side:1 as const,nx:0,nz:1});
 const a:MedianStripSpec={roadId:'owner',roadName:'Fixture Median',ax:0,az:5,bx:10,bz:5,
 lat1:-5/my,lon1:0,lat2:-5/my,lon2:10/mx,widthM:width,yStart:1,yEnd:1,aslStart:1,aslEnd:1,endStation:st('opponent-a')};
 const b:MedianStripSpec={...a,ax:10,bx:20,lon1:10/mx,lon2:20/mx,startStation:st('opponent-b'),endStation:undefined};
 const before=markExposedMedianEnds([a,b]);
 assert.ok(before[0].roundEnd&&before[1].roundStart);
 const after=markExposedMedianEnds([a,b],nodes);
 assert.ok(after[0].endJoin);assert.equal(after[0].endJoin,after[1].startJoin);
 assert.equal(after[0].roundEnd,false);assert.equal(after[1].roundStart,false);
 const build=(ms:MedianStripSpec[])=>{
  const curb=createPosNormUvBuf(),turf=createPosNormUvBuf(),strips:SurfaceStripCollider[]=[];
  for(const m of ms)emitMedianGeometry(m,curb,turf,strips,createRoadSurfaceProjector(0,0,my,mx));
  return {meshes:[curb,turf].filter(v=>v.pos.length).map(v=>new T.Mesh(toBufferGeometry(v)!,mat)),strips};
 };
 const old=build(before),next=build(after);
 // Probe the actual gap alongside the old rounded caps, not just the
 // centerline where two independent caps could happen to touch.
 for(const x of [9.95,10,10.05])for(const side of [-1,1]){
  const z=5+side*width*.35;
  const hit=(v:typeof old)=>new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObjects(v.meshes).find(h=>h.face&&h.face.normal.y>.5);
  const support=(v:typeof old)=>Math.max(...v.strips.map(s=>deckTriangleElevation(s.triangles??[],-z/my,x/mx)??-Infinity));
  assert.equal(!!hit(old),false);assert.equal(Number.isFinite(support(old)),false);
  const h=hit(next);assert.ok(h);assert.ok(Math.abs(h.point.y-support(next))<.001);
 }
 for(const wrong of [new Map(),new Map([[node.key,{...node,e:10.1}]]),new Map([[node.key,{...node,count:3}]]),new Map([[node.key,{...node,insideRoundabout:true}]])]){
  assert.equal(markExposedMedianEnds([a,b],wrong)[0].endJoin,undefined);
 }
 assert.equal(markExposedMedianEnds([a,{...b,startStation:undefined}],nodes)[0].endJoin,undefined);
 for(const v of [old,next])for(const m of v.meshes)m.geometry.dispose();
}
// Archive-only diagnostic: count verified source-ID changes; no assertion
// that a particular photographed island has been completely reconstructed.
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const lat=17.5077,lon=-88.1972,metric=localWgs84Metric(lat);
const top=resolveChunkCorridorTopology(pack.bz_r90_c57,lat,lon,metric.metersPerLat,metric.metersPerLon,{sampleElevation:()=>2});
const matches=top.medians.flatMap(a=>a.endJoin&&a.endStation?top.medians.filter(b=>b.startJoin===a.endJoin&&b.startStation&&b.startStation.opponentId!==a.endStation!.opponentId).map(b=>({roadId:a.roadId,from:a.endStation!.opponentId,to:b.startStation!.opponentId,lat:a.lat2,lon:a.lon2})):[]);
console.log('Archived verified median opposing-way seams '+JSON.stringify(matches));
mat.dispose();
console.log('Median opposing-way continuity: 12 before/after concrete and grass mesh/support probes; false continuation and cut controls PASS');
