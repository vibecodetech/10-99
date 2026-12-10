/**
 * File: tests/building-concave-stairs.ts — safe concave flight placement.
 * Engineering regression; synthetic local metre polygon; no source mutation.
 * Depends on node:assert/strict, buildingStairFootprint.ts, buildingStairPlan.ts,
 * buildingInteriorShell.ts, buildingDoorGeometry.ts, buildingTwoStoreys.ts,
 * chunkGeometryUtils.ts and worldCollisionSystem.ts types.
 * Consumer scripts/validateGeometry.mjs. No real-world survey or browser proof.
 * Invariants: full reserved rectangle inside original polygon; reject reentrant
 * notch, self-crossing and infeasible geometry; real slab with stair opening.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.29-alpha. CI pending.
 */
import assert from 'node:assert/strict';
import {stairFootprint} from '../src/planet/buildingStairFootprint.ts';
import {planTwoStoreys,stairPoint} from '../src/planet/buildingStairPlan.ts';
import {createInteriorShell} from '../src/planet/buildingInteriorShell.ts';
import {createEntryDoor} from '../src/planet/buildingDoorGeometry.ts';
import {emitTwoStoreys} from '../src/planet/buildingTwoStoreys.ts';
import {createPosNormUvColBuf} from '../src/planet/chunkGeometryUtils.ts';
import type {SurfaceStripCollider,BarrierSegmentCollider} from '../src/planet/worldCollisionSystem.ts';
const ring=[{e:0,s:0},{e:0,s:24},{e:12,s:24},{e:12,s:12},{e:24,s:12},{e:24,s:0}];
const shape=stairFootprint(ring);assert.ok(shape);
const rect=(e:number,s:number,w:number,h:number)=>[{e,s},{e:e+w,s},{e:e+w,s:s+h},{e,s:s+h}];
assert.ok(shape.fits(rect(2,2,8,18),.4));
assert.equal(shape.fits(rect(10,10,8,8),.4),false);
// Four corners inside a U do not prove the whole rectangle is inside.
const u=stairFootprint([{e:0,s:0},{e:0,s:24},{e:8,s:24},{e:8,s:8},{e:16,s:8},{e:16,s:24},{e:24,s:24},{e:24,s:0}]);assert.ok(u);
assert.equal(u.fits(rect(3,12,18,4),.4),false);
assert.equal(stairFootprint([{e:0,s:0},{e:10,s:10},{e:0,s:10},{e:10,s:0}]),null);
const shell=createInteriorShell(ring,0,1,4.2,17.5,-88.2,111132,106100,'Fixture',1.06,2.15);assert.ok(shell);
const door=createEntryDoor('concave',ring,shell);
const plan=planTwoStoreys({ring,shell,door,wallTopY:7.4,sourceLevels:2,source:'synthetic',clear:()=>true});assert.ok(plan);
const h=plan.width/2+.10;
assert.ok(shape.fits([stairPoint(plan,-1.25,-h),stairPoint(plan,-1.25,h),
 stairPoint(plan,plan.run+1.25,h),stairPoint(plan,plan.run+1.25,-h)],.4));
const floor=createPosNormUvColBuf(),walls=createPosNormUvColBuf(),strips:SurfaceStripCollider[]=[],barriers:BarrierSegmentCollider[]=[];
emitTwoStoreys(floor,walls,strips,barriers,ring,plan);
assert.ok(floor.pos.length&&walls.pos.length&&barriers.length);
assert.ok(strips.some(s=>s.solidThicknessM===.18&&s.triangles?.length));
assert.ok(strips.filter(s=>s.excludeFromSpawn&&!s.solidThicknessM).length>=plan.count);
console.log('Concave building stair placement and physical slab construction PASS');
