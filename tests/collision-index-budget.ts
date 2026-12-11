/**
 * File: tests/collision-index-budget.ts — allocation-free index budget controls.
 * L3 synthetic CPU test; owns no world geometry or registry state.
 * Depends on collisionIndexAdmission.ts and node:assert/strict; consumer validateGeometry.mjs.
 * Units: integer cell rows/columns and collider-cell references, not metres.
 * Deterministic; tests exact boundaries, unsafe keys and cumulative exhaustion.
 * Knowledge: artifacts/r173-index-admission-audit.md, r173-dependency-delta.md;
 * CHANGELOG.md pending R175. Status: scoped R173 fixture.
 */
import assert from 'node:assert/strict';
import {createCollisionCellBudget} from '../src/planet/collisionIndexAdmission.ts';
let checks=0;
/** Require explicit rejection, not a silent omission or clamped rectangle. */
const reject=(fn:()=>void)=>{assert.throws(fn,RangeError);checks++;};
const reserve=createCollisionCellBudget();
// Exact per-collider limit is permitted; rejected reservations do not consume budget.
reserve(0,255,0,255);checks++;
for(const v of [NaN,Infinity,-Infinity,Number.MAX_VALUE,.5])reject(()=>reserve(v,v,0,0));
reject(()=>reserve(0,256,0,255));reject(()=>reserve(1,0,0,0));
reject(()=>reserve(0,0,0,500000));reject(()=>reserve(0,0,-500001,-500000));
// Exact cumulative limit is permitted; one more reference must fail before allocation.
for(let i=1;i<30;i++){reserve(0,255,0,255);checks++;}
reserve(0,33919,0,0);checks++;reject(()=>reserve(0,0,0,0));
console.log('COLLISION_INDEX_BUDGET',JSON.stringify({checks,failures:0}));
