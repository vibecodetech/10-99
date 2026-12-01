/**
 * File: tests/roundabout-curves.ts — measured and generic core geometry.
 * Engineering fixture; node fs/assert, three, roundaboutCurvePlan.ts,
 * roundaboutMeasuredEvidence.ts, chunkCorridorTopology.ts, chunkRoadBuilder.ts,
 * localWgs84Metric.ts, pedestrianDeckSupport.ts. Consumer validateGeometry.mjs.
 * Metres/WGS84, archived identity and flat grade, no browser or survey.
 * Verify dimensions, adaptive error, mesh ray/support parity, negative controls.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.55.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {circularSegments,planRoundaboutCurve,ownsRoundaboutCore} from '../src/planet/roundaboutCurvePlan.ts';
import {measuredRoundabout} from '../src/world/roundaboutMeasuredEvidence.ts';
import {resolveChunkCorridorTopology} from '../src/planet/chunkCorridorTopology.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import {WGS84_MEAN_RADIUS} from '../src/constants.ts';
import type {NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const c=pack.bz_r90_c57,lat=17.506,lon=-88.1963,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat),pipe={sampleElevation:()=>2};
for(const [id,diameter,band] of [['w_25976873',50.19,9.74],['w_376125508',16.72,6.23]] as const){
 const source=c.roads.find(r=>r.id===id);assert.ok(source);assert.ok(measuredRoundabout(source));
 const chunk={...c,roads:[source],buildings:[],waterways:[],naturalAreas:[],pois:[]};
 const topology=resolveChunkCorridorTopology(chunk,lat,lon,my,mx,pipe),rb=topology.roundabouts[0];assert.ok(rb?.curve?.circular&&rb.curve.measured);
 assert.equal(rb.innerRadiusM*2,diameter);assert.ok(Math.abs(rb.outerRadiusM-rb.innerRadiusM-band)<1e-8);
 const built=buildChunkRoadsGeometry(chunk,lat,lon,my,mx,pipe,topology);
 const strips=built.strips.filter(s=>s.kind==='roundabout');assert.equal(strips.length,rb.curve.segments);
 const geo=built.asphalt??built.concreteRoad??built.unpaved;assert.ok(geo);
 const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide}));
 const triangles=strips.flatMap(s=>s.triangles??[]);
 // Probe every emitted arc sector rather than testing only metadata.
 for(let i=0;i<rb.curve.segments;i++){
  const a=(i+.5)*Math.PI*2/rb.curve.segments;
  const r=(rb.innerRadiusM+rb.outerRadiusM)/2,x=rb.info.cx+r*Math.cos(a),z=rb.info.cz+r*Math.sin(a);
  const hit=new T.Raycaster(new T.Vector3(x,20,z),new T.Vector3(0,-1,0)).intersectObject(mesh)[0];assert.ok(hit);
  const y=deckTriangleElevation(triangles,lat-z/my,lon+x/mx);assert.ok(y!==null);
  assert.ok(Math.abs(y-hit.point.y-(x*x+z*z)/(2*WGS84_MEAN_RADIUS))<.002);
 }
 const outside=rb.outerRadiusM+.1;
 assert.equal(deckTriangleElevation(triangles,lat-rb.info.cz/my,lon+(rb.info.cx+outside)/mx),null);
 assert.ok(built.disks.some(d=>d.kind==='sidewalk'&&d.triangles?.length));
 assert.ok(!built.disks.some(d=>d.kind==='roundabout'&&!d.triangles));
 assert.equal(measuredRoundabout({...source,id:'other'}),null);
 mesh.material.dispose();for(const g of Object.values(built))if(g instanceof T.BufferGeometry)g.dispose();
}
for(const r of [5,15,35,58])assert.ok(r*(1-Math.cos(Math.PI/circularSegments(r)))<=.025);
const fixture=c.roads.find(r=>r.id==='w_376125508')!;
const pts=Array.from({length:33},(_,i)=>({e:10*Math.cos(i*Math.PI/16),s:10*Math.sin(i*Math.PI/16),y:2,lat,lon}));
const info={cx:0,cz:0,lat,lon,avgR:10,elev:2};
assert.ok(planRoundaboutCurve({...fixture,id:'generic'},pts,info,2).circular);
assert.equal(planRoundaboutCurve({...fixture,id:'generic'},pts.map(p=>({...p,e:p.e*2})),info,2).circular,false);
// A nameless geometrically admitted closed loop already emits a core;
// its ownership must not depend on a name or missing source tag.
const unnamed=planRoundaboutCurve({...fixture,id:'unnamed-fixture',name:'',junction:undefined},pts,info,2);
assert.ok(unnamed.circular&&ownsRoundaboutCore(unnamed),'actual admitted unnamed core must own pavement');
console.log('Measured roundabout radii, adaptive mesh, actual support and generic/irregular guards PASS');
