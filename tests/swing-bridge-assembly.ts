/**
 * File: tests/swing-bridge-assembly.ts — actual packaged feature integration regression.
 * Purpose: reproduce independently elevated Swing Bridge footways on the actual three source ways.
 * Responsibilities: identity, emitted surfaces, exact section support; not survey or owner acceptance.
 * Depends on: packaged chunk, chunkBridgeBuilder.ts, swingBridgeAssembly.ts, geometry utilities.
 * Consumer: scripts/validateGeometry.mjs. Local metres, WGS84 degrees; controlled flat DEM.
 * Deterministic fixture; fails on extra deck, missing sidewalks or unexpected overpass.
 * Knowledge: recording-audit-register.md, CHANGELOG.md. Status: CI pending.
 */
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {buildContinuousBridge} from '../src/planet/chunkBridgeBuilder.ts';
import {createPosNormUvBuf} from '../src/planet/chunkGeometryUtils.ts';
import {SWING_SECTION,isIntegratedSwingWalkway} from '../src/planet/swingBridgeAssembly.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
import type {SurfaceStripCollider,BarrierSegmentCollider} from '../src/planet/worldCollisionSystem.ts';
const chunks=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r8_c5.json','utf8')) as Record<string,NarcoChunkData>;
const roads=chunks.bz_r89_c58.roads;
const bridge=roads.find(r=>r.id==='w_29371236')!;
const footways=roads.filter(isIntegratedSwingWalkway);
assert.ok(bridge);assert.equal(footways.length,2);
const [lat,lon]=bridge.coords[0],my=111132,mx=111320*Math.cos(lat*Math.PI/180);
const ctx={asphalt:createPosNormUvBuf(),bridgeWalkways:createPosNormUvBuf(),concrete:createPosNormUvBuf(),steel:createPosNormUvBuf(),laneWhite:createPosNormUvBuf(),yellowGuardrail:createPosNormUvBuf(),walkableBridges:[],strips:[] as SurfaceStripCollider[],barriers:[] as BarrierSegmentCollider[],metersPerLat:my,metersPerLon:mx,toLocal:(la:number,lo:number)=>({east:(lo-lon)*mx,south:-(la-lat)*my,elev:1.4,rawElev:1.4,curveDrop:0})};
// Drive the same dispatcher used by production for all three persistent features.
for(const road of [bridge,...footways])buildContinuousBridge(road,ctx);
const deck=ctx.strips.filter(s=>s.kind==='bridge'),walk=ctx.strips.filter(s=>s.kind==='sidewalk');
assert.ok(deck.length>0);assert.equal(walk.length,deck.length*2);
assert.ok(deck.every(s=>s.roadWidthM===SWING_SECTION.carriagewayM&&s.triangles?.length===2));
assert.ok(walk.every(s=>s.roadWidthM===SWING_SECTION.walkwayM&&s.triangles?.length===2&&s.roadName==='Swing Bridge'));
assert.ok(ctx.strips.every(s=>s.kind!=='overpass'));
assert.ok(ctx.yellowGuardrail.pos.length>0);
// An unrelated bridge must retain independent pedestrian deck construction.
assert.equal(isIntegratedSwingWalkway({...footways[0],id:'unrelated-footbridge'}),false);
console.log('Actual Swing Bridge three-way assembly: integrated deck and sidewalk support verified in controlled fixture');
