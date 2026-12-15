/**
 * tests/canal-footbridge.ts — R231 recorded canal landing regression.
 * Offline CPU fixture. Owns transient native grids, chunk buffers and collider
 * registry. No network, writes, steering, walls or survey inference. WGS84,
 * ASL and local east/south metres. Exports none. Deterministic fixture IDs.
 * Reads node:fs, ../src/{geospatial/geospatialPipeline,world/narcoHydrology,
 * world/narcoElevationGrid,world/worldRegistryTypes,planet/chunkRoadBuilder,
 * geodesy/localWgs84Metric,planet/worldCollisionSystem,planet/pedestrianDeckSupport}.ts. Throws on failure.
 * scripts/validateGeometry.mjs, r231-audit.md, CHANGELOG.md. Implemented.
 */
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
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
// Source IDs are regression fixtures only. Include a genuine highway control.
const wanted=new Set(['w_1092725526','w_1498624958','w_1498624960','w_295708238']);
for(const c of cells){
 const targets=c.roads.filter(r=>wanted.has(r.id));
 if(!targets.length)continue;
 const lat=c.bounds.minLat+.01,lon=c.bounds.minLon+.01;
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
 const g=buildChunkRoadsGeometry(c,lat,lon,my,mx,pipe);
 const sys=new WorldCollisionSystem();
 sys.registerChunk({...c.bounds,chunkId:c.id,strips:g.strips,disks:g.disks,
  barriers:g.barriers,buildings:[],culvertCount:g.corridor.culverts.length});
 const positions=g.bridgeWalkways!.getAttribute('position');
 for(const road of targets){
  const [a,b]=road.coords;
  const strips=g.strips.filter(s=>s.kind==='overpass');
  const first=strips.find(s=>s.lat1===a[0]&&s.lon1===a[1]);
  assert.ok(first,road.id);
  wanted.delete(road.id);
  // The protected overpass should still gain actual highway clearance.
  if(road.id==='w_295708238'){
   assert.ok(strips.some(s=>s.roadName===first.roadName&&s.endElevM>6));
   continue;
  }
  assert.equal(first.roadName,'Canal Footbridge');
  assert.equal(road.coords.length,2);
  const length=Math.hypot((b[0]-a[0])*my,(b[1]-a[1])*mx);
  const chain=strips.filter(s=>s.roadName===first.roadName);
  let s=first,steps=0,maxGrade=0;
  // Traverse the exact source polyline from one landing to the other.
  for(;;){
   const run=Math.hypot((s.lat2-s.lat1)*my,(s.lon2-s.lon1)*mx);
   maxGrade=Math.max(maxGrade,Math.abs(s.endElevM-s.startElevM)/run);
   assert.ok(maxGrade<.02&&++steps<=chain.length,road.id);
   // Match each centreline endpoint to an actual emitted mesh vertex.
   for(const [x,y,h] of [[s.lat1,s.lon1,s.startElevM],[s.lat2,s.lon2,s.endElevM]]){
    const point=g.corridor.toLocalRaw(x,y);
    let error=Infinity;
    for(let i=0;i<positions.count;i++){
     error=Math.min(error,Math.hypot(positions.getX(i)-point.east,positions.getZ(i)-point.south,
       positions.getY(i)+point.curveDrop-h));
    }
    assert.ok(error<.001,'mesh discrepancy '+error);
   }
   if(s.lat2===b[0]&&s.lon2===b[1])break;
   const next=chain.find(p=>p.lat1===s.lat2&&p.lon1===s.lon2);
   assert.ok(next&&next.startElevM===s.endElevM);
   s=next;
  }
  // Both ends must meet the adjacent path, including the physical layer.
  for(const [point,height] of [[a,first.startElevM],[b,s.endElevM]] as const){
   assert.ok(g.corridor.roads.some(r=>r.isFootway&&r.pts.some(p=>p.lat===point[0]&&p.lon===point[1]&&
     Math.abs(p.rawElev+r.layerY-height)<1e-6)));
  }
  const deck=chain.flatMap(p=>p.triangles??[]);
  const sidewalks=g.strips.filter(p=>p.kind==='sidewalk').flatMap(p=>p.triangles??[]);
  // Repeat with the previous station's support as the next movement height.
  const count=Math.ceil(length/.1);
  for(const forward of [true,false]){
   let h=forward?first.startElevM:s.endElevM;
   for(let j=0;j<=count;j++){
    const t=forward?j/count:1-j/count;
    const x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t;
    const sample=sys.querySurface(x,y,h,pipe.sampleElevation(x,y));
    const expected=first.startElevM+(s.endElevM-first.startElevM)*t;
    const physical=deckTriangleElevation(deck,x,y);
    assert.ok(physical!==null&&Math.abs(physical-expected)<.001,'missing or displaced deck');
    // At a shared boundary the registry must choose the highest actual top.
    // Independently require sub-centimetre continuity with the connected path.
    const adjacent=j===0||j===count?deckTriangleElevation(sidewalks,x,y):null;
    if(adjacent!==null)assert.ok(Math.abs(adjacent-expected)<.01,'landing step');
    const selected=Math.max(physical,adjacent??-Infinity);
    assert.ok(sample.hasCollider&&Math.abs(sample.elevM-selected)<.001,
      [road.id,t,sample.surfaceKind,sample.elevM,expected].join(' '));
    h=sample.elevM;
   }
  }
  console.log(road.id,{length,maxGrade,probes:2*(count+1)});
 }
}
assert.equal(wanted.size,0,'Missing recorded crossing');
