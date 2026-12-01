/**
 * File: tests/median-owner-continuation.ts — directed median owner split.
 * Node assert/fs, Three.js, medianEndCaps.ts, chunkMedianGeometry.ts,
 * roadSurfaceTriangles.ts, pedestrianDeckSupport.ts, chunkGeometryUtils.ts,
 * chunkCorridorTopology.ts, localWgs84Metric.ts and corridor/collision types.
 * Consumer scripts/validateGeometry.mjs. Local metres/WGS84, flat grade.
 * Independent before/after concrete and grass top/support probes at seams;
 * reject missing, reversed, displaced, ambiguous and true intersection nodes.
 * Archive diagnostics are counts, not proof of surveyed or visual accuracy.
 * Deterministic; no IO except archived fixture read, no source changes.
 * Knowledge recording-audit-register.md; CHANGELOG v0.1.95 candidate.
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
const my=111132,mx=111320,mat=new T.MeshBasicMaterial({side:T.DoubleSide});
const node:JunctionNodeInfo={key:'owner-seam',count:1,maxHalfW:3,y:1,rawElev:1,lat:0,lon:10/mx,e:10,s:0,maxLayer:.14,insideRoundabout:false,
 continuation:{aId:'owner-a',bId:'owner-b',aEnd:true,bEnd:false,a:{nx:0,nz:1,scale:1},b:{nx:0,nz:1,scale:1}}};
const other:JunctionNodeInfo={...node,key:'opponent-seam',lat:-10/my,s:10,continuation:{...node.continuation!,aId:'opponent-a',bId:'opponent-b',aEnd:false,bEnd:true}};
function build(ms:MedianStripSpec[]){
 const curb=createPosNormUvBuf(),turf=createPosNormUvBuf(),strips:SurfaceStripCollider[]=[];
 for(const m of ms)emitMedianGeometry(m,curb,turf,strips,createRoadSurfaceProjector(0,0,my,mx));
 return {meshes:[curb,turf].filter(v=>v.pos.length).map(v=>new T.Mesh(toBufferGeometry(v)!,mat)),strips};
}
let probes=0;
for(const width of [1.2,4])for(const both of [false,true]){
 const a:MedianStripSpec={roadId:'owner-a',roadName:'Fixture Median',ax:0,az:5,bx:10,bz:5,lat1:-5/my,lon1:0,lat2:-5/my,lon2:10/mx,widthM:width,yStart:1,yEnd:1,aslStart:1,aslEnd:1,
  endStation:{opponentId:'opponent-a',station:3,e:10,s:0,side:1,nx:0,nz:1}};
 const b:MedianStripSpec={...a,roadId:'owner-b',ax:10,bx:20,lon1:10/mx,lon2:20/mx,endStation:undefined,
  startStation:{...a.endStation!,opponentId:both?'opponent-b':'opponent-a',station:0}};
 const nodes=new Map([[node.key,node],...(both?[[other.key,other] as const]:[])]);
 const before=markExposedMedianEnds([a,b]),after=markExposedMedianEnds([a,b],nodes);
 assert.ok(before[0].roundEnd&&before[1].roundStart);
 assert.ok(after[0].endJoin&&after[0].endJoin===after[1].startJoin);
 assert.equal(after[0].roundEnd,false);assert.equal(after[1].roundStart,false);
 const old=build(before),next=build(after);
 // Side probes detect missing fill even when rounded caps touch at center.
 for(const x of [9.95,10,10.05])for(const side of [-1,1]){
  const z=5+side*width*.35;
  for(const [v,expected] of [[old,false],[next,true]] as const){
   const hit=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObjects(v.meshes).find(h=>h.face&&h.face.normal.y>.5);
   const h=Math.max(...v.strips.map(s=>deckTriangleElevation(s.triangles??[],-z/my,x/mx)??-Infinity));
   assert.equal(!!hit,expected);assert.equal(Number.isFinite(h),expected);
   if(hit)assert.ok(Math.abs(hit.point.y-h)<.001);probes++;
  }
 }
 // Explicit bad node/endpoint controls: no name-only or proximity join.
 for(const bad of [{...node,e:10.1},{...node,count:3},{...node,insideRoundabout:true},{...node,continuation:{...node.continuation!,aEnd:false,bEnd:true}}]){
  const n=new Map(nodes);n.set(node.key,bad);
  assert.equal(markExposedMedianEnds([a,b],n)[0].endJoin,undefined);
 }
 assert.equal(markExposedMedianEnds([a,{...b,startStation:undefined}],nodes)[0].endJoin,undefined);
 assert.equal(markExposedMedianEnds([a,{...b,startStation:{...b.startStation!,station:.2}}],nodes)[0].endJoin,undefined);
 assert.equal(markExposedMedianEnds([a,{...b,yStart:2}],nodes)[0].endJoin,undefined);
 assert.equal(markExposedMedianEnds([a,b,{...b}],nodes)[0].endJoin,undefined);
 if(both)assert.equal(markExposedMedianEnds([a,b],new Map([[node.key,node]]))[0].endJoin,undefined);
 for(const v of [old,next])for(const mesh of v.meshes)mesh.geometry.dispose();
}
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const lat=17.5077,lon=-88.1972,metric=localWgs84Metric(lat);
const top=resolveChunkCorridorTopology(pack.bz_r90_c57,lat,lon,metric.metersPerLat,metric.metersPerLon,{sampleElevation:()=>2});
const starts=new Map(top.medians.filter(m=>m.startJoin).map(m=>[m.startJoin,m]));
const seams=top.medians.flatMap(a=>{const b=starts.get(a.endJoin);return a.endJoin&&b&&a.roadId!==b.roadId?[{from:a.roadId,to:b.roadId,lat:a.lat2,lon:a.lon2}]:[];});
console.log('Archived verified median owner seams '+JSON.stringify(seams));
mat.dispose();
console.log('Median owner continuity: '+probes+' before/after concrete and grass mesh/support probes and negative controls PASS');
