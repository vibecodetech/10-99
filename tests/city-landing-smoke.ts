/**
 * File tests/city-landing-smoke.ts — offline Belize City structural smoke.
 * Engineering only. Reads public/narco-world/regions/belize elevation, overview
 * and packs via node:fs. Owns transient per-cell samples and process-local grids.
 * Imports ../src/geospatial/geospatialPipeline.ts, ../src/world/narcoHydrology.ts,
 * ../src/world/narcoElevationGrid.ts and ../src/planet/chunkRoadBuilder.ts.
 * Manual node --import tsx tests/city-landing-smoke.ts. No exports or writes.
 * WGS84 degrees, metres ASL. Deterministic grid order. Throws on bad input.
 * Counts interior support samples, not legal parcels or continuous player travel.
 * Implemented R230. See r230-audit.md and CHANGELOG.md for bounds and limits.
 */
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
type Point=readonly [number,number,number];
// Independent strict barycentric containment excludes shared triangle edges.
function height([a,b,c]:readonly Point[],x:number,z:number){
 const det=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 if(Math.abs(det)<1e-23)return;
 const u=((x-a[0])*(c[1]-a[1])-(z-a[1])*(c[0]-a[0]))/det;
 const v=((b[0]-a[0])*(z-a[1])-(b[1]-a[1])*(x-a[0]))/det;
 if(Math.min(u,v,1-u-v)>1e-6)return a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]);
}
const streets=new Set<string>(),buildings=new Set<string>(),bridges=new Set<string>(),unresolved=new Set<string>();
let samples=0,stacked=0,filled=0,segments=0,canals=0;
// Retain cell identities for reproduction. Shared source identifiers count once.
for(const c of cells){
 const lat=c.bounds.minLat+.01,lon=c.bounds.minLon+.01,my=111132,mx=111320*Math.cos(lat*Math.PI/180);
 const roads=buildChunkRoadsGeometry(c,lat,lon,my,mx,pipe);
 for(const r of c.roads){streets.add(r.id);if(r.bridge)bridges.add(r.id);}
 for(const b of c.buildings)buildings.add(b.id);
 for(const d of roads.corridor.buildingRoadWidthDecisions??[])if(d.reason==='unresolved-minimum-clearance')unresolved.add(d.roadId);
 canals+=c.waterways.filter(w=>w.kind==='canal').length;
 const surfaces=roads.strips.filter(s=>s.kind==='road'||s.kind==='culvert').flatMap(s=>s.triangles??[]);
 const junctions=roads.disks.filter(s=>s.kind==='junction').flatMap(s=>s.triangles??[]);
 const before=[samples,stacked,filled];
 // Probe each deck near both ends and at midspan, at four lateral positions.
 for(const s of roads.strips.filter(s=>s.kind==='bridge')){
  segments++;
  const dx=(s.lat2-s.lat1)*my,dz=(s.lon2-s.lon1)*mx,len=Math.hypot(dx,dz);
  if(!len)throw Error('Zero span '+c.id);
  for(const d of [.04,.18,.5,len/2,len-.5,len-.18,len-.04])for(const f of [-.77,-.21,.19,.79]){
   if(d<=0||d>=len)continue;
   const x=s.lat1+(dx*d-dz*f*s.halfWidthM)/len/my,z=s.lon1+(dz*d+dx*f*s.halfWidthM)/len/mx;
   const y=s.triangles?.map(t=>height(t,x,z)).find(h=>h!==undefined);
   if(y===undefined)continue;
   samples++;
   const overlaps=(t:readonly Point[])=>Math.abs((height(t,x,z)??Infinity)-y)<.35;
   if(surfaces.some(overlaps))stacked++;
   if(junctions.some(overlaps))filled++;
  }
 }
 console.log(c.id,c.roads.length,c.buildings.length,samples-before[0],stacked-before[1],filled-before[2]);
}
console.log(JSON.stringify({cells:cells.length,streets:streets.size,buildings:buildings.size,bridges:bridges.size,canals,segments,samples,stacked,filled,unresolved:[...unresolved].sort()}));
// Missing or disappearing deck coverage must never turn this into a green run.
if(samples<1468||cells.length<27||segments<53)throw Error('Reaudit changed smoke coverage');
if(stacked||filled)throw Error('Duplicate support on vehicle deck');
