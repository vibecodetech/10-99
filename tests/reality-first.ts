/**
 * File: tests/reality-first.ts — global reconstruction policy regressions.
 * Responsibilities: finite pedestrian cuts, mesh/support parity and generic entry eligibility.
 * Depends on roadCrossingIntervals.ts, roadFootwaySpans.ts, roadSidewalkSpans.ts, roadSurfaceTriangles.ts,
 * buildingEntryPolicy.ts, buildingEnvelope.ts, chunkGeometryUtils.ts, node:assert/strict.
 * Consumer scripts/validateGeometry.mjs. Metres, WGS84 degrees, normalized intervals.
 * Deterministic, no IO; assertion failure blocks CI. No survey/browser acceptance.
 * Knowledge world-reconstruction.md; CHANGELOG.md. Status validation pending.
 */
import assert from 'node:assert/strict';
import {footwayVehicleCut,pedestrianOpenSpans} from '../src/planet/roadCrossingIntervals.ts';
import {sidewalkOpenSpans} from '../src/planet/roadSidewalkSpans.ts';
import {resolveGroundInterior} from '../src/planet/buildingEntryPolicy.ts';
import {resolveInteriorGrade} from '../src/planet/buildingInteriorGrade.ts';
import {fitBuildingEnvelope} from '../src/planet/buildingEnvelope.ts';
import {emitOpenFootway} from '../src/planet/roadFootwaySpans.ts';
import {createPosNormUvBuf} from '../src/planet/chunkGeometryUtils.ts';
import {createRoadSurfaceProjector} from '../src/planet/roadSurfaceTriangles.ts';
import type {SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
// Positive transverse crossing; negative finite distant road.
const seg=(ax:number,az:number,bx:number,bz:number,halfW:number)=>({ax,az,bx,bz,len:Math.hypot(bx-ax,bz-az),halfW});
const path=seg(0,-10,0,10,.7),road=seg(-10,0,10,0,3);
const cut=footwayVehicleCut(path,road);assert.ok(cut);
assert.ok(cut[0]<.35&&cut[1]>.65);
assert.equal(footwayVehicleCut(path,seg(5,0,10,0,3)),null);
assert.deepEqual(pedestrianOpenSpans([[.2,.4],[.3,.6]]),[[0,.2],[.6,1]]);
// A 0.004 normalized cut was formerly discarded. Preserve both the cut and
// the actual junction trims, including overlapping/edge-touching cuts.
assert.deepEqual(sidewalkOpenSpans(.1,.9,[[.4,.404]]),[[.1,.4],[.404,.9]]);
assert.deepEqual(sidewalkOpenSpans(.1,.9,[[0,.12],[.3,.5],[.49,.6],[.88,1]]),[[.12,.3],[.6,.88]]);
assert.deepEqual(sidewalkOpenSpans(.7,.2,[]),[]);
// Real mesh emission with no concrete geometry inside vehicle cut.
const buf=createPosNormUvBuf(),strips:SurfaceStripCollider[]=[];
const p=(x:number,z:number)=>({x,y:1,z});
emitOpenFootway({buf,strips,support:createRoadSurfaceProjector(0,0,111132,111320),
 quad:[p(-.7,-10),p(.7,-10),p(.7,10),p(-.7,10)],cuts:[cut],v0:0,v1:1,drop:.3,
 strip:{lat1:0,lon1:0,lat2:0,lon2:0,halfWidthM:.7,startElevM:1,endElevM:1,kind:'sidewalk',roadName:'fixture',roadWidthM:1.4}});
assert.equal(strips.length,2);assert.ok(buf.pos.length);
for(let i=2;i<buf.pos.length;i+=3)assert.ok(Math.abs(buf.pos[i])>=3.19,'concrete in vehicle cut');
assert.ok(strips.every(s=>s.triangles?.length===2));
// Identical rules at distinct coordinates, unrelated names, explicit unsafe negatives.
const ring=[{e:0,s:0},{e:0,s:10},{e:8,s:10},{e:8,s:0}];
const input={ring,edge:0,floorY:1.12,ceilingY:4.1,lat:45,lon:12,my:111132,mx:80000,name:'Unnamed fixture',doorWidth:1.06,doorHeight:2.15,sampleElevation:()=>1};
assert.ok(resolveGroundInterior(input).shell);
assert.ok(resolveGroundInterior({...input,lat:-33,lon:151,name:'Other region'}).shell);
assert.equal(resolveGroundInterior({...input,floorY:2}).shell,null);
assert.equal(resolveGroundInterior({...input,ceilingY:2.5}).shell,null);
assert.equal(resolveGroundInterior({...input,sampleElevation:()=>NaN}).shell,null);
// Modest dry interior grade may be reconciled without shifting the external envelope.
const initial=resolveGroundInterior(input).shell!;
const bump=(la:number,lo:number)=>lo>12+.00004?1.15:1;
const adjusted=resolveInteriorGrade(ring,initial,bump);
assert.ok(adjusted.shell.floorY>initial.floorY&&adjusted.shell.floorY<1.20);
assert.equal(adjusted.shell.ceilingY,initial.ceilingY);
assert.equal(resolveInteriorGrade(ring,initial,()=>2).shell,initial,'unsafe raise must not be accepted');
assert.equal(resolveInteriorGrade(ring,initial,()=>-1).shell,initial,'wet terrain must not be filled');
assert.equal(resolveInteriorGrade(ring,initial,()=>NaN).shell,initial,'invalid terrain must not be concealed');
// A raised dry interior must have sufficient remaining headroom and a
// physical approach validator; declining the approach preserves the old shell.
const tall={...initial,ceilingY:5};
const higher=(la:number,lo:number)=>lo>12+.00004?1.55:1;
assert.equal(resolveInteriorGrade(ring,tall,higher).shell,tall);
assert.equal(resolveInteriorGrade(ring,tall,higher,()=>false).shell,tall);
let checked=0;
const elevated=resolveInteriorGrade(ring,tall,higher,s=>{checked++;return s.floorY>1.55&&s.floorY<1.58;});
assert.equal(checked,1);assert.ok(elevated.shell.floorY>1.55);assert.equal(elevated.shell.ceilingY,tall.ceilingY);
assert.equal(resolveInteriorGrade(ring,{...tall,ceilingY:3.8},higher,()=>true).note.startsWith('floor grade conflict'),true);
assert.equal(resolveInteriorGrade(ring,tall,()=>3,()=>true).shell,tall);
assert.equal(resolveInteriorGrade(ring,tall,()=>-.1,()=>true).shell,tall);
const e=fitBuildingEnvelope(10,10,1,3,8);
assert.ok(Math.abs(e.plinthM+e.roofM+e.wallM-10)<1e-9&&e.wallM>=8-1e-9);
console.log('Global reality-first policy fixture PASS');
