/**
 * File: tests/native-crossing-passage.ts — native Coney pedestrian/median regression.
 * Node-only engineering fixture; exact source ways from data/coney-native-crossing.json,
 * production roadBoundaryPlan, nativeCrossingPassage, dividerEdgeCells, dividerAreaPlan,
 * dividerAreaMesh, meshQuadBuffer and pedestrianDeckSupport. Local metres/WGS84.
 * Controlled 1m ground datum, source/estimated widths and simplified junction context;
 * not a survey, full chunk, GPU raycast or player test. Consumer validateGeometry.mjs.
 * Deterministic, reads immutable fixture; checks actual finite geometry, mesh/support,
 * protected/restricted/grade controls. Knowledge consolidated-repair-working.md.
 * Status uncommitted, location acceptance outstanding.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {NarcoRoad} from '../src/world/worldRegistryTypes.ts';
import type {CivilSourceEvidence} from '../src/world/civilSourceEvidence.ts';
import {getRoadElevationLayerOffset,type ResolvedRoadCorridor,type MedianStripSpec} from '../src/planet/chunkCorridorTypes.ts';
import {planNativeCrossingPassages,nativeBridgePassageExclusions} from '../src/planet/nativeCrossingPassage.ts';
import {createRoadBoundaryPlan} from '../src/planet/roadBoundaryPlan.ts';
import {roadTopFootprints} from '../src/planet/medianRoadFootprint.ts';
import {deriveRoadEdgeDividers} from '../src/planet/dividerEdgeCells.ts';
import {planDividerAreas} from '../src/planet/dividerAreaPlan.ts';
import {emitDividerAreas} from '../src/planet/dividerAreaMesh.ts';
import {emitClippedApproachTop} from '../src/planet/roundaboutApproachTop.ts';
import {signedPolygonArea,subtractConvexPolygon} from '../src/planet/finitePolygonDifference.ts';
import {polygonBounds} from '../src/planet/medianPolygonBudget.ts';
import {resolveRoadDimensions} from '../src/planet/roadDimensionPolicy.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import {deckTriangleElevation,type DeckTriangle} from '../src/planet/pedestrianDeckSupport.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {narcoElevationGrid,parseNarcoElevationBinary} from '../src/world/narcoElevationGrid.ts';
import {narcoHydrology} from '../src/world/narcoHydrology.ts';
import {isSubsurfaceWaterway} from '../src/world/subsurfaceWaterwayPolicy.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
const source=JSON.parse(readFileSync(new URL('./data/coney-native-crossing.json',import.meta.url),'utf8')) as {sourceSha256:string;roads:NarcoRoad[];civilFeatures:CivilSourceEvidence[]};
assert.equal(source.sourceSha256,'5e6c50552ec723d74ab07d9690f0a4132a2429845b43460315a617011d5ae839');
const metric={lat:17.5076,lon:-88.19763,my:110700,mx:106200};
const context={junctions:new Map(),landings:new Map(),metric:{metersPerLat:metric.my,metersPerLon:metric.mx}};
const project=([lat,lon]:readonly[number,number])=>({x:(lon-metric.lon)*metric.mx,z:(metric.lat-lat)*metric.my});
const roads=source.roads.map(road=>{
 const width=resolveRoadDimensions(road).widthM;
 const pts=road.coords.map(([lat,lon])=>{const {x,z}=project([lat,lon]);const curveDrop=(x*x+z*z)/(2*WGS84_MEAN_RADIUS);return {e:x,s:z,y:1,rawElev:1+curveDrop,curveDrop,lat,lon,key:`${lat}:${lon}`,overCanal:false};});
 return {road,pts,width,halfW:width/2,layerY:getRoadElevationLayerOffset(road.highway),isFootway:road.highway==='footway',isMajor:false,isResidential:false,roundabout:null,leftEdgeMode:[],rightEdgeMode:[],leftSidewalkBreaks:[],rightSidewalkBreaks:[],segIsCulvert:[],segInRoundaboutZone:[]} satisfies ResolvedRoadCorridor;
});
const crossing=roads.find(r=>r.isFootway)!;
const plan=planNativeCrossingPassages(roads,source.civilFeatures,context);
assert.deepEqual(plan.issues,[]);assert.ok(plan.byRoad.has(crossing.road.id));assert.ok(plan.footprints.length>0);
const area=(p:readonly {x:number;z:number}[])=>Math.abs(signedPolygonArea(p));
const vehicle=roads.flatMap(r=>roadTopFootprints(r,context));
// Positive area of pedestrian residuals must never overlap a vehicle top.
let overlap=0;for(const p of plan.footprints)for(const v of vehicle)overlap+=Math.max(0,area(p.tri)-subtractConvexPolygon(p.tri,v.tri).reduce((n,r)=>n+area(r),0));
assert.ok(overlap<1e-7,`Duplicate road/path top ${overlap}`);
const boundary=createRoadBoundaryPlan(crossing,context.junctions,context.landings);
const buffer=()=>({pos:[] as number[],norm:[] as number[],uv:[] as number[]});
const pathBuf=buffer(),pathSupport:DeckTriangle[]=[];
const vertex=createRoadSurfaceProjector(metric.lat,metric.lon,metric.my,metric.mx);
for(const [i,tris] of plan.byRoad.get(crossing.road.id)!){
 const span=boundary.span(i)!;emitClippedApproachTop(pathBuf,tris,span.quad,0,1,.30);
 for(const [a,b,c] of tris)pathSupport.push(vertex(a,b,c,c)[0]);
}
let probes=0;
for(let i=0;i<pathBuf.pos.length;i+=9){
 // Probe actual upward numeric mesh triangle centroid independently of
 // support registration. Vertical skirts cannot supply walkable support.
 if(pathBuf.norm[i+1]<=.5)continue;
 const x=(pathBuf.pos[i]+pathBuf.pos[i+3]+pathBuf.pos[i+6])/3,z=(pathBuf.pos[i+2]+pathBuf.pos[i+5]+pathBuf.pos[i+8])/3;
 const y=(pathBuf.pos[i+1]+pathBuf.pos[i+4]+pathBuf.pos[i+7])/3+(x*x+z*z)/(2*WGS84_MEAN_RADIUS);
 const h=deckTriangleElevation(pathSupport,metric.lat-z/metric.my,metric.lon+x/metric.mx);assert.ok(h!==null&&Math.abs(h-y)<1e-6);probes++;
}
assert.ok(probes>0);
// The complete mapped path must remain supported from endpoint to endpoint,
// not merely have mutually disjoint fragments on each side of asphalt.
const vehicleSupport=vehicle.map(({tri:[a,b,c]})=>vertex(a,b,c,c)[0]);
let continuousProbes=0;
for(let i=1;i<crossing.pts.length;i++){
 const a=crossing.pts[i-1],b=crossing.pts[i],steps=Math.ceil(Math.hypot(b.e-a.e,b.s-a.s)/.05);
 for(let j=0;j<=steps;j++){
  const t=j/steps,x=a.e+(b.e-a.e)*t,z=a.s+(b.s-a.s)*t;
  const la=metric.lat-z/metric.my,lo=metric.lon+x/metric.mx;
  assert.ok(deckTriangleElevation([...pathSupport,...vehicleSupport],la,lo)!==null,`Missing passage support at ${i}:${t}`);continuousProbes++;
 }
}
const cells=deriveRoadEdgeDividers(roads,context,[],metric).map(c=>c.source);
assert.ok(cells.length,'actual Coney pair must produce a median candidate');
const before=planDividerAreas(cells,roads,context),after=planDividerAreas(cells,roads,{...context,pedestrianPassages:plan.footprints});
const total=(p:typeof before)=>p.concrete.reduce((n,f)=>n+area(f.ring),0);
const removed=total(before)-total(after);assert.ok(removed>.1,'native crossing must open actual inferred Coney divider');
let remaining=0;for(const f of after.concrete)for(const p of plan.footprints)remaining+=Math.max(0,area(f.ring)-subtractConvexPolygon(f.ring,p.tri).reduce((n,r)=>n+area(r),0));
assert.ok(remaining<1e-7,`Median still covers pedestrian surface ${remaining}`);
const curb=buffer(),turf=buffer(),medianSupport:SurfaceStripCollider[]=[];
emitDividerAreas(cells,roads,{...context,pedestrianPassages:plan.footprints},[],()=>curb,turf,medianSupport,vertex);
let medianOpeningProbes=0;
for(const p of plan.footprints){
 const x=p.tri.reduce((n,v)=>n+v.x,0)/3,z=p.tri.reduce((n,v)=>n+v.z,0)/3;
 const la=metric.lat-z/metric.my,lo=metric.lon+x/metric.mx;
 assert.equal(deckTriangleElevation(medianSupport.flatMap(s=>s.triangles??[]),la,lo),null);medianOpeningProbes++;
}
// Explicit restricted node, protected ground and incompatible grade must
// decline the entire new path rather than remove working infrastructure.
const restricted=source.civilFeatures.map(r=>r.sourceType==='node'?{...r,roles:[...r.roles,'crossing_restriction' as const]}:r);
assert.equal(planNativeCrossingPassages(roads,restricted,context).byRoad.size,0);
const ring=plan.footprints[0].tri;
assert.equal(planNativeCrossingPassages(roads,source.civilFeatures,context,[{ring,bounds:polygonBounds(ring)}]).byRoad.size,0);
// A bridge absent from the ordinary resolved corridor still vetoes the
// physical replacement when its conservative deck envelope overlaps.
const bridge={...crossing.road,id:'protected-bridge',bridge:true};
assert.equal(planNativeCrossingPassages(roads,source.civilFeatures,context,nativeBridgePassageExclusions([bridge],metric)).byRoad.size,0);
const unrelated=roads.map(r=>r.road.id==='w_376143446'?{...r,road:{...r.road,sourceNodeIds:r.road.sourceNodeIds?.map(id=>'other-'+id)}}:r);
assert.equal(planNativeCrossingPassages(unrelated,source.civilFeatures,context).byRoad.size,0);
const high=roads.map(r=>r.isFootway?{...r,layerY:r.layerY+2}:r);
assert.equal(planNativeCrossingPassages(high,source.civilFeatures,context).byRoad.size,0);
console.log(`Native Coney passage PASS: ${probes} upward mesh/support probes, ${continuousProbes} continuous centerline probes, ${medianOpeningProbes} no-median-support probes, ${cells.length} inferred cells, ${removed.toFixed(3)}m² native passage removed from divider; no vehicle overlap, controlled grade and estimated widths`);

// Actual archived grid/hydrology admission: same native polyline, no grade override.
const root='public/narco-world/regions/belize/',pipe=new GeospatialPipeline();
for(const id of ['belize','belize_city'] as const){
 const b=readFileSync(root+'elevation_'+id+'.bin'),g=parseNarcoElevationBinary(id,b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
 assert.ok(g);if(id==='belize')narcoElevationGrid.setNationalGrid(g);else narcoElevationGrid.setCityInsetGrid(g);
}
narcoHydrology.ingestOverview(JSON.parse(readFileSync(root+'overview_vectors.json','utf8')));
for(const name of ['pack_r8_c5.json','pack_r9_c5.json']){
 const chunks=JSON.parse(readFileSync(root+'chunk_packs/'+name,'utf8')) as Record<string,import('../src/world/worldRegistryTypes.ts').NarcoChunkData>;
 for(const c of Object.values(chunks))narcoHydrology.ingestChunk(c);
}
const evidence=JSON.parse(readFileSync(new URL('./data/coney-native-drain.json',import.meta.url),'utf8'));
assert.equal(evidence.sourceSha256,source.sourceSha256);
assert.ok(isSubsurfaceWaterway(evidence.native));
assert.deepEqual(evidence.native.coords.map((p:number[])=>p.map(v=>Math.round(v*1e6)/1e6)),evidence.archived.coords);
const endpoint=crossing.pts[0];
const underground=narcoHydrology.queryWaterway(endpoint.lat,endpoint.lon);
assert.ok(underground?.subsurface&&underground.distM<underground.halfWidthM,JSON.stringify(underground));
const elevations=crossing.pts.map(p=>{
 for(const detail of [true,false]){const s=pipe.sampleTerrain(p.lat,p.lon,detail);assert.ok(s.isLand&&!s.isInlandWaterway&&s.elevationMeters>0,JSON.stringify(s));}
 return pipe.sampleElevation(p.lat,p.lon);
});
const graded=roads.map(r=>({...r,pts:r.pts.map(p=>{const s=pipe.sampleTerrain(p.lat,p.lon,true);const rawElev=Math.max(.32,s.elevationMeters);return {...p,y:rawElev-p.curveDrop,rawElev,overCanal:s.isInlandWaterway};})}));
const archivedPlan=planNativeCrossingPassages(graded,source.civilFeatures,context);
assert.ok(archivedPlan.byRoad.has(crossing.road.id),JSON.stringify(archivedPlan.issues));
assert.ok(archivedPlan.footprints.length>0);
const creek=pipe.sampleTerrain(17.4954,-88.187,true);assert.ok(creek.isInlandWaterway&&!creek.isLand);
console.log(`Archived Coney dry passage PASS: ${elevations.map(e=>e.toFixed(3)).join(', ')}m; ${archivedPlan.footprints.length} residual triangles; genuine creek remains wet`);
