/**
 * File: tests/north-front-truck.ts
 * Purpose: reproduce the short North Front Street bridge geometry mismatch.
 * Responsibilities: source identity, shared width and exact bridge triangle support.
 * Non-responsibilities: owner driving, surveyed widths, complete route acceptance.
 * Depends on: chunkBridgeBuilder.ts, chunkCorridorTypes.ts, packaged Belize chunk.
 * Consumer: scripts/validateGeometry.mjs. Units: metres, WGS84 degrees.
 * Deterministic flat-ground fixture; no external IO. Assertion failure fails CI.
 * Knowledge: artifacts/dump-truck.md. Status: execution pending.
 */
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {buildContinuousBridge} from '../src/planet/chunkBridgeBuilder.ts';
import {createPosNormUvBuf} from '../src/planet/chunkGeometryUtils.ts';
import {getEffectiveRoadWidth} from '../src/planet/chunkCorridorTypes.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import {WorldCollisionSystem,type SurfaceStripCollider,type BarrierSegmentCollider} from '../src/planet/worldCollisionSystem.ts';
import {TruckWorld,offsetTruck} from '../src/vehicle/dumpTruckWorld.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
import type {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
const chunks=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r8_c5.json','utf8')) as Record<string,NarcoChunkData>;
const chunk=chunks.bz_r89_c58;
const road=chunk.roads.find(r=>r.id==='w_1092725323')!,a=chunk.roads.find(r=>r.id==='w_30751890')!,b=chunk.roads.find(r=>r.id==='w_1092725322')!;
assert.ok(road&&a&&b);
assert.deepEqual(a.coords.at(-1),road.coords[0]);assert.deepEqual(b.coords[0],road.coords.at(-1));
const [lat,lon]=road.coords[0],my=111132,mx=111320*Math.cos(lat*Math.PI/180);
const width=getEffectiveRoadWidth(a);assert.equal(width,getEffectiveRoadWidth(b));
const ctx={asphalt:createPosNormUvBuf(),bridgeWalkways:createPosNormUvBuf(),concrete:createPosNormUvBuf(),steel:createPosNormUvBuf(),laneWhite:createPosNormUvBuf(),walkableBridges:[],strips:[] as SurfaceStripCollider[],barriers:[] as BarrierSegmentCollider[],metersPerLat:my,metersPerLon:mx,toLocal:(la:number,lo:number)=>({east:(lo-lon)*mx,south:-(la-lat)*my,elev:1.4,rawElev:1.4,curveDrop:0})};
buildContinuousBridge(road,ctx);
const deck=ctx.strips.find(s=>s.kind==='bridge')!;
assert.equal(deck.roadWidthM,width);assert.equal(deck.halfWidthM,width/2);assert.ok(deck.triangles?.length===2);
const middle={latDeg:(deck.lat1+deck.lat2)/2,lonDeg:(deck.lon1+deck.lon2)/2,altMeters:deck.startElevM};
const heading=Math.atan2((deck.lon2-deck.lon1)*mx,(deck.lat2-deck.lat1)*my);
const edge=offsetTruck(middle,heading,width/2-.1,0);
assert.ok(deckTriangleElevation(deck.triangles!,edge.latDeg,edge.lonDeg)!==null);
const outside=offsetTruck(middle,heading,width/2+.4,0);
assert.equal(deckTriangleElevation(deck.triangles!,outside.latDeg,outside.lonDeg),null);
// Extend both matching approaches as controlled level strips; test truck at
// 25 cm intervals across the actual source span in both directions.
const start={latDeg:deck.lat1,lonDeg:deck.lon1,altMeters:deck.startElevM},end={latDeg:deck.lat2,lonDeg:deck.lon2,altMeters:deck.endElevM};
const aa=offsetTruck(start,heading,0,-20),bb=offsetTruck(end,heading,0,20);
const strip=(p:typeof start,q:typeof start):SurfaceStripCollider=>({lat1:p.latDeg,lon1:p.lonDeg,lat2:q.latDeg,lon2:q.lonDeg,halfWidthM:width/2,startElevM:p.altMeters,endElevM:q.altMeters,kind:'road',roadName:'North Front Street',roadWidthM:width});
const sys=new WorldCollisionSystem();sys.registerChunk({...chunk.bounds,chunkId:'fixture',strips:[...ctx.strips,strip(aa,start),strip(end,bb)],disks:[],barriers:ctx.barriers,buildings:[],culvertCount:0});
const world=new TruckWorld(sys,{sampleElevation:()=>1.4} as unknown as GeospatialPipeline);
for(const direction of [1,-1]){
 const origin=direction===1?start:end,h=direction===1?heading:heading+Math.PI;
 let pose=world.fit(offsetTruck(origin,h,0,-8),h,true);assert.ok(pose);
 for(let i=0;i<80;i++){const next=world.fit(offsetTruck(pose.geo,h,0,.25),h,true,pose);assert.ok(next,world.getLastFitFailure());pose=next;}
}
console.log('North Front short bridge: shared source endpoints, consistent provisional width, triangle bounds, 160 controlled truck steps verified');

// Historic Swing Bridge must not generate a fictional overhead through-truss.
// Inspect generated steel and rail vertices over the central carriageway.
const swingRoad={...road,id:'swing-fixture',name:'Swing Bridge',width:6.4,coords:[[lat,lon],[lat+37/my,lon]] as [number,number][]};
const swingCtx={...ctx,asphalt:createPosNormUvBuf(),bridgeWalkways:createPosNormUvBuf(),concrete:createPosNormUvBuf(),steel:createPosNormUvBuf(),yellowGuardrail:createPosNormUvBuf(),laneWhite:createPosNormUvBuf(),walkableBridges:[],strips:[] as SurfaceStripCollider[],barriers:[] as BarrierSegmentCollider[]};
buildContinuousBridge(swingRoad,swingCtx);
assert.ok(swingCtx.yellowGuardrail.pos.length>0);
for(const buffer of [swingCtx.steel,swingCtx.yellowGuardrail])for(let i=0;i<buffer.pos.length;i+=3){
 if(Math.abs(buffer.pos[i])<2.5)assert.ok(buffer.pos[i+1]<3.4,'fictional overhead member over Swing Bridge carriageway');
}
assert.ok(swingCtx.barriers.some(b=>b.endTopElevM!==undefined),'grade-following side structure required');
