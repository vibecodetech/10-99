/**
 * File: tests/civil-roundabout-holes.ts — explicit native circulating footprint.
 * Engineering fixture; Node assert, civilPolygonHoles.ts, civilFootprintGeometry.ts,
 * civilPhysicalMesh.ts and civilPhysicalBuffer.ts. Consumer pending geometry runner.
 * Local metres. Synthetic irregular ring with actual island opening, independent
 * area and coverage controls. No surveyed roundabout, relation ingestion, IO,
 * full engine or GPU validation. Status: staged, uncommitted.
 */
import assert from 'node:assert/strict';
import {civilArea,intersectCivilConvex,type CivilXZ} from '../src/planet/civilFootprintGeometry.ts';
import {triangulateCivilPolygonWithHoles} from '../src/planet/civilPolygonHoles.ts';
import {buildCivilPhysicalMesh} from '../src/planet/civilPhysicalMesh.ts';
import {packCivilPhysicalMesh} from '../src/planet/civilPhysicalBuffer.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
const p=(x:number,z:number):CivilXZ=>({x,z});
const rect=(x0:number,x1:number,z0:number,z1:number)=>[p(x0,z0),p(x0,z1),p(x1,z1),p(x1,z0)];
// Irregular outer boundary with a narrower southern approach notch.
const outer=[p(-8,-7),p(-8,7),p(-3,7),p(-3,10),p(4,10),p(4,7),p(9,7),p(9,-7)];
const island=rect(-4,5,-3,3);
const road=triangulateCivilPolygonWithHoles(outer,[island]);
const expected=17*14+7*3-9*6;
assert.ok(Math.abs(road.reduce((s,t)=>s-Math.abs(civilArea(t)),0)+expected)<1e-7);
assert.ok(road.every(t=>civilArea(t)<0&&intersectCivilConvex(t,island).length===0));
// Physical road only: hole receives no support even though its outer bounds
// are fully inside the surrounding circulating carriageway.
const mesh=buildCivilPhysicalMesh(road.map(ring=>({sourceId:'native-roundabout',role:'road',material:'asphalt',wallMaterial:null,ring,heightAt:()=>1})),()=>1);
const chart={lat:17.5,lon:-88.2,my:111000,mx:106200,radiusM:6371008.8};
const batch=packCivilPhysicalMesh(mesh,chart),triangles=batch.strips.flatMap(s=>s.triangles);
const at=(x:number,z:number)=>deckTriangleElevation(triangles,chart.lat-z/chart.my,chart.lon+x/chart.mx);
for(const [x,z] of [[-6,0],[7,0],[0,-5],[0,5],[0,9]])assert.ok(at(x,z)!>0.99);
for(const [x,z] of [[0,0],[4,2],[-7,9],[10,0]])assert.equal(at(x,z),null);
assert.equal(mesh.walls.length,0);
assert.throws(()=>triangulateCivilPolygonWithHoles(outer,[rect(-9,-7,-2,2)]),/outside or touches/);
assert.throws(()=>triangulateCivilPolygonWithHoles(outer,[island,rect(2,6,-1,1)]),/holes (touch|overlap)/);
assert.throws(()=>triangulateCivilPolygonWithHoles(outer,[rect(-8,-6,-2,2)]),/outside or touches/);
console.log('Civil roundabout holes PASS: '+expected+'m² irregular circulation, 5 support and 4 absence probes, invalid hole controls');
