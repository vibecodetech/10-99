/**
 * File: tests/physical-corridor-surfaces.ts — L3 CPU geometry regression.
 * Registered by scripts/validateGeometry.mjs. No exports. Owns disposable buffers
 * and queries only. Imports below are the exact dependency list. WGS84 degrees,
 * east/south and ASL metres. Deterministic archive reads and console output.
 * Throws on geometry or support mismatch. No browser or GPU validation.
 * R237 implemented. See r237-audit.md and CHANGELOG.md.
 * Regression: real rendered channel cover and pedestrian bridge top vs registered support.
 * Synthetic flat/sloped fixtures isolate topology; packaged overpass checks the actual road.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {createPosNormUvBuf,createPosNormUvColBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {corridorBankRoadBreaks} from '../src/planet/channelRoadClearance.ts';
import {emitChannelGeometry} from '../src/planet/chunkChannelGeometry.ts';
import {clipRoadToChannel} from '../src/planet/channelCrossingSpan.ts';
import {emitCulvertStructures} from '../src/planet/chunkCulvertStructures.ts';
import {buildContinuousBridge} from '../src/planet/chunkBridgeBuilder.ts';
import {WorldCollisionSystem,type SurfaceStripCollider,type BarrierSegmentCollider} from '../src/planet/worldCollisionSystem.ts';
import type {ResolvedWaterwaySegment,CulvertCrossingSpec} from '../src/planet/chunkCorridorTypes.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
const lat=17.505,lon=-88.196,my=111132,mx=111320*Math.cos(lat*Math.PI/180);
const geo=(x:number,z:number)=>({lat:lat-z/my,lon:lon+x/mx,e:x,s:z,elev:0});
const w:ResolvedWaterwaySegment={waterwayId:'rw_553113466',kind:'canal',a:geo(0,0),b:geo(0,10),len:10,ux:0,uz:1,nx:-1,nz:0,halfW:1,waterY:0,bankTopY:1,bankTopAsl:1,curveDrop:0,crossingBreaks:[[.4,.6]]};
const ctx=()=>({waterBuf:createPosNormUvBuf(),bankBuf:createPosNormUvBuf(),coverBuf:createPosNormUvBuf(),railBuf:createPosNormUvBuf(),promenadeStrips:[] as SurfaceStripCollider[],barriers:[] as BarrierSegmentCollider[],metersPerLat:my,metersPerLon:mx,ownsWaterway:()=>true});
const c=ctx();emitChannelGeometry([w],c);assert.equal(c.barriers.length,4);assert.ok(c.railBuf.pos.length>0);
// Parallel carriageway has sufficient actual pavement clearance; its generic
// sidewalk reserve must not cut the canal guard. Transverse crossing still cuts.
const aligned={...w,crossingBreaks:[]};
assert.deepEqual(corridorBankRoadBreaks(5.3,0,5.3,10,5.35,3.5,aligned),[]);
// Rail evidence may only change the rail. Exercise both sides with and without
// pavement contact, then verify that an unprotected drain retains its reserve.
const unmarked={...aligned,waterwayId:'unverified'};
for(const sign of [-1,1]){
 const x=sign*5.3,overlap=sign*4;
 assert.deepEqual(corridorBankRoadBreaks(x,0,x,10,5.35,3.5,unmarked),[]);
 assert.deepEqual(corridorBankRoadBreaks(overlap,0,overlap,10,5.35,3.5,unmarked),[[0,1]]);
 assert.ok(corridorBankRoadBreaks(x,0,x,10,5.35,3.5,{...unmarked,kind:'drain'}).length);
}
assert.ok(corridorBankRoadBreaks(-5,5,5,5,2,1.5,unmarked).length);
assert.ok(corridorBankRoadBreaks(-5,5,5,5,2,1.5,aligned).length);
assert.ok(corridorBankRoadBreaks(4,0,4,10,5.35,3.5,aligned).length,'real pavement overlap must clear');
const retained=ctx();emitChannelGeometry([aligned],retained);assert.equal(retained.barriers.length,2);
for(const bar of c.barriers){const z1=(lat-bar.lat1)*my,z2=(lat-bar.lat2)*my;assert.ok(Math.max(z1,z2)<=4.000001||Math.min(z1,z2)>=5.999999);}
const other=ctx();emitChannelGeometry([{...w,waterwayId:'unverified'}],other);assert.equal(other.railBuf.pos.length,0);assert.equal(other.barriers.length,0);
const drain=ctx();emitChannelGeometry([{...w,kind:'drain',halfW:.45,drainCover:{startY:1,endY:1.2,startAsl:1,endAsl:1.2}}],drain);assert.equal(drain.railBuf.pos.length,0);assert.equal(drain.waterBuf.pos.length,0);assert.equal(drain.promenadeStrips.length,1);
const ray=(buf:ReturnType<typeof createPosNormUvBuf>,x:number,z:number)=>new T.Raycaster(new T.Vector3(x,30,z),new T.Vector3(0,-1,0)).intersectObject(new T.Mesh(toBufferGeometry(buf)!,new T.MeshBasicMaterial({side:T.DoubleSide}))).find(h=>h.face&&h.face.normal.y>0.5)?.point.y;
const sys=new WorldCollisionSystem();sys.registerChunk({chunkId:'fixture',minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01,strips:drain.promenadeStrips,disks:[],barriers:[],buildings:[],culvertCount:0});
for(const z of [1,3,5,7,9]){const v=ray(drain.coverBuf,0,z);assert.ok(v!==undefined);const hit=sys.querySurface(lat-z/my,lon,v,0);assert.ok(hit.hasCollider);assert.ok(Math.abs(hit.elevM-v)<0.005);}
assert.equal(clipRoadToChannel(3,0,3,10,w),null);
assert.equal(clipRoadToChannel(4,5,2,5,w),null);
const span=clipRoadToChannel(-10,5,10,5,w);assert.ok(span&&span[1]-span[0]<.2);
const cv:CulvertCrossingSpec={roadId:'test',ax:-1.4,az:5,bx:1.4,bz:5,lat1:geo(-1.4,5).lat,lon1:geo(-1.4,5).lon,lat2:geo(1.4,5).lat,lon2:geo(1.4,5).lon,halfW:1,deckStartY:1,deckEndY:1.2,deckStartAsl:1,deckEndAsl:1.2,pedestrian:true,yellowRail:true,waterY:0,roadName:'Crossing'};
const cross={concrete:createPosNormUvBuf(),yellowGuardrail:createPosNormUvBuf(),barriers:[] as BarrierSegmentCollider[],metersPerLat:my,metersPerLon:mx,ownsRoad:()=>true};
emitCulvertStructures([cv],cross);assert.equal(cross.barriers.length,2);assert.ok(cross.yellowGuardrail.pos.length);
const vehicle={...cross,concrete:createPosNormUvBuf(),yellowGuardrail:createPosNormUvBuf(),barriers:[] as BarrierSegmentCollider[]};emitCulvertStructures([{...cv,pedestrian:false}],vehicle);assert.equal(vehicle.barriers.length,0);assert.equal(vehicle.yellowGuardrail.pos.length,0);
const chunks=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const road=Object.values(chunks).flatMap(c=>c.roads).find(r=>r.id==='w_295708238');assert.ok(road);
const bridge={asphalt:createPosNormUvBuf(),bridgeWalkways:createPosNormUvBuf(),concrete:createPosNormUvBuf(),steel:createPosNormUvBuf(),pedestrianRail:createPosNormUvBuf(),pedestrianFence:createPosNormUvBuf(),laneWhite:createPosNormUvBuf(),walkableBridges:[],strips:[] as SurfaceStripCollider[],barriers:[] as BarrierSegmentCollider[],metersPerLat:my,metersPerLon:mx,toLocal:(la:number,lo:number)=>({east:(lo-lon)*mx,south:-(la-lat)*my,elev:1.4,rawElev:1.4,curveDrop:0})};
buildContinuousBridge(road,bridge);assert.ok(bridge.pedestrianRail.pos.length>0);assert.ok(bridge.pedestrianFence.pos.length>0);assert.ok(bridge.barriers.some(b=>b.topElevM-b.baseElevM>2));assert.ok(bridge.strips.length>10);assert.ok(bridge.strips.every(s=>s.roadWidthM>=2.2&&s.kind==='overpass'&&s.triangles?.length===4));assert.ok(bridge.strips.some(s=>s.roadWidthM>=4.19));assert.ok(bridge.strips.some(s=>s.roadWidthM===2.2));
const deckMesh=new T.Mesh(toBufferGeometry(bridge.bridgeWalkways)!,new T.MeshBasicMaterial({side:T.DoubleSide}));
const bridgeSystem=new WorldCollisionSystem();bridgeSystem.registerChunk({chunkId:'overpass',minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01,strips:bridge.strips,disks:[],barriers:bridge.barriers,buildings:[],culvertCount:0});
let measured=0,maxDelta=0;
for(const s of bridge.strips){
 const la=(s.lat1+s.lat2)/2,lo=(s.lon1+s.lon2)/2,expected=(s.startElevM+s.endElevM)/2;
 // Same 1.5 m local vertical window as production: an unrelated higher span is not the player surface.
 const hits=new T.Raycaster(new T.Vector3((lo-lon)*mx,expected+.32,-(la-lat)*my),new T.Vector3(0,-1,0),0,1.32).intersectObject(deckMesh).filter(h=>h.face&&h.face.normal.y>0.5);
 const v=hits[0]?.point.y;
 const support=bridgeSystem.querySurface(la,lo,expected,1.4);
 if(v===undefined||!support.hasCollider||Math.abs(v-support.elevM)>.006)throw Error('Overpass local parity mismatch '+JSON.stringify({la,lo,expected,mesh:v,hits:hits.map(h=>h.point.y),support,strip:s}));
 maxDelta=Math.max(maxDelta,Math.abs(v-support.elevM));measured++;
}
console.log('Maximum local overpass mesh/support delta (m)',maxDelta);
assert.ok(bridge.barriers.every(b=>b.endTopElevM!==undefined));console.log('Covered drain ray/support, canal rail exclusion, clipped pedestrian crossing, and '+measured+' overpass deck sections verified');

import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
const tri=[[[lat,lon,1],[lat,lon+1/mx,1],[lat-1/my,lon,2]]] as const;
assert.equal(deckTriangleElevation(tri,lat-.2/my,lon+1.1/mx),null);
assert.ok(Math.abs(deckTriangleElevation(tri,lat-.25/my,lon+.25/mx)!-1.25)<1e-7);

// Reference-specific visual geometry and masonry envelope regression.
import {emitNationalFlagsMonument} from '../src/planet/nationalFlagsMonument.ts';
import {buildRoundaboutIsland,detectRoundabout} from '../src/planet/chunkRoundaboutBuilder.ts';
const flagRoad=Object.values(chunks).flatMap(c=>c.roads).find(r=>r.id==='w_25976873');assert.ok(flagRoad);
const flagPoi=Object.values(chunks).flatMap(c=>c.pois).find(p=>p.id==='n_4946074275');assert.ok(flagPoi);
const local=(la:number,lo:number)=>({east:(lo-lon)*mx,south:-(la-lat)*my,elev:1.4});
const ring=flagRoad.coords.map(([la,lo])=>({e:local(la,lo).east,s:local(la,lo).south,y:1.4,lat:la,lon:lo}));
const info=detectRoundabout(flagRoad,ring,3.5);assert.ok(info);
const buf=()=>({curb:createPosNormUvBuf(),redCurb:createPosNormUvBuf(),turf:createPosNormUvBuf(),concrete:createPosNormUvBuf(),steel:createPosNormUvBuf(),flagCloth:createPosNormUvColBuf()});
const monumentBuffers=buf();
const island=buildRoundaboutIsland(flagRoad,info,3.5,0,[flagPoi],local,monumentBuffers);
assert.equal(island.monumentSolids?.length,5);
const loc=local(flagPoi.lat,flagPoi.lon);
for(const s of island.monumentSolids??[]){assert.ok(Math.abs(s.x-loc.east)<2);assert.ok(Math.abs(s.z-loc.south)<4);assert.ok(s.topY>s.bottomY);}
const colored=monumentBuffers.flagCloth;
assert.ok(colored.pos.length>10000);
assert.equal(colored.pos.length,colored.col.length);assert.equal(colored.pos.length,colored.norm.length);assert.equal(colored.uv.length,colored.pos.length*2/3);
assert.ok([...colored.pos,...colored.col,...colored.norm,...colored.uv].every(Number.isFinite));
for(let i=0;i<colored.pos.length;i+=3)assert.ok(Math.hypot(colored.pos[i]-info.cx,colored.pos[i+2]-info.cz)<island.innerRadiusM);
const generic=buf();assert.equal(buildRoundaboutIsland({...flagRoad,id:'unrelated'},info,3.5,0,[flagPoi],local,generic).monumentSolids,undefined);
const bare=createPosNormUvColBuf(),belize=createPosNormUvColBuf();
assert.deepEqual(emitNationalFlagsMonument(bare,0,0,0,'bare'),emitNationalFlagsMonument(belize,0,0,0,'belize'));
assert.ok(belize.pos.length>bare.pos.length);
console.log('National Flags Monument mapped identity, bounded geometry, attribute parity, and independent flag display verified');
