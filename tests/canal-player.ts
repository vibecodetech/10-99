/**
 * tests/canal-player.ts — R233 manual CPU player traversal.
 * Offline CPU fixture. Owns transient native grids, chunk buffers and collider
 * registry. No network, writes, graphics or survey inference. WGS84,
 * ASL and local east/south metres. Exports none. Deterministic fixture IDs.
 * Reads three, node:assert/strict, node:fs, ../src/{geospatial/geospatialPipeline,world/narcoHydrology,
 * world/narcoElevationGrid,world/worldRegistryTypes,planet/chunkRoadBuilder,
 * geodesy/localWgs84Metric,planet/worldCollisionSystem,planet/chunkBuildingBuilder,character/characterController,geodesy/floatingOrigin}.ts. Throws on failure.
 * node --import tsx tests/canal-player.ts, r233-audit.md, CHANGELOG.md. Implemented.
 */
import {emitChannelGeometry} from '../src/planet/chunkChannelGeometry.ts';
import {CharacterController} from "../src/character/characterController.ts";
import {FloatingOrigin} from "../src/geodesy/floatingOrigin.ts";
import {buildChunkBuildingsGeometry} from "../src/planet/chunkBuildingBuilder.ts";
import {PerspectiveCamera} from "three";
import assert from 'node:assert/strict';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {WorldCollisionSystem} from '../src/planet/worldCollisionSystem.ts';
import fs from 'node:fs';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {narcoHydrology} from '../src/world/narcoHydrology.ts';
import {narcoElevationGrid,parseNarcoElevationBinary} from '../src/world/narcoElevationGrid.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';

const base='public/narco-world/regions/belize/';
// Use both elevation resolutions and mapped hydrology before generating any road.
for(const [id,key] of [['belize','setNationalGrid'],['belize_city','setCityInsetGrid']] as const){
 const b=fs.readFileSync(base+'elevation_'+id+'.bin');
 const grid=parseNarcoElevationBinary(id,b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
 if(!grid)throw Error('Invalid archived elevation '+id);
 narcoElevationGrid[key](grid);
}
narcoHydrology.ingestOverview(JSON.parse(fs.readFileSync(base+'overview_vectors.json','utf8')));
const chunks:Record<string,NarcoChunkData>={};
for(const row of [8,9])Object.assign(chunks,JSON.parse(fs.readFileSync(base+'chunk_packs/pack_r'+row+'_c5.json','utf8')));
const cells=Object.values(chunks).filter(c=>c.row>=87&&c.row<=92&&c.col>=53&&c.col<=59);
for(const c of cells)narcoHydrology.ingestChunk(c);
const pipe=new GeospatialPipeline();
// Source IDs are regression fixtures only. Walk each span in both directions.
const wanted=new Set(['w_1092725526','w_1498624958','w_1498624960']);
for(const c of cells){
 const targets=c.roads.filter(r=>wanted.has(r.id));
 if(!targets.length)continue;
 const lat=c.bounds.minLat+.01,lon=c.bounds.minLon+.01;
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
 const g=buildChunkRoadsGeometry(c,lat,lon,my,mx,pipe);
 // Include channel coping, covers and railings in the movement registry.
 const buf=()=>({pos:[] as number[],norm:[] as number[],uv:[] as number[]});
 emitChannelGeometry(g.corridor.waterwaySegments,{waterBuf:buf(),bankBuf:buf(),coverBuf:buf(),railBuf:buf(),
  steelRailBuf:buf(),promenadeStrips:g.strips,barriers:g.barriers,metersPerLat:my,metersPerLon:mx,ownsWaterway:()=>true});
 const sys=new WorldCollisionSystem();
 sys.registerChunk({...c.bounds,chunkId:c.id,strips:g.strips,disks:g.disks,
  barriers:g.barriers,buildings:buildChunkBuildingsGeometry(c,lat,lon,my,mx,pipe).colliders,culvertCount:g.corridor.culverts.length});

 // Keep the in-game acceleration and collision loop, with a fixed 60 Hz step.
 for(const road of targets){
  assert.equal(road.coords.length,2);
  wanted.delete(road.id);
  const [a,b]=road.coords;
  for(const [start,end] of [[a,b],[b,a]]){
   const actor=new CharacterController(pipe);
   actor.setCollisionSystem(sys);
   actor.setEnabled(true);
   actor.spawnAt(...start);
   const origin=new FloatingOrigin(),camera=new PerspectiveCamera();
   origin.setOrigin(actor.positionEcef);
   const distance=()=>Math.hypot((actor.geodetic.latDeg-end[0])*my,(actor.geodetic.lonDeg-end[1])*mx);
   const modes=new Set<string>(),kinds=new Set<string>();
   let n=0,misses=0;
   // Direct keyboard state and bearing injection avoid DOM and pointer lock.
   // A single simulation step is the stopping tolerance. Bound a stuck run.
   actor['input']['held'].add('KeyW');
   while(n<1200&&distance()>.065){
    actor['yawRad']=-Math.atan2((end[1]-actor.geodetic.lonDeg)*mx,(end[0]-actor.geodetic.latDeg)*my);
    actor.update(1/60,origin,camera,true);
    const t=actor.getTelemetry(),g=actor.getLastSurfaceSample();
    if(!g?.hasCollider)misses++;
    if(g)kinds.add(g.surfaceKind);
    modes.add(t.locomotion);
    n++;
   }
   console.log(JSON.stringify({id:road.id,start,n,remaining:distance(),misses,modes:[...modes],kinds:[...kinds]}));
   assert.ok(distance()<=.065&&misses===0&&kinds.has('overpass'));
   for(const mode of modes)assert.ok(['walk','run'].includes(mode));
  }
 }
}
assert.equal(wanted.size,0);
