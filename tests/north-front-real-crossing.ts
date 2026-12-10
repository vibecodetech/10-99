/**
 * File: tests/north-front-real-crossing.ts — production-data North Front route gate.
 * Purpose: exercise both approaches and the bridge using actual packaged DEM and
 * reconstructed hydrology, road ownership, generated mesh and collision registry.
 * Responsibilities: contiguous foot-support samples, independent mesh rays and
 * six-wheel truck fit on mapped centreline; report concrete failures.
 * Non-responsibilities: actual UI input, rendered terrain visual acceptance, survey.
 * Depends on: actual Belize packs/DEM, GeospatialPipeline, chunkRoadOwnership,
 * chunkCorridorTopology, chunkRoadBuilder, worldCollisionSystem, dumpTruckWorld.
 * Consumer: scripts/validateGeometry.mjs. Units WGS84 degrees, metres ASL.
 * Deterministic local test; fails if any required probe fails; no network/writes.
 * Knowledge: recording-audit-register.md and CHANGELOG.md. Status: CI pending.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {narcoElevationGrid,parseNarcoElevationBinary} from '../src/world/narcoElevationGrid.ts';
import {narcoHydrology} from '../src/world/narcoHydrology.ts';
import {assignRoadOwners} from '../src/planet/chunkRoadOwnership.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {WorldCollisionSystem} from '../src/planet/worldCollisionSystem.ts';
import {TruckWorld,offsetTruck,type TruckPose} from '../src/vehicle/dumpTruckWorld.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
import type {GeodeticCoord} from '../src/types.ts';
const base='public/narco-world/regions/belize/';
for(const id of ['belize','belize_city'] as const){
 const b=fs.readFileSync(base+'elevation_'+id+'.bin'),g=parseNarcoElevationBinary(id,b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
 assert.ok(g);if(id==='belize')narcoElevationGrid.setNationalGrid(g);else narcoElevationGrid.setCityInsetGrid(g);
}
narcoHydrology.ingestOverview(JSON.parse(fs.readFileSync(base+'overview_vectors.json','utf8')));
const all=Object.assign({},...['pack_r8_c5.json','pack_r9_c5.json'].map(p=>JSON.parse(fs.readFileSync(base+'chunk_packs/'+p,'utf8')))) as Record<string,NarcoChunkData>;
const focus=all.bz_r89_c58;assert.ok(focus);
const active=Object.values(all).filter(c=>Math.abs(c.row-focus.row)<=1&&Math.abs(c.col-focus.col)<=1);
for(const chunk of active)narcoHydrology.ingestChunk(chunk);
const pipe=new GeospatialPipeline(),owners=assignRoadOwners(active),sys=new WorldCollisionSystem();
const ids=['w_30751890','w_1092725323','w_1092725322'];
assert.ok(ids.every(id=>owners.get(id)===focus.id),'Bridge/approach must share owner when all are resident');
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
const meshes:{lat:number;lon:number;mx:number;items:T.Mesh[]}[]=[];
const my=111132;
for(const chunk of active){
 const lat=(chunk.bounds.minLat+chunk.bounds.maxLat)/2,lon=(chunk.bounds.minLon+chunk.bounds.maxLon)/2,mx=111320*Math.cos(lat*Math.PI/180);
 const corridor=resolveChunkCorridorTopology(chunk,lat,lon,my,mx,pipe);
 const g=buildChunkRoadsGeometry(chunk,lat,lon,my,mx,pipe,corridor,id=>owners.get(id)===chunk.id);
 sys.registerChunk({...chunk.bounds,chunkId:chunk.id,strips:g.strips,disks:g.disks,barriers:g.barriers,buildings:[],culvertCount:g.corridor.culverts.length});
 meshes.push({lat,lon,mx,items:[g.asphalt,g.concreteRoad,g.unpaved,g.curb,g.bridgeWalkways].filter((x):x is T.BufferGeometry=>x!==null).map(x=>new T.Mesh(x,mat))});
}
const [before,bridge,after]=ids.map(id=>focus.roads.find(r=>r.id===id)!);
assert.deepEqual(before.coords.at(-1),bridge.coords[0]);assert.deepEqual(bridge.coords.at(-1),after.coords[0]);
const [la,lo]=bridge.coords[0],end=bridge.coords.at(-1)!,mx=111320*Math.cos(la*Math.PI/180);
const heading=Math.atan2((end[1]-lo)*mx,(end[0]-la)*my),span=Math.hypot((end[1]-lo)*mx,(end[0]-la)*my);
const start:GeodeticCoord={latDeg:la,lonDeg:lo,altMeters:0};
const failures:string[]=[];
const failureGroups:Record<string,number>={};
function record(kind:string,data:unknown){failures.push(kind+' '+JSON.stringify(data));failureGroups[kind]=(failureGroups[kind]??0)+1;}
function ray(p:GeodeticCoord,alt:number):number|null{
 let best:number|null=null;
 for(const m of meshes){
  const x=(p.lonDeg-m.lon)*m.mx,z=-(p.latDeg-m.lat)*my,d=(x*x+z*z)/(2*6371008.8);
  const r=new T.Raycaster(new T.Vector3(x,alt+.32-d,z),new T.Vector3(0,-1,0),0,1.32);
  for(const hit of r.intersectObjects(m.items))if(hit.face&&hit.face.normal.y>.5){const y=hit.point.y+d;if(best===null||y>best)best=y;}
 }
 return best;
}
let probes=0,truckSteps=0;
// Straight local test line follows the actual short connector and its near-collinear
// approaches. Limit to 6 m each side so it does not cross an unrelated turn.
for(const side of [0,-3.65,3.65])for(const direction of [1,-1]){
 const a=direction===1?-6:span+6,b=direction===1?span+6:-6,n=Math.ceil(Math.abs(b-a)/.15);
 let prev:number|undefined;
 for(let i=0;i<=n;i++){
  const d=a+(b-a)*i/n,p=offsetTruck(start,heading,side,d),terrain=pipe.sampleElevation(p.latDeg,p.lonDeg);
  const h=prev===undefined?sys.querySpawnSurface(p.latDeg,p.lonDeg,terrain):sys.querySurface(p.latDeg,p.lonDeg,prev,terrain);
  const visible=ray(p,h.elevM);
  if(!h.hasCollider||h.elevM<.05||(prev!==undefined&&Math.abs(h.elevM-prev)>.28)||visible===null||Math.abs(visible-h.elevM)>.025){
   // Independent spawn query distinguishes an absent top from cascading loss
   // of reach after one gap. Original sequential acceptance remains unchanged.
   const highest=sys.querySpawnSurface(p.latDeg,p.lonDeg,terrain);
   record('foot support '+side+' direction '+direction,{side,direction,d,lat:p.latDeg,lon:p.lonDeg,prev,terrain,h,visible,highest,highestMesh:ray(p,highest.elevM)});
  }
  prev=h.elevM;probes++;
 }
}
const truck=new TruckWorld(sys,pipe);
for(const direction of [1,-1]){
 const from=direction===1?-6:span+6,to=direction===1?span+6:-6,h=direction===1?heading:heading+Math.PI;
 const p=offsetTruck(start,heading,0,from);p.altMeters=sys.querySpawnSurface(p.latDeg,p.lonDeg,pipe.sampleElevation(p.latDeg,p.lonDeg)).elevM;
 let pose:TruckPose|null=truck.fit(p,h,true);
 if(!pose){record('truck initial fit',{direction,reason:truck.getLastFitFailure()});continue;}
 const n=Math.ceil(Math.abs(to-from)/.25);
 for(let i=1;i<=n;i++){const target=offsetTruck(start,heading,0,from+(to-from)*i/n);target.altMeters=pose.geo.altMeters;
  const next:TruckPose|null=truck.fit(target,h,true,pose);
  if(!next){record('truck traversal',{direction,i,reason:truck.getLastFitFailure(),target});break;}
  pose=next;truckSteps++;
 }
}
for(const m of meshes)for(const item of m.items)item.geometry.dispose();mat.dispose();
console.log('North Front real DEM crossing',JSON.stringify({probes,truckSteps,failures:failures.length,failureGroups,firstFailures:failures.slice(0,12)}));
assert.equal(failures.length,0,'Real crossing remains defective; see exact probe evidence');
