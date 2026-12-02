/**
 * File: tests/native-crossing-ladder.ts — actual native Coney crossing regression.
 * Engineering validation; no GPU, source mutation, networking or gameplay.
 * Depends on exact selected OSM records (tests/data/coney-native-crossing.json),
 * civilCrossingSourceBinding.ts, civilCrossingMesh.ts, roadBoundaryPlan.ts,
 * roadSurfaceTriangles.ts, roadDimensionPolicy.ts and WGS84 geodesy.
 * Native coordinates and lane estimates are real source; grade deliberately
 * controlled at 1m local Y. Not a surveyed road width or deployed scene.
 * Checks four exact vehicle associations, complete ladder paint, no support
 * mutation, no unrelated pavement paint, no guessed missing/invalid width,
 * and conflicting source style/node rejection. Deterministic Node assertions.
 * Consumer scripts/validateGeometry.mjs; knowledge consolidated-repair-working.md.
 * Status: uncommitted; browser and terrain grade acceptance outstanding.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {NarcoRoad} from '../src/world/worldRegistryTypes.ts';
import type {CivilSourceEvidence} from '../src/world/civilSourceEvidence.ts';
import type {ResolvedRoadCorridor} from '../src/planet/chunkCorridorTypes.ts';
import {bindCivilCrossingRoads} from '../src/planet/civilCrossingSourceBinding.ts';
import {emitCivilCrossingPaint} from '../src/planet/civilCrossingMesh.ts';
import {createRoadBoundaryPlan} from '../src/planet/roadBoundaryPlan.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import {resolveRoadDimensions} from '../src/planet/roadDimensionPolicy.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
import {planCivilConstruction} from '../src/planet/civilConstructionPlan.ts';
import {civilArea} from '../src/planet/civilFootprintGeometry.ts';
import {projectCivilCrossing} from '../src/planet/civilCrossingProjection.ts';
const source=JSON.parse(readFileSync(new URL('./data/coney-native-crossing.json',import.meta.url),'utf8')) as {sourceSha256:string;roads:NarcoRoad[];civilFeatures:CivilSourceEvidence[]};
assert.equal(source.sourceSha256,'5e6c50552ec723d74ab07d9690f0a4132a2429845b43460315a617011d5ae839');
const crossing=source.civilFeatures.find(r=>r.id==='w_1076915587')!;
const chart={lat:17.5076,lon:-88.19763,my:110700,mx:106200,radiusM:WGS84_MEAN_RADIUS};
const project=([lat,lon]:readonly[number,number])=>({x:(lon-chart.lon)*chart.mx,z:(chart.lat-lat)*chart.my});
const binding=bindCivilCrossingRoads(crossing,source.roads);
assert.deepEqual([...binding.roadIds].sort(),['w_376143446','w_416731930','w_553113464','w_553113465']);
assert.equal(binding.estimateWidthM,2.2);
const plan=planCivilConstruction(source.civilFeatures,project,()=>binding.estimateWidthM).paths[0];
assert.equal(plan.marking,'ladder');assert.equal(plan.widthBasis,'path-type-estimate');
const vertex=createRoadSurfaceProjector(chart.lat,chart.lon,chart.my,chart.mx);
// Build the actual ordinary pavement boundary algorithm on the full native
// source polylines; grade, junction context and widths remain provisional.
const strips=source.roads.filter(r=>binding.roadIds.has(r.id)).flatMap(road=>{
 const width=resolveRoadDimensions(road).widthM;
 const pts=road.coords.map(([lat,lon])=>{const {x,z}=project([lat,lon]);return {e:x,s:z,y:1,rawElev:1+(x*x+z*z)/(2*chart.radiusM),curveDrop:0,lat,lon,key:`${lat}:${lon}`,overCanal:false};});
 const rc={road,pts,width,halfW:width/2,layerY:0,isFootway:false,isMajor:false,isResidential:false,roundabout:null,leftEdgeMode:[],rightEdgeMode:[],leftSidewalkBreaks:[],rightSidewalkBreaks:[],segIsCulvert:[],segInRoundaboutZone:[]} satisfies ResolvedRoadCorridor;
 const boundary=createRoadBoundaryPlan(rc,new Map(),new Map());
 return pts.slice(1).flatMap((_,i)=>{const span=boundary.span(i);return span?[{kind:'road',sourceRoadIds:[road.id],triangles:vertex(...span.quad)}]:[];});
});
const empty=()=>({pos:[] as number[],norm:[] as number[],uv:[] as number[]});
const ground=()=>1;
const before=JSON.stringify(strips),buf=empty();
const audit=emitCivilCrossingPaint(buf,source.civilFeatures,strips,chart,ground,source.roads);
assert.deepEqual(audit.paintedSourceIds,[crossing.id]);assert.deepEqual(audit.estimatedWidthSourceIds,[crossing.id]);
assert.ok(audit.paintTriangles>0);assert.equal(JSON.stringify(strips),before);
// Every associated road individually receives paint, without reliance on a
// generic polygon or the other three roads filling its support footprint.
for(const id of binding.roadIds){const out=empty();assert.ok(emitCivilCrossingPaint(out,source.civilFeatures,strips.filter(s=>s.sourceRoadIds.includes(id)),chart,ground,source.roads).paintTriangles>0,id);}
assert.equal(emitCivilCrossingPaint(empty(),source.civilFeatures,strips.map(s=>({...s,sourceRoadIds:['unrelated']})),chart,ground,source.roads).paintTriangles,0);
assert.equal(emitCivilCrossingPaint(empty(),source.civilFeatures,strips,chart,ground,source.roads.filter(r=>r.id!==crossing.id)).paintTriangles,0);
const mismatch=source.roads.map(r=>r.id===crossing.id?{...r,coords:r.coords.map(([lat,lon])=>[lat,lon+.000001] as [number,number])}:r);
assert.equal(bindCivilCrossingRoads(crossing,mismatch).estimateWidthM,null);
const contradictory=source.civilFeatures.map(r=>r.sourceType==='node'?{...r,tags:{...r.tags,'crossing:markings':'zebra'}}:r);
assert.equal(emitCivilCrossingPaint(empty(),contradictory,strips,chart,ground,source.roads).paintTriangles,0);
assert.equal(planCivilConstruction([{...crossing,tags:{...crossing.tags,width:'invalid'}}],project,()=>2.2).paths.length,0);
// Separate straight test: a 4 x 2m crossing has 2x4x.15m rails
// plus 4x.5x1.7m bars, sharing boundaries without double-counting.
const p=planCivilConstruction([{...crossing,nodeRefs:['1','2'],coordinates:[[0,0],[0,4]],tags:{...crossing.tags,width:'2'}}],([z,x])=>({x,z})).paths[0];
const a={x:0,z:-2,y:1},b={x:4,z:-2,y:1},c={x:4,z:2,y:1},d={x:0,z:2,y:1};
const paint=projectCivilCrossing(p,[[a,b,c],[a,c,d]],()=>true);
const area=paint.reduce((n,t)=>n+Math.abs(civilArea(t)),0);
assert.ok(Math.abs(area-4.6)<1e-5,`Ladder disjoint area ${area}`);
console.log(`Native Coney crossing PASS: ${binding.roadIds.size} exact carriageways, ${audit.paintTriangles} paint triangles, 2.2m provisional path width; ladder control area=${area.toFixed(3)}m²; no collision mutation`);
