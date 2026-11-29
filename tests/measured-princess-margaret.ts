/**
 * File: tests/measured-princess-margaret.ts — archived measured corridor proof.
 * Engineering layer; reads L2 pack, flat elevation fixture, no survey/browser.
 * Depends on node assert/fs, three, measured evidence/pavement modules,
 * chunkCorridorTopology.ts, chunkRoadBuilder.ts, worldCollisionSystem.ts types.
 * Consumer validateGeometry.mjs. WGS84 degrees/metres, deterministic.
 * Verify full measured section width, traced apron area/perimeter, median
 * absence, exact support emission and negative scope. CHANGELOG v0.1.52.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PM_MEASURED,PM_PAIR} from '../src/world/princessMargaretMeasuredEvidence.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {pointInMeasuredPavement} from '../src/planet/measuredCorridorPavements.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const c=pack.bz_r90_c57,lat=17.506,lon=-88.1963,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
const pipe={sampleElevation:()=>2};
const corridor=resolveChunkCorridorTopology(c,lat,lon,my,mx,pipe),patches=corridor.measuredPavements!;
assert.ok(patches.length);
const station=-(PM_MEASURED.sectionLat-lat)*my;
const section=patches.filter(p=>p.id.startsWith('pm-dry')).flatMap(p=>p.ring).filter(p=>Math.abs(p.z-station)<.0001);
assert.ok(section.length>=2);
assert.ok(Math.abs(Math.max(...section.map(p=>p.x))-Math.min(...section.map(p=>p.x))-22.8)<1e-6);
const apron=patches.find(p=>p.id==='ssb-apron');assert.ok(apron);
const area=Math.abs(apron.ring.reduce((s,p,i)=>s+p.x*apron.ring[(i+1)%apron.ring.length].z-apron.ring[(i+1)%apron.ring.length].x*p.z,0))/2;
assert.ok(Math.abs(area-751.66)<.01);
const perimeter=apron.ring.reduce((s,p,i)=>s+Math.hypot(p.x-apron.ring[(i+1)%apron.ring.length].x,p.z-apron.ring[(i+1)%apron.ring.length].z),0);
assert.ok(Math.abs(perimeter-164.71)<.5);
assert.ok(!pointInMeasuredPavement(apron,10000,10000));
assert.ok(corridor.medians.every(m=>!PM_PAIR.has(m.roadId)||!PM_MEASURED.dryIntervals.some(([a,b])=>(m.lat1+m.lat2)/2>a&&(m.lat1+m.lat2)/2<b)));
const connector=corridor.roads.find(r=>r.road.id==='w_1157344984');assert.ok(connector);assert.equal(connector.width,9.08);
const built=buildChunkRoadsGeometry(c,lat,lon,my,mx,pipe,corridor);
const strips=built.strips.filter(s=>s.roadName==='Social Security Board measured paved access');
assert.equal(strips.length,1);assert.ok(strips[0].triangles?.length);
assert.ok(built.concreteRoad);assert.ok(built.strips.some(s=>s.roadName==='Princess Margaret measured paved corridor'&&s.triangles?.length===2));
const unrelated=resolveChunkCorridorTopology({...c,roads:c.roads.filter(r=>!PM_PAIR.has(r.id))},lat,lon,my,mx,pipe);
assert.deepEqual(unrelated.measuredPavements,[]);
console.log('Measured corridor station 22.80m; SSB trace area '+area+' perimeter '+perimeter+'; physical surface and false median exclusion PASS; owner acceptance OPEN');
