/**
 * File tests/city-canal-banks.ts — offline Belize City structural smoke.
 * Engineering only. Reads public/narco-world/regions/belize elevation, overview
 * and packs via node:fs. Owns transient per-cell samples and process-local grids.
 * Imports ../src/geospatial/geospatialPipeline.ts, ../src/world/narcoHydrology.ts,
 * ../src/world/narcoElevationGrid.ts and ../src/planet/chunkRoadBuilder.ts.
 * Additional dependencies are the literal imports below including
 * ../src/planet/chunkBridgeBuilder.ts for submerged mesh verification.
 * Manual node --import tsx tests/city-canal-banks.ts. No exports or writes.
 * WGS84 degrees, metres ASL. Deterministic grid order. Throws on bad input.
 * Counts actual bank triangles and crossing seats, not legal parcels or continuous player travel.
 * Implemented R233. See r233-audit.md and CHANGELOG.md for bounds and limits.
 */
import {buildContinuousBridge} from '../src/planet/chunkBridgeBuilder.ts';
import {getEffectiveRoadWidth} from '../src/planet/roadDimensionPolicy.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
import {planBankSections} from '../src/planet/channelBankSections.ts';
import {planCanalBridgeSupports} from '../src/planet/canalBridgeSupports.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {emitChannelGeometry} from '../src/planet/chunkChannelGeometry.ts';
import {isNonVehiclePath} from '../src/planet/roadPathOwnership.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
import assert from 'node:assert/strict';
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
const buf=()=>({pos:[] as number[],norm:[] as number[],uv:[] as number[]});
let segments=0,joins=0,triangles=0;
const candidates=new Map<string,number>();
for(const c of cells){
 // Use the same WGS84 projection as the chunk builder and real road cuts.
 const lat=c.bounds.minLat+.01,lon=c.bounds.minLon+.01;
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
 const {corridor}=buildChunkRoadsGeometry(c,lat,lon,my,mx,pipe);
 const canals=corridor.waterwaySegments.filter(w=>w.kind==='canal');
 const plans=planBankSections(canals);
 const bankBuf=buf(),promenadeStrips:SurfaceStripCollider[]=[];
 emitChannelGeometry(canals,{waterBuf:buf(),bankBuf,coverBuf:buf(),railBuf:buf(),steelRailBuf:buf(),
  promenadeStrips,barriers:[],metersPerLat:my,metersPerLon:mx,ownsWaterway:()=>true});
 assert.ok(bankBuf.pos.every(Number.isFinite)&&bankBuf.norm.every(Number.isFinite));
 segments+=canals.length;
 for(const j of plans.values())if(j.end)joins++;
 // Inverse-project all support points and verify corresponding emitted
 // coordinates. Quantize only for lookup at one tenth of a millimetre.
 const key=(x:number,y:number,z:number)=>[x,y,z].map(v=>Math.round(v*1e4)).join('/');
 const vertices=new Set<string>();
 for(let i=0;i<bankBuf.pos.length;i+=3)vertices.add(key(bankBuf.pos[i],bankBuf.pos[i+1],bankBuf.pos[i+2]));
 for(const strip of promenadeStrips){
  if(strip.roadName!=='Canal coping')continue;
  assert.ok(strip.excludeFromSpawn&&strip.triangles?.length===2);
  for(const tri of strip.triangles){
   triangles++;
   for(const [la,lo,h] of tri){
    const x=(lo-lon)*mx,z=(lat-la)*my,y=h-(x*x+z*z)/(2*WGS84_MEAN_RADIUS);
    assert.ok(vertices.has(key(x,y,z)),c.id+' coping discrepancy');
   }
  }
 }
 // Count geometric candidates only. Reviewed structures keep priority.
 for(const r of c.roads){
  if(!r.bridge||isNonVehiclePath(r))continue;
  const ends=r.coords.map(([a,b])=>({e:(b-lon)*mx,s:(lat-a)*my}));
  const deck=getEffectiveRoadWidth(r)+(ends.some(p=>pipe.sampleElevation(lat-p.s/my,lon+p.e/mx)<.35)?2.45:0);
  const plan=planCanalBridgeSupports(ends,deck,corridor.waterwaySegments);
  if(plan)candidates.set(r.id,plan.clearOpeningM);
  if(r.id!=='w_1092725557')continue;
  // New Road looked blocked from below in the 16:45 video. Measure actual
  // submerged concrete along the bridge axis independently of planner output.
  const concrete=buf();
  buildContinuousBridge(r,{asphalt:buf(),bridgeWalkways:buf(),concrete,steel:buf(),laneWhite:buf(),
   walkableBridges:[],strips:[],barriers:[],metersPerLat:my,metersPerLon:mx,
   bridgeAbutments:corridor.bridgeAbutments,waterwaySegments:corridor.waterwaySegments,
   approaches:corridor.roads,toLocal:corridor.toLocalRaw});
  const [a,b]=ends,dx=b.e-a.e,dz=b.s-a.s,len=Math.hypot(dx,dz);
  let low=-Infinity,high=Infinity;
  for(let i=0;i<concrete.pos.length;i+=3){
   if(concrete.pos[i+1]>=-.5)continue;
   const station=((concrete.pos[i]-a.e)*dx+(concrete.pos[i+2]-a.s)*dz)/len;
   assert.ok(station>=-1e-6&&station<=len+1e-6);
   if(station<len/2)low=Math.max(low,station);
   else high=Math.min(high,station);
  }
  assert.ok(Number.isFinite(high-low)&&high-low>=.8*len-1e-6);
  console.log(JSON.stringify({id:r.id,len,low,high,opening:high-low}));
 }
}
console.log(JSON.stringify({cells:cells.length,segments,joins,triangles,candidates:Object.fromEntries(candidates)}));
assert.ok(cells.length>=27&&triangles>0&&joins>0&&candidates.has('w_1092725557'));
