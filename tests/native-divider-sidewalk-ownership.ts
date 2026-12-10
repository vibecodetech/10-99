/**
 * File: tests/native-divider-sidewalk-ownership.ts — native finite area regression.
 * Engineering validation; reads immutable native fixture and archived DEM,
 * owns only transient numeric mesh/support buffers. Depends on production
 * roadSidewalkConstruction.ts, dividerAreaPlan.ts, dividerAreaMesh.ts,
 * dividerPhysicalExclusions.ts, measuredPavementGeometry.ts, geodesy and
 * hydrology modules. Consumer scripts/validateGeometry.mjs.
 * Local metres/WGS84 and ASL; deterministic. Actual native Belize coordinates,
 * controlled and archived grades. Finite reservation broad phase parity. Independent convex intersection and area
 * checks; no GPU, gameplay, world writes or surveyed dimensions.
 * Knowledge consolidated-repair-working.md. Uncommitted candidate.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {dividerPhysicalExclusions} from '../src/planet/dividerPhysicalExclusions.ts';
import {planDividerAreas,type DividerAreaPlan} from '../src/planet/dividerAreaPlan.ts';
import {createDividerReservationBounds} from '../src/planet/dividerReservationBounds.ts';
import {emitDividerAreas} from '../src/planet/dividerAreaMesh.ts';
import {createPavementExclusionIndex} from '../src/planet/civilPavementClip.ts';
import {northFrontLandingSections} from '../src/planet/northFrontLanding.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {planSidewalkCorners} from '../src/planet/sidewalkCornerPlan.ts';
import {constructRoadSidewalks} from '../src/planet/roadSidewalkConstruction.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import {FiniteBoundsIndex} from '../src/planet/finiteBoundsIndex.ts';
import {civilArea,intersectCivilConvex,triangulateCivilRing} from '../src/planet/civilFootprintGeometry.ts';
import {emitMeasuredPavement} from '../src/planet/measuredPavementGeometry.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {narcoElevationGrid,parseNarcoElevationBinary} from '../src/world/narcoElevationGrid.ts';
import {narcoHydrology} from '../src/world/narcoHydrology.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
import type {MedianStripSpec} from '../src/planet/chunkCorridorTypes.ts';
import type {RoadTopFootprint} from '../src/planet/medianRoadFootprint.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
import type {PosNormUvBuf} from '../src/planet/meshQuadBuffer.ts';
const {chunk}=JSON.parse(fs.readFileSync('tests/data/native-sidewalk-context.json','utf8')) as {chunk:NarcoChunkData};
const lat=17.506,lon=-88.1963,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat),chart={lat,lon,my,mx};
const buf=():PosNormUvBuf=>({pos:[],norm:[],uv:[]});
const buffers=()=>({curb:buf(),redCurb:buf(),yellowCurb:buf(),asphalt:buf(),laneWhite:buf()});
const area=(p:DividerAreaPlan)=>p.concrete.reduce((n,f)=>n+Math.abs(civilArea(f.ring)),0);
/** Independent horizontal intersections. These are pairwise sums (not union
 * area), and may include intentionally separate grade layers. */
