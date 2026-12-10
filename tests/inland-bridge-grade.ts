/**
 * File: tests/inland-bridge-grade.ts — actual Macal and global river grade regression.
 * Engineering fixture; loads original packaged DEM/chunk, uses real topology,
 * bridge emitters and WorldCollisionSystem. No data mutation or surveyed elevation.
 * Depends on riverBridgeGrade.ts, chunkBridgeBuilder.ts, chunkCorridorTopology.ts,
 * narcoElevationGrid.ts, narcoHydrology.ts, localWgs84Metric.ts, GeospatialPipeline,
 * chunkGeometryUtils.ts, worldCollisionSystem.ts, three, node fs/assert.
 * Consumer scripts/validateGeometry.mjs; local EN metres and WGS84 degrees;
 * deterministic fixture and source data; assertion fails build. Preserves legacy
 * nonriver footbridge behavior and rejects parallel/endpoint-only water evidence.
 * Knowledge R45 register and world-reconstruction.md. Status local candidate.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {narcoElevationGrid,parseNarcoElevationBinary} from '../src/world/narcoElevationGrid.ts';
import {narcoHydrology} from '../src/world/narcoHydrology.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {quantizeCoordKey,type ResolvedWaterwaySegment} from '../src/planet/chunkCorridorTypes.ts';
import {findElevatedRiverCrossing} from '../src/planet/riverBridgeGrade.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {buildContinuousBridge,type BridgeBuildContext} from '../src/planet/chunkBridgeBuilder.ts';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {WorldCollisionSystem} from '../src/planet/worldCollisionSystem.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
import type {NarcoChunkData,NarcoRoad} from '../src/world/worldRegistryTypes.ts';
const root='public/narco-world/regions/belize/';
const bytes=fs.readFileSync(root+'elevation_belize.bin');
const grid=parseNarcoElevationBinary('national',bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
assert.ok(grid);narcoElevationGrid.setNationalGrid(grid);
const pack=JSON.parse(fs.readFileSync(root+'chunk_packs/pack_r7_c1.json','utf8')) as Record<string,NarcoChunkData>;
const archived=pack.bz_r72_c14;
const ids=['w_207603077','w_959587069','w_176876069','w_372275102','w_1428879342','w_1428879343','w_791938251'];
const chunk={...archived,buildings:[],roads:archived.roads.filter(r=>ids.includes(r.id)),waterways:archived.waterways.filter(w=>w.kind==='river')};
const original=JSON.stringify(chunk);narcoHydrology.ingestChunk(chunk);
const lat=17.1568,lon=-89.0683,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat),pipe=new GeospatialPipeline();
const topo=resolveChunkCorridorTopology(chunk,lat,lon,my,mx,pipe);
const makeCtx=(la:number,lo:number,my:number,mx:number,toLocal:BridgeBuildContext['toLocal'],waterwaySegments?:readonly ResolvedWaterwaySegment[],bridgeAbutments?:Map<string,number>):BridgeBuildContext=>({asphalt:createPosNormUvBuf(),bridgeWalkways:createPosNormUvBuf(),concrete:createPosNormUvBuf(),steel:createPosNormUvBuf(),laneWhite:createPosNormUvBuf(),walkableBridges:[],strips:[],barriers:[],metersPerLat:my,metersPerLon:mx,toLocal,waterwaySegments,bridgeAbutments});
let meshChecks=0,registryChecks=0,chartChecks=0;
const peaks:number[]=[];
// Actual archived vehicular and parallel pedestrian routes use the same
// bounded grade policy and exact road-end connection, not a road overpass lift.
for(const road of chunk.roads.filter(r=>r.bridge)){
 const ctx=makeCtx(lat,lon,my,mx,topo.toLocalRaw,topo.waterwaySegments,topo.bridgeAbutments);
 const crossing=findElevatedRiverCrossing(road,ctx);assert.ok(crossing);assert.equal(crossing.waterwayId,'rw_206851171');
 buildContinuousBridge(road,ctx);
 const isWalk=road.highway==='footway';
 assert.ok(ctx.strips.length>20,'long mapped bridge must have actual interior grade stations');
 const first=ctx.strips[0],last=ctx.strips.at(-1)!;
 assert.equal(first.startElevM,topo.bridgeAbutments.get(quantizeCoordKey(...road.coords[0])));
 assert.equal(last.endElevM,topo.bridgeAbutments.get(quantizeCoordKey(...road.coords.at(-1)!)));
 const peak=Math.max(...ctx.strips.flatMap(s=>[s.startElevM,s.endElevM]));peaks.push(peak);
 assert.ok(peak>Math.max(first.startElevM,last.endElevM)+.4&&peak<Math.max(first.startElevM,last.endElevM)+1.001);
 assert.ok(peak<100,'do not invent highway-overpass lift');
 const geometry=toBufferGeometry(isWalk?ctx.bridgeWalkways:ctx.asphalt);assert.ok(geometry);
 const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({side:T.DoubleSide}));mesh.updateMatrixWorld(true);
 const registry=new WorldCollisionSystem();registry.registerChunk({chunkId:road.id,...chunk.bounds,strips:ctx.strips,barriers:ctx.barriers,disks:[],buildings:[],culvertCount:0});
 for(const s of ctx.strips){
  const la=(s.lat1+s.lat2)/2,lo=(s.lon1+s.lon2)/2,expected=(s.startElevM+s.endElevM)/2;
  const e=(lo-lon)*mx,z=-(la-lat)*my,drop=(e*e+z*z)/(2*WGS84_MEAN_RADIUS);
  const ray=new T.Raycaster(new T.Vector3(e,expected-drop+5,z),new T.Vector3(0,-1,0),0,10);
  const hit=ray.intersectObject(mesh)[0];assert.ok(hit);assert.ok(Math.abs(hit.point.y+drop-expected)<.003);meshChecks++;
  const support=registry.querySurface(la,lo,expected,expected-4);assert.ok(support.hasCollider);assert.equal(support.surfaceKind,isWalk?'overpass':'bridge');assert.ok(Math.abs(support.elevM-expected)<.001);registryChecks++;
 }
 geometry.dispose();mesh.material.dispose();
}
assert.equal(peaks.length,2);assert.ok(Math.abs(peaks[0]-peaks[1])<.02,'shared route grade');assert.equal(JSON.stringify(chunk),original,'archive mutation');
// Verify the production road builder forwards the resolved river topology.
const integrated=buildChunkRoadsGeometry(chunk,lat,lon,my,mx,pipe,topo);
for(const [kind,peak] of [['bridge',peaks[0]],['overpass',peaks[1]]] as const){
 const strips=integrated.strips.filter(s=>s.kind===kind);
 assert.ok(strips.length>20);assert.ok(Math.abs(Math.max(...strips.flatMap(s=>[s.startElevM,s.endElevM]))-peak)<.001);
}
// Global rotated/latitude-independent fixture: a finite true river crossing
// with both banks and high datum; parallel and touching paths must not activate.
for(const [la,lo] of [[17.1,-89.1],[-33,151],[65,20]])for(const angle of [0,.63,Math.PI/2,Math.PI]){
 const {metersPerLat:my,metersPerLon:mx}=localWgs84Metric(la),u=Math.cos(angle),v=Math.sin(angle);
 const geo=(x:number,z:number):[number,number]=>[la-(x*v+z*u)/my,lo+(x*u-z*v)/mx];
 const local=(a:number,b:number)=>{const east=(b-lo)*mx,south=-(a-la)*my;return{east,south,elev:75,rawElev:75,curveDrop:0};};
 const [a,b]=[geo(0,-20),geo(0,20)];const A=local(...a),B=local(...b);
 const w:ResolvedWaterwaySegment={waterwayId:'fixture',kind:'river',a:{e:A.east,s:A.south,lat:a[0],lon:a[1],elev:70},b:{e:B.east,s:B.south,lat:b[0],lon:b[1],elev:70},len:40,ux:-v,uz:u,nx:-u,nz:-v,halfW:5,waterY:70,bankTopY:75,bankTopAsl:75,curveDrop:0,inlandRiver:{startAsl:70,endAsl:70,startWaterY:70,endWaterY:70},crossingBreaks:[]};
 const base:NarcoRoad={id:'fixture-road',name:'',ref:'',highway:'footway',width:2,bridge:true,surface:'metal',coords:[geo(-30,0),geo(30,0)]};
 const ctx=makeCtx(la,lo,my,mx,local,[w]);
 assert.ok(findElevatedRiverCrossing(base,ctx));assert.ok(findElevatedRiverCrossing({...base,coords:[...base.coords].reverse()},ctx));
 assert.ok(findElevatedRiverCrossing({...base,coords:[geo(-30,0),geo(0,0),geo(30,0)]},ctx));
 assert.equal(findElevatedRiverCrossing({...base,coords:[geo(8,-20),geo(8,20)]},ctx),null);
 assert.equal(findElevatedRiverCrossing({...base,coords:[geo(-30,0),geo(-.5,0)]},ctx),null);
 assert.equal(findElevatedRiverCrossing({...base,bridge:false},ctx),null);
 assert.equal(findElevatedRiverCrossing(base,{...ctx,waterwaySegments:[{...w,kind:'drain'}]}),null);
 assert.equal(findElevatedRiverCrossing(base,{...ctx,waterwaySegments:[{...w,inlandRiver:undefined}]}),null);
 buildContinuousBridge(base,ctx);assert.ok(ctx.strips.length>20);assert.ok(Math.max(...ctx.strips.flatMap(s=>[s.startElevM,s.endElevM]))<76.181);
 const overpass=makeCtx(la,lo,my,mx,local,[]);buildContinuousBridge(base,overpass);assert.ok(Math.max(...overpass.strips.flatMap(s=>[s.startElevM,s.endElevM]))>80);
 chartChecks++;
}
console.log('INLAND_BRIDGE_GRADE_PASS',JSON.stringify({meshChecks,registryChecks,chartChecks,peaks}));
