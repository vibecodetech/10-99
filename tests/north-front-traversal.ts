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
let outside=0, unsupported=0, unreachableFromRawTerrain=0;
// Raycast every physical carriageway finish, not only asphalt. Missing
// visible support is still a hard failure at every original sample.
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
const meshes=[geometry.asphalt,geometry.concreteRoad,geometry.unpaved].filter((g):g is T.BufferGeometry=>g!==null).map(g=>new T.Mesh(g,mat));
for(const mesh of meshes)mesh.updateMatrixWorld(true);
const ray = new T.Raycaster();
function probe(la:number,lo:number) {
  const x=(lo-lon)*mx,z=-(la-lat)*my;
  ray.set(new T.Vector3(x,200,z),new T.Vector3(0,-1,0));
  const hit=ray.intersectObjects(meshes).find(h=>h.face && h.face.normal.y>0.5);
  return hit ? hit.point.y + (x*x+z*z)/(2*6371008.8) : null;
}
for (let i=1;i<road.coords.length;i++) {
 const a=road.coords[i-1], b=road.coords[i];
 const len=Math.hypot((a[0]-b[0])*my,(a[1]-b[1])*mx);
 for(let j=0;j<=Math.ceil(len/2);j++) {
  const t=j/Math.max(1,Math.ceil(len/2)), la=a[0]+(b[0]-a[0])*t, lo=a[1]+(b[1]-a[1])*t;
  if (la<=chunk.bounds.maxLat && la>=chunk.bounds.minLat && lo>=chunk.bounds.minLon && lo<=chunk.bounds.maxLon) continue;
  outside++;
  const terrain=pipe.sampleElevation(la,lo);
  // The old fixture queried from raw DEM + 0.25 m, which is not necessarily
  // the already constructed carriageway elevation. Report that result separately.
  const old=system.querySurface(la,lo,terrain+0.25,terrain);
  if (!old.hasCollider) {
    unreachableFromRawTerrain++;
    const available=system.querySpawnSurface(la,lo,terrain);
    console.log('Raw-DEM support discrepancy', {la,lo,terrain,available:available.elevM,kind:available.surfaceKind,name:available.roadName,mesh:probe(la,lo)});
  }
  const visible=probe(la,lo);
  const hit=visible===null ? null : system.querySurface(la,lo,visible,terrain);
  if (!hit?.hasCollider) {unsupported++; console.error('Missing actual road support', {la,lo,terrain,visible,hit});}
 }
}
if (!outside || unsupported) throw Error(`Outside-owner samples: ${outside}, unsupported: ${unsupported}`);
console.log(`North Front Street: ${outside} outside-owner positions retain visible-surface support; ${unreachableFromRawTerrain} raw-DEM queries require separate approach verification.`);
// Simulate contiguous foot placement at 15 cm intervals along the road, with a
// real prior support elevation. Never use unrestricted spawn selection mid-walk.
for (const direction of [1,-1]) {
  const points=direction===1 ? road.coords : [...road.coords].reverse();
  const initial=points[0];
  const initialTerrain=pipe.sampleElevation(initial[0],initial[1]);
  let support=system.querySpawnSurface(initial[0],initial[1],initialTerrain);
  if(!support.hasCollider) throw Error('Missing initial road support');
  let previous=support.elevM;
  let samples=0;
  for(let i=1;i<points.length;i++) {
    const a=points[i-1],b=points[i];
    const count=Math.max(1,Math.ceil(Math.hypot((a[0]-b[0])*my,(a[1]-b[1])*mx)/0.15));
    for(let j=1;j<=count;j++) {
      const t=j/count, la=a[0]+(b[0]-a[0])*t, lo=a[1]+(b[1]-a[1])*t;
      const terrain=pipe.sampleElevation(la,lo);
      support=system.querySurface(la,lo,previous,terrain);
      if(!support.hasCollider || Math.abs(support.elevM-previous)>0.32) throw Error('Road traversal discontinuity '+JSON.stringify({la,lo,previous,support,terrain,direction}));
      previous=support.elevM;samples++;
    }
  }
  console.log('North Front Street continuous support samples', {direction,samples});
}
