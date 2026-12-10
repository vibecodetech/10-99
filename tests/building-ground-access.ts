/**
 * File: tests/building-ground-access.ts — datum, grade and alternate access regression.
 * Depends on node:assert/strict, buildingGroundDatum.ts, buildingGradeSampling.ts,
 * buildingInteriorGrade.ts, buildingAlternateEntry.ts, buildingEntryPolicy.ts,
 * buildingInteriorShell.ts, chunkBuildingBuilder.ts, localWgs84Metric.ts, registry types.
 * Consumer validateGeometry.mjs. Synthetic WGS84 degrees, local metres, deterministic.
 * No survey or browser claim; tests fail explicitly. Knowledge world-reconstruction.md;
 * CHANGELOG v0.1.46-alpha. Candidate.
 */
import assert from 'node:assert/strict';
import {buildingGroundDatum} from '../src/planet/buildingGroundDatum.ts';
import {sampleBuildingGrade} from '../src/planet/buildingGradeSampling.ts';
import {resolveInteriorGrade} from '../src/planet/buildingInteriorGrade.ts';
import {resolveAlternateBuildingEntry} from '../src/planet/buildingAlternateEntry.ts';
import {resolveGroundInterior} from '../src/planet/buildingEntryPolicy.ts';
import {createInteriorShell} from '../src/planet/buildingInteriorShell.ts';
import {buildChunkBuildingsGeometry} from '../src/planet/chunkBuildingBuilder.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {NarcoBuilding,NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
const lat=17.5,lon=-88.2,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
const geo=(e:number,s:number):[number,number]=>[lat-s/my,lon+e/mx];
const ring=[{e:0,s:0},{e:0,s:14},{e:10,s:14},{e:10,s:0}];
const b:NarcoBuilding={id:'fixture',name:'Fixture',kind:'residential',height:4.5,roofShape:'flat',center:geo(1005,1007),footprint:ring.map(p=>geo(p.e+1000,p.s+1000))};
const datum=buildingGroundDatum(b,lat,lon,my,mx,{sampleElevation:()=>.1});
assert.ok(datum);assert.equal(datum.asl,.26);assert.ok(Math.abs(datum.localY+datum.curveDrop-.26)<1e-12);
assert.equal(buildingGroundDatum(b,lat,lon,my,mx,{sampleElevation:()=>-1}),null);
assert.throws(()=>buildingGroundDatum(b,lat,lon,my,mx,{sampleElevation:()=>NaN}));
// Long, dry footprint previously limited to eight barycentric subdivisions.
const large=[{e:0,s:0},{e:0,s:20},{e:80,s:20},{e:80,s:0}];
let peak=0;
const probes=sampleBuildingGrade(large,(e,z)=>{assert.ok(e>=-1e-8&&e<=80+1e-8&&z>=-1e-8&&z<=20+1e-8);peak=Math.max(peak,1.7-Math.hypot(e-17,z-5)*.1);});
assert.ok(probes.sampleCount>100);assert.equal(probes.limited,false);assert.ok(peak>1.45);
const huge=large.map(p=>({e:p.e*4,s:p.s*4}));
const shell=createInteriorShell(huge,0,2,5,lat,lon,my,mx,'Large fixture',1.06,2.15);assert.ok(shell);
assert.ok(resolveInteriorGrade(huge,shell,()=>1).note.includes('sampling budget limited'));
const input={id:'fixture',ring,preferred:0,floorY:1.12,ceilingY:4.2,lat,lon,my,mx,name:'Fixture',doorWidth:1.06,doorHeight:2.15,
 sampleElevation:(_la:number,lo:number)=>lo<lon?-.1:1,clear:()=>true,externalClearance:()=>2,approachFor:()=>null};
assert.equal(resolveGroundInterior({...input,edge:0}).shell,null);
const alternate=resolveAlternateBuildingEntry(input);assert.ok(alternate);assert.equal(alternate.shell.entryEdge,2);
assert.equal(resolveAlternateBuildingEntry({...input,clear:()=>false}),null);
assert.equal(resolveAlternateBuildingEntry({...input,externalClearance:()=>.1}),null);
assert.equal(resolveAlternateBuildingEntry({...input,sampleElevation:()=>-.1}),null);
// Actual chunk builder: flat dry ordinary envelope still creates real shell
// and preserves height/footprint dimensions independently of anchor curvature.
const bounds={minLat:lat-.02,maxLat:lat+.02,minLon:lon-.02,maxLon:lon+.02};
const chunk:NarcoChunkData={id:'fixture',row:0,col:0,bounds,roads:[],buildings:[b],waterways:[],naturalAreas:[],pois:[]};
const built=buildChunkBuildingsGeometry(chunk,lat,lon,my,mx,{sampleElevation:()=>1.5});
const record=built.inspectRecords[0];assert.ok(record);assert.ok(Math.abs(record.heightM-4.5)<1e-8);assert.ok(Math.abs(record.baseElevM-1.5)<1e-8);
assert.ok(Math.abs((record.footprintAreaM2??0)-140)<.01);
console.log('Shared building datum, bounded dense grade probes, alternate dry access and envelope dimensions PASS');
