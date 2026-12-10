/**
 * File: tests/civil-ground-grid-partition.ts — immutable cross-cell geometry.
 * Depends on civilGroundGridClip.ts, civilGroundPartitionPlan.ts and frozen
 * pedestrianDeckSupport.ts. Synthetic affine metric; not a Belize survey.
 * Positive and negative fixtures cover area, grade, exact shared vertices,
 * vertical boundary ownership, preserved source IDs and original inputs.
 * Consumer checkpoint/geometry runner. No IO or runtime activation.
 */
import assert from 'node:assert/strict';
import {splitCivilGroundTriangle,civilGroundTriangleArea,type CivilGroundGrid} from '../src/planet/civilGroundGridClip.ts';
import {partitionReviewedCivilGround} from '../src/planet/civilGroundPartitionPlan.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import type {CivilGroundAssembly,CivilGroundTriangle} from '../src/world/civilGroundAssembly.ts';
const g:CivilGroundGrid={originLat:17,originLon:-89,sizeDeg:0.01,rows:3,cols:3,metersPerLat:100000,metersPerLon:100000};
const at=(r:number,c:number)=>[17+r/100,-89+c/100,2+r*.3+c*.2] as const;
const t=[at(.25,.25),at(.25,2.75),at(2.75,.25)] as const;
const parts=splitCivilGroundTriangle(t,g);
assert.ok(parts.length>5);
assert.ok(Math.abs(parts.reduce((s,p)=>s+civilGroundTriangleArea(p.triangle,g),0)-civilGroundTriangleArea(t,g))<.01);
// All support samples interpolate from original source grade, including grid seams.
for(const [r,c] of [[.5,.5],[1,.5],[.5,1],[1,1],[1.5,.5],[.5,2],[2.2,.5]]){
 const [lat,lon,h]=at(r,c),actual=deckTriangleElevation(parts.map(p=>p.triangle),lat,lon);
 assert.ok(actual!==null&&Math.abs(actual-h)<1e-8,JSON.stringify({r,c,actual,h}));
}
const [outsideLat,outsideLon]=at(2.5,2.5);assert.equal(deckTriangleElevation(parts.map(p=>p.triangle),outsideLat,outsideLon),null);
// Shared boundary vertices are identical, not a second independent fit.
const seam=g.originLon+g.sizeDeg;
const on=(col:number)=>new Set(parts.filter(p=>p.col===col).flatMap(p=>p.triangle.filter(v=>v[1]===seam).map(v=>JSON.stringify(v))));
assert.deepEqual(on(0),on(1));assert.ok(on(0).size>=2);
const wall:CivilGroundTriangle=[[17.0025,seam,1],[17.0225,seam,1],[17.0225,seam,1.3]];
const walls=splitCivilGroundTriangle(wall,g);assert.ok(walls.every(p=>p.col===1));assert.ok(new Set(walls.map(p=>p.row)).size===3);
const asset:CivilGroundAssembly={schema:1,chunkId:'review-scope',reviewReference:'synthetic',markingReviewReference:'synthetic',sourceIds:['r_1'],roadIds:['w_1'],junctionKeys:[],roundaboutIds:[],tops:[{sourceId:'r_1',role:'road',material:'asphalt',triangle:t}],walls:[{sourceId:'r_1',material:'curb',triangle:wall}],markings:[{sourceId:'r_1',color:'white',triangle:[at(.8,.8),at(.8,1.2),at(1.2,.8)]}],removals:[{reference:'synthetic reviewed opening',triangle:[at(1.8,1.8).slice(0,2) as [number,number],at(1.8,2.2).slice(0,2) as [number,number],at(2.2,1.8).slice(0,2) as [number,number]]}]};
const before=JSON.stringify(asset),plan=partitionReviewedCivilGround(asset,'synthetic-assembly',g);
assert.equal(JSON.stringify(asset),before);assert.deepEqual(plan,partitionReviewedCivilGround(asset,'synthetic-assembly',g));
const all=plan.shards.flatMap(s=>[...s.tops,...s.walls]);assert.equal(new Set(all.map(f=>f.fragmentId)).size,all.length);assert.ok(all.every(f=>f.value.sourceId==='r_1'));
const markingParts=plan.shards.flatMap(s=>s.markings),removalParts=plan.shards.flatMap(s=>s.removals);
assert.ok(markingParts.length>1&&removalParts.length>1);
assert.ok(Math.abs(markingParts.reduce((n,v)=>n+civilGroundTriangleArea(v.value.triangle,g),0)-civilGroundTriangleArea(asset.markings[0].triangle,g))<.001);
const flat=(t:readonly (readonly [number,number])[])=>t.map(p=>[p[0],p[1],0]) as unknown as CivilGroundTriangle;
assert.ok(Math.abs(removalParts.reduce((n,v)=>n+civilGroundTriangleArea(flat(v.value.triangle),g),0)-civilGroundTriangleArea(flat(asset.removals[0].triangle),g))<.001);
const maxLon=g.originLon+g.cols*g.sizeDeg;
assert.ok(splitCivilGroundTriangle([[17.001,maxLon,1],[17.009,maxLon,1],[17.009,maxLon,1.2]],g).every(p=>p.col===g.cols-1));
assert.throws(()=>splitCivilGroundTriangle([at(-.1,1),at(.1,1),at(.1,2)],g),/outside partition grid/);
assert.throws(()=>partitionReviewedCivilGround({...asset,sourceIds:[]},'synthetic-assembly',g),/Unresolved/);
assert.throws(()=>splitCivilGroundTriangle([at(1,1),at(1,1),at(1,1)],g),/Degenerate/);
console.log('Civil ground grid partition PASS: preserved 3D area and seven support grades, exact shared seams, one-owner vertical walls, stable source identity');
