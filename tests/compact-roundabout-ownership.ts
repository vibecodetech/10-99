/**
 * File: tests/compact-roundabout-ownership.ts — actual Queen Street core.
 * Node assert/fs and Three.js; depends on chunkCorridorTopology.ts,
 * chunkRoadBuilder.ts, chunkRoundaboutBuilder.ts, roundaboutCurvePlan.ts,
 * roundaboutApproachTop.ts, medianRoadFootprint.ts, medianVehicleOpenings.ts,
 * medianEndCaps.ts, legacy/legacyMedianGeometry.ts, roadSurfaceTriangles.ts,
 * pedestrianDeckSupport.ts, northFrontLanding.ts, localWgs84Metric.ts.
 * Consumer scripts/validateGeometry.mjs; local metres/WGS84, flat controlled
 * grade for actual archived ways, no survey or browser performance claim.
 * Verify a single compact paved core, no invented island/paint, independent
 * mesh and physical support, exterior approach continuity, partial-grade
 * clipping and grade-separated median/road controls. Source stays immutable.
 * v0.1.98 ordinary untapered source-provenanced core residual controls.
 * Validation repair: use distinct road-strip and median-fixture bindings;
 * the first direct GitHub build failed to transform this suite (duplicate
 * ordinary declaration). No geometry expectations or assertions changed.
 * Knowledge recording-audit-register.md; CHANGELOG v0.1.96 candidate.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {detectRoundabout} from '../src/planet/chunkRoundaboutBuilder.ts';
import {ownsRoundaboutCore,planRoundaboutCurve} from '../src/planet/roundaboutCurvePlan.ts';
import {clipApproachTop,emitClippedApproachTop} from '../src/planet/roundaboutApproachTop.ts';
import {roadTopFootprints} from '../src/planet/medianRoadFootprint.ts';
import {cutMedianVehicleOpenings} from '../src/planet/medianVehicleOpenings.ts';
import {markExposedMedianEnds} from '../src/planet/medianEndCaps.ts';
import {emitMedianGeometry} from './legacy/legacyMedianGeometry.ts';
import {northFrontLandingSections} from '../src/planet/northFrontLanding.ts';
import {createPosNormUvBuf,toBufferGeometry} from '../src/planet/chunkGeometryUtils.ts';
import {createRoadSurfaceProjector,type RoadSurfaceQuad} from '../src/planet/roadSurfaceTriangles.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
import type {MedianStripSpec,RoundaboutEnvelope} from '../src/planet/chunkCorridorTypes.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';

const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r8_c5.json','utf8')) as Record<string,NarcoChunkData>;
const archive=pack.bz_r89_c58,ids=['w_1428879341','w_25977324','w_371978277','w_1092725322','w_1228299274'];
const roads=ids.map(id=>archive.roads.find(r=>r.id===id)!);
assert.ok(roads.every(Boolean));assert.equal(roads[0].coords.length,22);
const snapshot=JSON.stringify(roads);
const chunk={...archive,roads,buildings:[],waterways:[],naturalAreas:[],pois:[]};
const lat=17.4957,lon=-88.1868,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat),pipe={sampleElevation:()=>2};
const top=resolveChunkCorridorTopology(chunk,lat,lon,my,mx,pipe),rb=top.roundabouts.find(r=>r.roadId===ids[0]);
assert.ok(rb&&rb.curve?.compactPaved&&ownsRoundaboutCore(rb.curve));assert.equal(rb.innerRadiusM,0);
assert.ok(rb.info.avgR>2.8&&rb.info.avgR<3.4);assert.equal(rb.curve.measured,false);
assert.equal(JSON.stringify(roads),snapshot,'immutable archive coordinates');
const built=buildChunkRoadsGeometry(chunk,lat,lon,my,mx,pipe,top);
assert.ok(built.concreteRoad);assert.equal(built.roundabouts.length,0,'no invented compact island/props');
assert.ok(!built.disks.some(d=>d.name.includes('Queen Street Roundabout Island')));
const material=new T.MeshBasicMaterial({side:T.DoubleSide}),roadMeshes=[built.concreteRoad,built.asphalt,built.unpaved].filter((g):g is T.BufferGeometry=>g!==null).map(g=>new T.Mesh(g,material));
const paints=[built.laneWhite,built.laneYellow].filter((g):g is T.BufferGeometry=>g!==null).map(g=>new T.Mesh(g,material));
const core=built.strips.filter(s=>s.kind==='roundabout'),ordinaryRoadStrips=built.strips.filter(s=>s.kind==='road');
assert.equal(core.length,rb.curve.segments);assert.ok(core.every(s=>s.triangles?.length===1));
const coreTriangles=core.flatMap(s=>s.triangles??[]),ordinaryTriangles=ordinaryRoadStrips.flatMap(s=>s.triangles??[]);
const ray=(meshes:T.Mesh[],x:number,z:number)=>new T.Raycaster(new T.Vector3(x,20,z),new T.Vector3(0,-1,0)).intersectObjects(meshes).filter(h=>h.face&&h.face.normal.y>.5);
const support=(tris:typeof coreTriangles,x:number,z:number)=>deckTriangleElevation(tris,lat-z/my,lon+x/mx);
let probes=0,approaches=0;
// Sample off sector edges. Independent geometry and support both must cover
// the disk exactly once, without overlapping ordinary approach pavement.
for(const fraction of [.35,.7,.9])for(let i=0;i<16;i++){
 const a=(i+.371)*2*Math.PI/16,x=rb.info.cx+fraction*rb.outerRadiusM*Math.cos(a),z=rb.info.cz+fraction*rb.outerRadiusM*Math.sin(a);
 const hits=ray(roadMeshes,x,z),y=support(coreTriangles,x,z);
 assert.equal(hits.length,1,'duplicate compact pavement '+x+','+z);
 assert.ok(y!==null);assert.ok(Math.abs(hits[0].point.y+(x*x+z*z)/(2*WGS84_MEAN_RADIUS)-y)<.002);
 assert.equal(support(ordinaryTriangles,x,z),null,'ordinary support inside compact core');
 assert.equal(ray(paints,x,z).length,0,'generic lane paint inside compact core');
 probes++;
}
// At least one independently sampled actual residual approach triangle per
// mapped road must remain visibly and physically connected outside the core.
const ctx={junctions:top.junctions,landings:northFrontLandingSections(chunk.roads,my,mx),roundabouts:top.roundabouts,metric:{metersPerLat:my,metersPerLon:mx}};
for(const id of ids.slice(1)){
 const r=top.roads.find(q=>q.road.id===id);assert.ok(r);
 const triangles=roadTopFootprints(r,ctx);
 const nearby=triangles.map(q=>({x:q.tri.reduce((a,p)=>a+p.x/3,0),z:q.tri.reduce((a,p)=>a+p.z/3,0)})).filter(p=>{const d=Math.hypot(p.x-rb.info.cx,p.z-rb.info.cz);return d>rb.outerRadiusM+.05&&d<rb.outerRadiusM+15;});
 assert.ok(nearby.length,'missing mapped exterior approach '+id);
 const q=nearby[0],hit=ray(roadMeshes,q.x,q.z)[0],y=support(ordinaryTriangles,q.x,q.z);
 assert.ok(hit&&y!==null);assert.ok(Math.abs(hit.point.y+(q.x*q.x+q.z*q.z)/(2*WGS84_MEAN_RADIUS)-y)<.003);approaches++;
}
// Explicit source identity and closed geometry are required for compact
// admission; an unnamed or open ordinary loop must not become a paved disk.
const pts=roads[0].coords.map(([la,lo])=>({e:(lo-lon)*mx,s:(lat-la)*my,y:2,lat:la,lon:lo}));
assert.equal(detectRoundabout({...roads[0],name:'',junction:undefined},pts,rb.halfW),null);
assert.equal(detectRoundabout(roads[0],pts.slice(0,-2),rb.halfW),null);
// Non-measured, explicitly mapped regular circles own their actual finite
// reconstructed core; uncorroborated legacy approximations still do not.
const circular=Array.from({length:33},(_,i)=>({e:10*Math.cos(i*Math.PI/16),s:10*Math.sin(i*Math.PI/16),y:2,lat,lon}));
const plan=planRoundaboutCurve({...roads[0],id:'fixture-circle'},circular,{cx:0,cz:0,lat,lon,avgR:10,elev:2},2);
assert.ok(plan.sourceClosed&&ownsRoundaboutCore(plan));assert.ok(!plan.compactPaved);
assert.equal(ownsRoundaboutCore({...plan,sourceClosed:false,measured:false}),false);
// A distant endpoint can slope away: clip only actual overlap at matching
// grade, keeping both the true raised/lowered portions and exterior tails.
const ring:RoundaboutEnvelope={...rb,info:{...rb.info,cx:0,cz:0,lat,lon},ringLocalY:2,ringAslM:2};
const p=(x:number,z:number,y=2+x*.04)=>({x,y,z});
const q:RoadSurfaceQuad=[p(-20,-2),p(-20,2),p(20,2),p(20,-2)];
const residual=clipApproachTop(q,[ring]);assert.ok(residual?.length);
const buf=createPosNormUvBuf();emitClippedApproachTop(buf,residual,q,0,5,.3);
const geometry=toBufferGeometry(buf)!;const project=createRoadSurfaceProjector(lat,lon,my,mx);
const rt=residual.map(([a,b,c])=>project(a,b,c,c)[0]),mesh=new T.Mesh(geometry,material);
for(const [x,expected] of [[0,false],[-4,true],[4,true],[-15,true],[15,true]] as const){
 assert.equal(ray([mesh],x,0).length>0,expected);assert.equal(support(rt,x,0)!==null,expected);
}
assert.equal(clipApproachTop(q,[{...ring,ringLocalY:8}]),null,'separate grade preserved');
// Complex divider clipping shares the same owned-core exclusion, but may
// never fill a genuine crossing or remove an independently separated level.
const station=(t:number)=>({opponentId:'paired',station:t,e:t*40-20,s:-5,side:1 as const,nx:0,nz:1});
const m:MedianStripSpec={roadId:'fixture',roadName:'Fixture median',ax:-20,az:0,bx:20,bz:0,lat1:lat,lon1:lon-20/mx,lat2:lat,lon2:lon+20/mx,widthM:4,taper:{startWidthM:4,endWidthM:4,nx:0,nz:1},wideningDivider:true,yStart:2.12,yEnd:2.12,aslStart:2.12,aslEnd:2.12,startStation:station(0),endStation:station(1)};
const clipped=cutMedianVehicleOpenings([m],[],{junctions:new Map(),landings:new Map(),metric:{metersPerLat:my,metersPerLon:mx}},[ring]);
assert.equal(clipped.length,1);assert.ok(clipped[0].polygonClips?.length);
const curb=createPosNormUvBuf(),turf=createPosNormUvBuf(),strips:SurfaceStripCollider[]=[];
for(const med of markExposedMedianEnds(clipped))emitMedianGeometry(med,curb,turf,strips,project);
const medMeshes=[curb,turf].filter(b=>b.pos.length).map(b=>new T.Mesh(toBufferGeometry(b)!,material)),medTriangles=strips.flatMap(s=>s.triangles??[]);
for(const [x,expected] of [[0,false],[-15,true],[15,true]] as const){
 assert.equal(ray(medMeshes,x,0).length>0,expected);assert.equal(support(medTriangles,x,0)!==null,expected);
}
// An ordinary untapered source-provenanced divider at the side of an
// owned core must retain the safe shoulder, not a longitudinal full cut.
const ordinary:MedianStripSpec={...m,taper:undefined,wideningDivider:undefined,widthM:4,az:ring.outerRadiusM+.5,bz:ring.outerRadiusM+.5,
 lat1:lat-(ring.outerRadiusM+.5)/my,lat2:lat-(ring.outerRadiusM+.5)/my};
const ordinaryCtx={junctions:new Map(),landings:new Map(),metric:{metersPerLat:my,metersPerLon:mx}};
const oldOrdinary=cutMedianVehicleOpenings([ordinary],[],undefined,[ring]);
const exactOrdinary=cutMedianVehicleOpenings([ordinary],[],ordinaryCtx,[ring]);
assert.equal(oldOrdinary.length,2);assert.equal(exactOrdinary.length,1);assert.ok(exactOrdinary[0].polygonClips?.length);
const oc=createPosNormUvBuf(),ot=createPosNormUvBuf(),os:SurfaceStripCollider[]=[];
for(const med of markExposedMedianEnds(exactOrdinary))emitMedianGeometry(med,oc,ot,os,project);
const om=[oc,ot].filter(b=>b.pos.length).map(b=>new T.Mesh(toBufferGeometry(b)!,material));
const triangles=os.flatMap(s=>s.triangles??[]);
for(const [z,expected] of [[ring.outerRadiusM-1,false],[ring.outerRadiusM+.5,true],[ring.outerRadiusM+2,true],[ring.outerRadiusM+3,false]] as const){
 assert.equal(ray(om,0,z).length>0,expected);assert.equal(support(triangles,0,z)!==null,expected);
}
for(const mesh of om)mesh.geometry.dispose();
assert.equal(cutMedianVehicleOpenings([{...ordinary,yStart:5.12,yEnd:5.12}],[],ordinaryCtx,[ring])[0].polygonClips,undefined);
assert.ok(cutMedianVehicleOpenings([{...ordinary,startStation:undefined,endStation:undefined}],[],ordinaryCtx,[ring]).every(v=>!v.polygonClips));
const high=cutMedianVehicleOpenings([{...m,yStart:5.12,yEnd:5.12}],[],{junctions:new Map(),landings:new Map(),metric:{metersPerLat:my,metersPerLon:mx}},[ring]);
assert.equal(high.length,1);assert.equal(high[0].polygonClips,undefined);
for(const v of Object.values(built))if(v instanceof T.BufferGeometry)v.dispose();
geometry.dispose();for(const v of medMeshes)v.geometry.dispose();material.dispose();
console.log('Compact roundabout actual Queen Street '+JSON.stringify({id:ids[0],centerlineRadiusM:rb.info.avgR,outerRadiusM:rb.outerRadiusM,coreProbes:probes,approaches,gradeControls:5,medianControls:3}));
