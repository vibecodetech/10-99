/**
 * File: tests/median-drain-parity.ts — independent top surface ray/support regression.
 * Responsibilities: verify sloped median curb and turf, finite covered drain and
 * unsupported exterior, and locate actual recorded Princess Margaret drain source.
 * Non-responsibilities: establish whether actual drain is covered or player fell through.
 * Depends on production mesh emitters, collision registry, three, actual Belize pack.
 * Consumer: validateGeometry.mjs. Units local metres and WGS84 degrees.
 * Deterministic read-only; assertion blocks release. Knowledge recording-audit-register.md.
 * Status: CI pending.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {emitMedianGeometry} from '../src/planet/chunkMedianGeometry.ts';
import {emitChannelGeometry} from '../src/planet/chunkChannelGeometry.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {WorldCollisionSystem,type SurfaceStripCollider,type BarrierSegmentCollider} from '../src/planet/worldCollisionSystem.ts';
import type {ResolvedWaterwaySegment} from '../src/planet/chunkCorridorTypes.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
const lat=17.5051,lon=-88.1964,my=111132,mx=111320*Math.cos(lat*Math.PI/180);
const geo=(x:number,z:number)=>({lat:lat-z/my,lon:lon+x/mx,e:x,s:z,elev:0});
const p=createRoadSurfaceProjector(lat,lon,my,mx);
const curb=createPosNormUvBuf(),turf=createPosNormUvBuf(),strips:SurfaceStripCollider[]=[];
emitMedianGeometry({roadId:'fixture',ax:0,az:0,bx:0,bz:10,lat1:lat,lon1:lon,lat2:lat-10/my,lon2:lon,widthM:2,yStart:1,yEnd:2,aslStart:1,aslEnd:2,roadName:'Grade fixture'},curb,turf,strips,p);
assert.equal(strips.length,2);
const d={waterBuf:createPosNormUvBuf(),bankBuf:createPosNormUvBuf(),coverBuf:createPosNormUvBuf(),railBuf:createPosNormUvBuf(),promenadeStrips:[] as SurfaceStripCollider[],barriers:[] as BarrierSegmentCollider[],metersPerLat:my,metersPerLon:mx,ownsWaterway:()=>true};
const w:ResolvedWaterwaySegment={waterwayId:'fixture',kind:'drain',a:geo(5,0),b:geo(5,10),len:10,ux:0,uz:1,nx:-1,nz:0,halfW:.45,waterY:-.18,bankTopY:1,bankTopAsl:1,curveDrop:0,crossingBreaks:[],drainCover:{startY:1,endY:1.5,startAsl:1,endAsl:1.5}};
emitChannelGeometry([w],d);assert.equal(d.promenadeStrips.length,1);
const sys=new WorldCollisionSystem();sys.registerChunk({chunkId:'fixture',minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01,strips:[...strips,...d.promenadeStrips],disks:[],barriers:[],buildings:[],culvertCount:0});
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
const meshes=[curb,turf,d.coverBuf].map(b=>new T.Mesh(toBufferGeometry(b)!,mat));
let count=0;
for(const z of [.1,2,5,8,9.9])for(const x of [0,.9,5,5.6]){
 const q=geo(x,z),hits=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObjects(meshes).filter(h=>h.face&&h.face.normal.y>.5);
 assert.ok(hits.length);const h=sys.querySpawnSurface(q.lat,q.lon,-.75);
 assert.ok(h.hasCollider);assert.ok(Math.abs(h.elevM-hits[0].point.y)<.003);count++;
}
for(const [x,z] of [[0,-.1],[0,10.1],[1.02,5],[5,-.1],[5,10.1],[5.7,5]]){
 const q=geo(x,z);assert.equal(sys.querySpawnSurface(q.lat,q.lon,-.75).hasCollider,false);
}
for(const m of meshes)m.geometry.dispose();mat.dispose();
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const chunk=pack.bz_r90_c57;
assert.ok(chunk.waterways.some(w=>w.id==='rw_1297755939'&&w.kind==='drain'));
assert.ok(chunk.roads.some(r=>r.id==='w_1075585378'));
console.log('Median/covered drain exact top and exterior support: '+count+' positive, 6 negative; recorded source IDs present (not route acceptance)');
