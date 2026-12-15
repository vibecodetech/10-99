/**
 * File tests/city-road-support.ts. Manual CPU route check, engineering only.
 * Uses city-landing-smoke.ts archive setup below and worldCollisionSystem.ts,
 * localWgs84Metric.ts, roadPathOwnership.ts, chunkRoadOwnership.ts.
 * No exports or persistence. WGS84 degrees, ASL, approximate metre steps.
 * Owns one CPU registry. No walls, steering or user input. Reports misses.
 * R232 via node --import tsx tests/city-road-support.ts. See r232-audit.md, CHANGELOG.md and city-road-graph.ts.
 */
import {WorldCollisionSystem} from '../src/planet/worldCollisionSystem.ts';
import {assignRoadOwners} from '../src/planet/chunkRoadOwnership.ts';
import {isNonVehiclePath} from '../src/planet/roadPathOwnership.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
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
const owners=assignRoadOwners(cells),sys=new WorldCollisionSystem();
const junctions=new Set<string>();
// Publish each complete source way once with stable cell order for shared fans.
for(const c of cells){
 const lat=c.bounds.minLat+.01,lon=c.bounds.minLon+.01,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
 const g=buildChunkRoadsGeometry(c,lat,lon,my,mx,pipe,undefined,id=>owners.get(id)===c.id,k=>!junctions.has(k));
 for(const n of g.corridor.junctions.values())if(n.count>=2)junctions.add(n.key);
 sys.registerChunk({...c.bounds,chunkId:c.id,strips:g.strips,disks:g.disks,barriers:g.barriers,buildings:[],culvertCount:g.corridor.culverts.length});
 console.log(c.id,g.strips.length);
}
const kinds=new Map<string,number>(),issues:string[]=[];
let count=0,ways=0,metres=0,miss=0,bridgeSamples=0,bridgeMiss=0;
// Test original source lines, including approximate alignments and ring centres.
// A missing sample is a review flag, not independent proof of player fall-through.
for(const c of cells)for(const r of c.roads){
 if(owners.get(r.id)!==c.id||isNonVehiclePath(r)||r.coords.length<2)continue;
 ways++;
 let last:number|undefined,bad=0;
 for(let i=1;i<r.coords.length;i++){
  const [a,b]=r.coords[i-1],[x,z]=r.coords[i];
  const len=Math.hypot((x-a)*111132,(z-b)*106200),n=Math.ceil(len/(.20));
  metres+=len;
  for(let j=0;j<n;j++){
   const lat=a+(x-a)*j/n,lon=b+(z-b)*j/n,terrain=pipe.sampleElevation(lat,lon);
   const g=last===undefined?sys.querySpawnSurface(lat,lon,terrain):sys.querySurface(lat,lon,last,terrain);
   kinds.set(g.surfaceKind,(kinds.get(g.surfaceKind)??0)+1);
   count++;
   if(r.bridge)bridgeSamples++;
   // Restart at each unsupported station so a gap cannot cascade.
   if(!g.hasCollider){
    const alt=sys.querySpawnSurface(lat,lon,terrain); console.log("gap",r.id,j,lat,lon,g.surfaceKind,terrain,last,alt.hasCollider,alt.elevM);
    if(!bad)issues.push([r.id,r.name,lat,lon,g.surfaceKind].join(' '));
    miss++;bad++;last=undefined;if(r.bridge)bridgeMiss++;
   }else last=g.elevM;
  }
 }
}
console.log(JSON.stringify({ways,count,metres,miss,bridgeMiss,bridgeSamples,flaggedWays:issues.length,kinds:Object.fromEntries(kinds)}));
console.log(issues.join('\n'));
