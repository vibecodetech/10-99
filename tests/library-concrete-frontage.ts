/**
 * File: tests/library-concrete-frontage.ts — concrete carriageway and exact library evidence.
 * Engineering layer; reads archived pack, synthetic metre fixture; no mutation or browser.
 * Depends on node fs/assert, roadSurfaceAppearance.ts, chunkRoadBuilder.ts,
 * leoBradleyFrontageEvidence.ts, localWgs84Metric.ts, worldRegistryTypes.ts.
 * Consumer validateGeometry.mjs. Deterministic; WGS84 degrees and metres.
 * Invariants: concrete visual batch and identical physical support to asphalt,
 * homogeneous concrete junction, exact library source east-facing guard.
 * Knowledge recording-audit-register.md; CHANGELOG v0.1.49. Candidate.
 */
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {roadSurfaceFinish} from '../src/planet/roadSurfaceAppearance.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {leoBradleyPublicFrontage} from '../src/world/leoBradleyFrontageEvidence.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {NarcoChunkData,NarcoRoad} from '../src/world/worldRegistryTypes.ts';
const lat=17.506,lon=-88.1963,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const c=pack.bz_r90_c57;
for(const id of ['w_25977641','w_376125506','w_113653030','w_1157344984']){
 const r=c.roads.find(r=>r.id===id);assert.ok(r);assert.equal(roadSurfaceFinish(r),'concrete');
}
const library=c.buildings.find(b=>b.id==='b_295700590');assert.ok(library);
// Normalize archived clockwise ring, matching construction. East facade is
// the long edge with the greatest east-facing outward normal.
const ring=library.footprint.slice(0,-1).map(([a,b])=>({e:(b-lon)*mx,s:-(a-lat)*my}));
const area=ring.reduce((sum,p,i)=>sum+p.e*ring[(i+1)%ring.length].s-ring[(i+1)%ring.length].e*p.s,0);
if(area>0)ring.reverse();
const i=leoBradleyPublicFrontage(library,ring);assert.notEqual(i,null);
const a=ring[i!],b=ring[(i!+1)%ring.length];
assert.ok(a.e>-40&&b.e>-40);assert.ok(-(b.s-a.s)/Math.hypot(b.e-a.e,b.s-a.s)>.9);
assert.equal(leoBradleyPublicFrontage({...library,id:'changed'},ring),null);
assert.equal(leoBradleyPublicFrontage({...library,footprint:library.footprint.slice(1)},ring),null);
const road:NarcoRoad={id:'fixture',name:'Fixture',highway:'secondary',ref:'',bridge:false,width:7,surface:'concrete',coords:[[lat,lon],[lat+.0002,lon]]};
const base={...c,id:'fixture',roads:[road],buildings:[],waterways:[],naturalAreas:[],pois:[]};
const build=(roads:NarcoRoad[])=>buildChunkRoadsGeometry({...base,roads},lat,lon,my,mx,{sampleElevation:()=>2});
const concrete=build([road]),asphalt=build([{...road,surface:'asphalt'}]);
assert.ok(concrete.concreteRoad&&asphalt.asphalt);assert.equal(concrete.asphalt,null);
assert.deepEqual(Array.from(concrete.concreteRoad.getAttribute('position').array),Array.from(asphalt.asphalt.getAttribute('position').array));
assert.deepEqual(concrete.strips,asphalt.strips);
const cross={...road,id:'cross',coords:[[lat,lon],[lat,lon+.0002]] as [number,number][]};
const j=build([road,cross]);assert.ok(j.concreteRoad&&j.disks.length);assert.equal(j.asphalt,null);
for(const g of [concrete.concreteRoad,asphalt.asphalt,j.concreteRoad])g.dispose();
console.log('Archived concrete finish, library public east frontage, identical road support PASS; visual fidelity OPEN');