function overlaps(p:DividerAreaPlan,walks:RoadTopFootprint[]){
 const ix=new FiniteBoundsIndex(walks);let count=0,sum=0;
 for(const f of p.concrete)for(const s of ix.query(f)){
  const a=Math.abs(civilArea(intersectCivilConvex(f.ring,s.tri)));
  if(a>1e-6){count++;sum+=a;}
 }
 return {count,sum};
}
function nativeCase(pipe:{sampleElevation:(la:number,lo:number)=>number},label:string){
 const c=resolveChunkCorridorTopology(chunk,lat,lon,my,mx,pipe),landings=northFrontLandingSections(chunk.roads,my,mx);
 const buildings=dividerPhysicalExclusions([],[],{records:chunk.buildings,...chart}),physical=[...dividerPhysicalExclusions(c.waterwaySegments,c.measuredPavements??[]),...buildings];
 const context={junctions:c.junctions,landings,roundabouts:c.roundabouts,groundExclusions:createPavementExclusionIndex(buildings),metric:{metersPerLat:my,metersPerLon:mx}};
 const corners=planSidewalkCorners(c,chunk,lat,lon,my,mx,()=>true,()=>true),ex=createPavementExclusionIndex(physical),b=buffers(),strips:SurfaceStripCollider[]=[];
 const walks=constructRoadSidewalks(c,chart,landings,corners,ex,b,strips,()=>true);
 assert.ok(walks.length>1000&&strips.length>1000);
 const before=planDividerAreas(c.dividerCandidates!,c.roads,context,c.roundabouts,physical),after=planDividerAreas(c.dividerCandidates!,c.roads,{...context,sidewalkTops:walks},c.roundabouts,physical);
 const old=overlaps(before,walks),now=overlaps(after,walks);
 console.log(label,JSON.stringify({sidewalkTops:walks.length,old,now,beforeM2:area(before),afterM2:area(after),removedM2:area(before)-area(after)}));
 // The production broad phase must retain every relevant triangle, preserve
 // owned mesh bytes and produce the identical divider plan at both grades.
 const reserve=createDividerReservationBounds(c.dividerCandidates!),scopedBuffers=buffers(),scopedStrips:SurfaceStripCollider[]=[];
 const scoped=constructRoadSidewalks(c,chart,landings,corners,ex,scopedBuffers,scopedStrips,()=>true,reserve);
 assert.ok(scoped.length>0&&scoped.length<walks.length);
 assert.deepEqual(scoped,walks.filter(w=>reserve(w.tri)));
 assert.deepEqual(scopedBuffers,b);assert.deepEqual(scopedStrips,strips);
 assert.deepEqual(planDividerAreas(c.dividerCandidates!,c.roads,{...context,sidewalkTops:scoped},c.roundabouts,physical),after);
 const foreignBuffers=buffers(),foreignStrips:SurfaceStripCollider[]=[];
 const scopedForeign=constructRoadSidewalks(c,chart,landings,corners,ex,foreignBuffers,foreignStrips,()=>false,reserve);
 assert.deepEqual(scopedForeign,scoped);assert.equal(foreignStrips.length,0);
 assert.ok(Object.values(foreignBuffers).every(v=>!v.pos.length));
 console.log(`${label}: divider reservations ${walks.length} -> ${scoped.length}, identical divider plan and owned buffers`);
 assert.ok(old.sum>1&&area(before)-area(after)>1);
 assert.equal(now.count,0,'positive-area competing median/sidewalk surfaces');
 assert.ok(Math.abs(area(before)-area(after)-old.sum)<.001,'only actual overlapping area removed');
 // Use same complete corner plan, but change only ordinary mesh ownership.
 // Foreign reservations must not disappear or leak visible mesh/support.
 if(label==='controlled'){
  const none=buffers(),foreign:SurfaceStripCollider[]=[];
  const shadow=constructRoadSidewalks(c,chart,landings,corners,ex,none,foreign,()=>false);
  assert.deepEqual(shadow,walks);assert.equal(foreign.length,0);assert.ok(Object.values(none).every(v=>!v.pos.length));
 }
 // Check actual emitted divider mesh against geographic triangle support.
 const curb=buf(),turf=buf(),support:SurfaceStripCollider[]=[];
 emitDividerAreas(c.dividerCandidates!,c.roads,{...context,sidewalkTops:walks},c.roundabouts,()=>curb,turf,support,createRoadSurfaceProjector(lat,lon,my,mx),physical);
 assert.ok(curb.pos.every(Number.isFinite)&&turf.pos.every(Number.isFinite));
 let probes=0;
 for(const mesh of [curb,turf])for(let i=0;i<mesh.pos.length;i+=9){
  if(mesh.norm[i+1]<.5)continue;
  const x=(mesh.pos[i]+mesh.pos[i+3]+mesh.pos[i+6])/3,y=(mesh.pos[i+1]+mesh.pos[i+4]+mesh.pos[i+7])/3,z=(mesh.pos[i+2]+mesh.pos[i+5]+mesh.pos[i+8])/3;
  // Filter candidate support via finite triangle bounds, independent centroid
  // check below uses the actual triangle vertices rather than strip width.
  if(probes>=120)break;
  const h=deckTriangleElevation(support.flatMap(s=>s.triangles??[]),lat-z/my,lon+x/mx);
  assert.ok(h!==null&&h>=y+(x*x+z*z)/(2*WGS84_MEAN_RADIUS)-.001);probes++;
 }
 assert.ok(probes>0);
 // The same numerical partition supplies exclusion and measured mesh.
 let patches=0;for(const p of c.measuredPavements??[]){
  const mesh=buf(),s:SurfaceStripCollider[]=[];emitMeasuredPavement(p,mesh,s,lat,lon,my,mx);
  const triangles=dividerPhysicalExclusions([],[p]);
  assert.equal(mesh.pos.length/9,triangles.length);
  for(const [i,t] of triangles.entries())assert.deepEqual(mesh.pos.slice(i*9,i*9+9),t.ring.flatMap(v=>[v.x,(v as {y:number}).y,v.z]));
  assert.ok(Math.abs(triangles.reduce((n,t)=>n+Math.abs(civilArea(t.ring)),0)-Math.abs(civilArea(p.ring)))<1e-6);patches++;
 }
 assert.ok(patches>0);console.log(`${label}: ${probes} divider support probes, ${patches} shared measured polygon partitions`);
}
// A physically separate high walkway cannot erase a ground-level median.
const m:MedianStripSpec={roadId:'grade-control',roadName:'Grade control',ax:0,az:0,bx:10,bz:0,widthM:4,yStart:1,yEnd:1,aslStart:1,aslEnd:1,lat1:lat,lon1:lon,lat2:lat,lon2:lon+10/mx};
const high:RoadTopFootprint={tri:[{x:4,z:-3,y:7},{x:6,z:-3,y:7},{x:5,z:3,y:7}],ux:1,uz:0,minX:4,maxX:6,minZ:-3,maxZ:3};
const plain={junctions:new Map(),landings:new Map()};
assert.ok(Math.abs(area(planDividerAreas([m],[],{...plain,sidewalkTops:[high]}))-40)<1e-7);
// The actual near-collinear native outline retains its source vertices and area.
const b=chunk.buildings.find(b=>b.id==='b_1302992264')!;assert.ok(b);
const ring=b.footprint.map(([la,lo])=>({x:(lo-lon)*mx,z:(lat-la)*my}));
assert.ok(Math.abs(triangulateCivilRing(ring).reduce((n,t)=>n+Math.abs(civilArea(t)),0)-Math.abs(civilArea(ring)))<1e-7);
nativeCase({sampleElevation:()=>2},'controlled');
const root='public/narco-world/regions/belize/';
for(const id of ['belize','belize_city'] as const){const b=fs.readFileSync(root+'elevation_'+id+'.bin'),g=parseNarcoElevationBinary(id,b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));assert.ok(g);if(id==='belize')narcoElevationGrid.setNationalGrid(g);else narcoElevationGrid.setCityInsetGrid(g);}
narcoHydrology.ingestOverview(JSON.parse(fs.readFileSync(root+'overview_vectors.json','utf8')));
for(const name of ['pack_r8_c5.json','pack_r9_c5.json'])for(const c of Object.values(JSON.parse(fs.readFileSync(root+'chunk_packs/'+name,'utf8')) as Record<string,NarcoChunkData>))narcoHydrology.ingestChunk(c);
nativeCase(new GeospatialPipeline(),'archived');
// Validate the revised triangulator against every archived building record
// at its chunk-local chart. The ordinary sub-six-square-metre gate remains.
let archivedBuildings=0;
for(const name of fs.readdirSync(root+'chunk_packs').filter(n=>n.endsWith('.json')).sort()){
 for(const record of Object.values(JSON.parse(fs.readFileSync(root+'chunk_packs/'+name,'utf8')) as Record<string,NarcoChunkData>)){
  const la=(record.bounds.minLat+record.bounds.maxLat)/2,lo=(record.bounds.minLon+record.bounds.maxLon)/2;
  const {metersPerLat:a,metersPerLon:o}=localWgs84Metric(la);
  for(const building of record.buildings){
   dividerPhysicalExclusions([],[],{records:[building],lat:la,lon:lo,my:a,mx:o});archivedBuildings++;
  }
 }
}
assert.equal(archivedBuildings,172421);
console.log(`Archived building exclusion admission: ${archivedBuildings} records, zero errors (existing small-ring gate retained)`);
