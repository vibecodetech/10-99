/**
 * File: tests/street-frontage-median.ts — frontage and median crossing regression.
 * Engineering, local metre/WGS84 fixtures and actual archived library source.
 * Depends on node fs/assert, three, buildingStreetFrontage.ts, medianVehicleOpenings.ts,
 * chunkCorridorTopology.ts, chunkMedianGeometry.ts, roadSurfaceTriangles.ts,
 * chunkGeometryUtils.ts, worldCollisionSystem.ts, localWgs84Metric.ts and registry types.
 * Consumer validateGeometry.mjs. Deterministic; fails on incorrect frontage,
 * obstructed finite connector or missing archived junction evidence. No survey/browser.
 * Knowledge recording-audit-register.md; CHANGELOG v0.1.47-alpha. Candidate.
 */
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {buildStreetFrontageRanker} from '../src/planet/buildingStreetFrontage.ts';
import {cutMedianVehicleOpenings} from '../src/planet/medianVehicleOpenings.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {MedianStripSpec} from '../src/planet/chunkCorridorTypes.ts';
import type {NarcoRoad,NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
const lat=17.50676,lon=-88.196479,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
const at=(e:number,z:number):[number,number]=>[lat-z/my,lon+e/mx];
const road=(id:string,coords:[number,number][],width=6):NarcoRoad=>({id,name:id,ref:'',highway:'residential',surface:'asphalt',width,bridge:false,widthEvidence:{source:'osm_width',value:String(width)},coords});
const ring=[{e:0,s:0},{e:0,s:30},{e:8,s:30},{e:8,s:0}];
// Both road vertices are hundreds of metres away; nearest finite segment
// faces the short south wall. Long side walls are not street frontage.
const street=road('street',[at(-300,42),at(300,42)]);
assert.equal(buildStreetFrontageRanker([street],lat,lon,my,mx)(ring,2.6)[0],1);
assert.deepEqual(buildStreetFrontageRanker([],lat,lon,my,mx)(ring,2.6),[]);
const bounds={minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01};
const base:NarcoChunkData={id:'fixture',row:0,col:0,bounds,roads:[],waterways:[],buildings:[],naturalAreas:[],pois:[]};
const m:MedianStripSpec={roadId:'owner',ax:0,az:0,bx:0,bz:30,lat1:lat,lon1:lon,lat2:at(0,30)[0],lon2:lon,widthM:2,yStart:1,yEnd:2,aslStart:1,aslEnd:2,roadName:'Median'};
const connector=road('cross',[at(-8,15),at(8,15)],4);
const distant=road('distant',[at(20,15),at(40,15)],4);
const parallel=road('parallel',[at(5,0),at(5,30)],4);
const resolve=(roads:NarcoRoad[])=>resolveChunkCorridorTopology({...base,roads},lat,lon,my,mx,{sampleElevation:()=>1.5}).roads;
const open=cutMedianVehicleOpenings([m],resolve([connector,distant,parallel]));
assert.equal(open.length,2);assert.ok(open[0].bz<13&&open[1].az>17);
assert.equal(open[0].az,0);assert.equal(open[1].bz,30);assert.ok(Math.abs(open[1].yStart-(1+open[1].az/30))<1e-9);
assert.deepEqual(cutMedianVehicleOpenings([m],resolve([distant,parallel])),[m]);
// Archived library and both connections are already present. This is an
// independent source identity gate, not a claim of surveyed or live traversal.
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const c=pack.bz_r90_c57;
assert.ok(c.buildings.some(b=>b.id==='b_295700590'&&b.name==='Leo Bradley Library'));
const byId=(id:string)=>{const r=c.roads.find(r=>r.id===id);assert.ok(r,id);return r;};
const west=byId('w_376125506'),east=byId('w_25977641'),mercy=byId('w_25981926'),stJoseph=byId('w_1157344984');
const same=(a:readonly number[],b:readonly number[])=>a[0]===b[0]&&a[1]===b[1];
assert.ok(west.coords.some(p=>same(p,mercy.coords.at(-1)!)));
assert.ok(west.coords.some(p=>same(p,stJoseph.coords.at(-1)!)));
assert.ok(byId('w_113653030').coords.some(p=>east.coords.some(q=>same(p,q))));
assert.ok(same(byId('w_113653030').coords.at(-1)!,stJoseph.coords[0]));
console.log('Finite street-facing facade, transverse median opening and archived Leo Bradley junction source PASS; live traversal OPEN');
