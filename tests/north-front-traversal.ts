import fs from 'node:fs'
import * as T from 'three'
import { GeospatialPipeline } from '../src/geospatial/geospatialPipeline.ts'
import { narcoHydrology } from '../src/world/narcoHydrology.ts'
import { narcoElevationGrid,parseNarcoElevationBinary } from '../src/world/narcoElevationGrid.ts'
import { WorldCollisionSystem } from '../src/planet/worldCollisionSystem.ts'
import { buildChunkRoadsGeometry } from '../src/planet/chunkRoadBuilder.ts'
import { buildChunkBuildingsGeometry } from '../src/planet/chunkBuildingBuilder.ts'
const base='public/narco-world/regions/belize/';
for (const [id,key] of [['belize','setNationalGrid'],['belize_city','setCityInsetGrid']]) {
 const b=fs.readFileSync(base+'elevation_'+id+'.bin');narcoElevationGrid[key](parseNarcoElevationBinary(id,b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)));
}
narcoHydrology.ingestOverview(JSON.parse(fs.readFileSync(base+'overview_vectors.json','utf8')))
const chunks={...JSON.parse(fs.readFileSync(base+'chunk_packs/pack_r8_c5.json','utf8')),...JSON.parse(fs.readFileSync(base+'chunk_packs/pack_r9_c5.json','utf8'))};
const pipe=new GeospatialPipeline()

const chunk = chunks['bz_r89_c57'];
const lat=(chunk.bounds.minLat+chunk.bounds.maxLat)/2;
const lon=(chunk.bounds.minLon+chunk.bounds.maxLon)/2;
const my=111132, mx=111320*Math.cos(lat*Math.PI/180);
const geometry=buildChunkRoadsGeometry(chunk,lat,lon,my,mx,pipe);
const system=new WorldCollisionSystem();
system.registerChunk({...chunk.bounds,chunkId:chunk.id,strips:geometry.strips,disks:geometry.disks,buildings:[],barriers:geometry.barriers,culvertCount:0});
const road=chunk.roads.find(r=>r.id==='w_30751890');
if (!road) throw Error('North Front Street fixture missing');
let outside=0, unsupported=0;
for (let i=1;i<road.coords.length;i++) {
 const a=road.coords[i-1], b=road.coords[i];
 const len=Math.hypot((a[0]-b[0])*my,(a[1]-b[1])*mx);
 for(let j=0;j<=Math.ceil(len/2);j++) {
  const t=j/Math.max(1,Math.ceil(len/2)), la=a[0]+(b[0]-a[0])*t, lo=a[1]+(b[1]-a[1])*t;
  if (la<=chunk.bounds.maxLat && la>=chunk.bounds.minLat && lo>=chunk.bounds.minLon && lo<=chunk.bounds.maxLon) continue;
  outside++;
  const terrain=pipe.sampleElevation(la,lo);
  const hit=system.querySurface(la,lo,terrain+0.25,terrain);
  if (!hit.hasCollider) unsupported++;
 }
}
if (!outside || unsupported) throw Error(`Outside-owner samples: ${outside}, unsupported: ${unsupported}`);
console.log(`North Front Street: ${outside} outside-owner positions retain support.`);
