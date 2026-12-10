/**
 * File: tests/channel-road-continuity.ts — retained bank / road geometry regression.
 * Purpose: reproduce transverse concrete across actual North Front source crossing.
 * Responsibilities: real L2 centreline fixture, finite overlap, independent mesh probe,
 * shared terrain profile and negative controls. Not full player route or survey.
 * Depends on: persisted pack, channelRoadClearance.ts, chunkChannelGeometry.ts,
 * channelTerrainProfile.ts, geometry utilities, Three.js. Consumer: validateGeometry.mjs.
 * Units: local metres, ASL, WGS84. Deterministic; asserts fail CI; no writes/network.
 * Knowledge: recording-audit-register.md, CHANGELOG.md. Status: CI pending.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {bankRoadBreaks,bankWallWidth} from '../src/planet/channelRoadClearance.ts';
import {carveChannelTerrain,channelBedAsl} from '../src/world/channelTerrainProfile.ts';
import {emitChannelGeometry} from '../src/planet/chunkChannelGeometry.ts';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
import type {ResolvedWaterwaySegment} from '../src/planet/chunkCorridorTypes.ts';
import type {BarrierSegmentCollider,SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r8_c5.json','utf8')) as Record<string,NarcoChunkData>;
const chunk=pack.bz_r89_c58;
const canal=chunk.waterways.find(w=>w.id==='rw_1092724525')!;
const bridge=chunk.roads.find(r=>r.id==='w_1092725323')!;
const before=chunk.roads.find(r=>r.id==='w_30751890')!;
const after=chunk.roads.find(r=>r.id==='w_1092725322')!;
assert.ok(canal&&bridge&&before&&after);
const [lat,lon]=bridge.coords[0],my=111132,mx=111320*Math.cos(lat*Math.PI/180);
const loc=([la,lo]:readonly[number,number])=>({lat:la,lon:lo,e:(lo-lon)*mx,s:-(la-lat)*my,elev:0});
// Preserve the existing 14 m provisional canal width; do not arbitrarily shrink it.
const roads=[before.coords.slice(-4),bridge.coords,after.coords.slice(0,2)];
let tested=0;
for(let i=1;i<canal.coords.length;i++){
  const a=loc(canal.coords[i-1]),b=loc(canal.coords[i]),len=Math.hypot(b.e-a.e,b.s-a.s),ux=(b.e-a.e)/len,uz=(b.s-a.s)/len;
  if(len<.7)continue;
  const w:ResolvedWaterwaySegment={waterwayId:canal.id,kind:'canal',a,b,len,ux,uz,nx:-uz,nz:ux,halfW:7,waterY:.04,bankTopY:2.2,bankTopAsl:2.2,curveDrop:0,crossingBreaks:[]};
  for(const road of roads)for(let j=1;j<road.length;j++){const p=loc(road[j-1]),q=loc(road[j]);w.crossingBreaks.push(...bankRoadBreaks(p.e,p.s,q.e,q.s,4.35,w));}
  if(!w.crossingBreaks.length)continue;
  const ctx={waterBuf:createPosNormUvBuf(),bankBuf:createPosNormUvBuf(),coverBuf:createPosNormUvBuf(),railBuf:createPosNormUvBuf(),promenadeStrips:[] as SurfaceStripCollider[],barriers:[] as BarrierSegmentCollider[],metersPerLat:my,metersPerLon:mx,ownsWaterway:()=>true};
  emitChannelGeometry([w],ctx);
  const mesh=new T.Mesh(toBufferGeometry(ctx.bankBuf)!,new T.MeshBasicMaterial({side:T.DoubleSide}));
  // Probe actual road-centreline/bank intersections using independent vertical rays.
  const off=w.halfW+bankWallWidth(w)*.45;
  for(const road of roads)for(let j=1;j<road.length;j++){
    const p=loc(road[j-1]),q=loc(road[j]),n=Math.max(1,Math.ceil(Math.hypot(q.e-p.e,q.s-p.s)/.1));
    for(let k=0;k<=n;k++){const t=k/n,x=p.e+(q.e-p.e)*t,z=p.s+(q.s-p.s)*t;
      const along=((x-a.e)*ux+(z-a.s)*uz)/len,lateral=Math.abs((x-a.e)*w.nx+(z-a.s)*w.nz);
      if(along<.01||along>.99||Math.abs(lateral-off)>.15)continue;
      const hits=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObject(mesh);
      assert.ok(hits.every(h=>h.point.y<=.06),'Concrete obstructs crossing: '+JSON.stringify({x,z,hit:hits[0]?.point.y}));tested++;
    }
  }
  mesh.geometry.dispose();mesh.material.dispose();
}
assert.ok(tested>0,'Actual mapped crossing must exercise a bank obstruction probe');
for(const kind of ['canal','drain','river'] as const){
  const half=kind==='drain'?.45:7,bed=channelBedAsl(kind);
  assert.equal(carveChannelTerrain(1.8,0,half,bed,true).elev,bed);
  assert.deepEqual(carveChannelTerrain(1.8,half+.01,half,bed,true),{elev:1.8,inside:false});
  assert.equal(carveChannelTerrain(1.8,half,half,bed,true).elev,1.8);
}
assert.ok(carveChannelTerrain(1.8,8,7,-3.4,false).elev<1.8,'Natural river bank slope retained');
console.log('North Front actual mapped bank clearance: '+tested+' independent mesh probes; retained-bank terrain boundary and natural river negative control');
