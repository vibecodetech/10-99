/**
 * File: tests/storey-mask-repair.ts — narrow storey circulation and canal mask geometry.
 * Engineering layer; synthetic local metre fixtures; no browser, survey, source IO.
 * Depends on node assert, buildingMultiStoreyPlan.ts, buildingStairPlan.ts,
 * buildingInteriorShell.ts, buildingDoorGeometry.ts, buildingTwoStoreys.ts,
 * chunkGeometryUtils.ts, worldCollisionSystem.ts and canalMaskFootprint.ts.
 * Consumer validateGeometry.mjs. Deterministic, metre and WGS84 units.
 * Failure: assertion fails release. Knowledge recording-audit-register.md;
 * CHANGELOG v0.1.48-alpha. Candidate.
 */
import assert from 'node:assert/strict';
import {createInteriorShell} from '../src/planet/buildingInteriorShell.ts';
import {createEntryDoor} from '../src/planet/buildingDoorGeometry.ts';
import {planBuildingMultiStoreys} from '../src/planet/buildingMultiStoreyPlan.ts';
import {stairPoint} from '../src/planet/buildingStairPlan.ts';
import {emitTwoStoreys} from '../src/planet/buildingTwoStoreys.ts';
import {createPosNormUvColBuf} from '../src/planet/chunkGeometryUtils.ts';
import {canalMaskFootprint} from '../src/planet/canalMaskFootprint.ts';
import type {SurfaceStripCollider,BarrierSegmentCollider} from '../src/planet/worldCollisionSystem.ts';
// A 5.5 x 18 metre plate has room for two side-by-side straight flights,
// but a centered first flight blocks all previously sampled lateral offsets.
const ring=[{e:-2.75,s:-9},{e:-2.75,s:9},{e:2.75,s:9},{e:2.75,s:-9}];
const shell=createInteriorShell(ring,3,1.5,4.7,17.5,-88.2,110675,106202,'Narrow fixture',1.06,2.15);
assert.ok(shell);
const door=createEntryDoor('narrow',ring,shell);
const input={ring,shell,door,wallTopY:11.1,levels:3,source:'synthetic narrow plate',clear:()=>true};
const stack=planBuildingMultiStoreys(input);
assert.ok(stack,'narrow but feasible three-storey plate must produce all flights');
assert.equal(stack.upper.length,2);assert.equal(stack.flights.length,2);
const mid=stack.flights.map(p=>stairPoint(p,p.run/2,0));
assert.ok(Math.abs(mid[0].e-mid[1].e)>1.95);
assert.ok(stack.flights.every(p=>p.rise<=.18&&p.width===1.45));
assert.equal(stack.upper.at(-1)!.ceilingY,input.wallTopY);
// The successful solution emits two actual upper slabs and real stair treads.
const floor=createPosNormUvColBuf(),wall=createPosNormUvColBuf(),strips:SurfaceStripCollider[]=[],barriers:BarrierSegmentCollider[]=[];
for(const [i,p] of stack.flights.entries())emitTwoStoreys(floor,wall,strips,barriers,ring,p,i===stack.flights.length-1);
assert.equal(strips.filter(s=>s.solidThicknessM===.18).length,2);
assert.ok(strips.filter(s=>s.excludeFromSpawn&&!s.solidThicknessM).length>=stack.flights.reduce((n,p)=>n+p.count,0));
assert.ok(floor.pos.length&&wall.pos.length&&barriers.length);
assert.equal(planBuildingMultiStoreys({...input,clear:()=>false}),null);
assert.equal(planBuildingMultiStoreys({...input,wallTopY:6}),null);
// An orthogonal and angled wet ribbon must never extend beyond its
// resolved width or longitudinal ends. The old mask exceeded the wet edge.
const q=canalMaskFootprint(0,0,0,10,1.25);assert.ok(q);
assert.equal(Math.min(...q.map(p=>p[0])),-1.25);assert.equal(Math.max(...q.map(p=>p[0])),1.25);
assert.equal(Math.min(...q.map(p=>p[1])),0);assert.equal(Math.max(...q.map(p=>p[1])),10);
const angled=canalMaskFootprint(1,2,4,6,2);assert.ok(angled);
for(const [x,z] of angled){
 assert.ok(Math.abs(Math.abs((x-1)*(-.8)+(z-2)*.6)-2)<1e-9);
 const t=(x-1)*.6+(z-2)*.8;assert.ok(Math.abs(t)<1e-9||Math.abs(t-5)<1e-9);
}
assert.equal(canalMaskFootprint(0,0,0,0,1),null);
assert.throws(()=>canalMaskFootprint(0,0,0,10,-1));
console.log('Narrow connected physical storeys and finite nonexpanded canal mask PASS; actual location smoke OPEN');
