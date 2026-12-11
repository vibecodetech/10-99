/**
 * File: tests/collision-index-budget.ts — allocation-free index budget controls.
 * L3 synthetic CPU test; owns no world geometry or registry state.
 * Depends on collisionIndexAdmission.ts and node:assert/strict; consumer validateGeometry.mjs.
 * Units: integer cell rows/columns and collider-cell references, not metres.
 * Deterministic; tests exact boundaries, unsafe keys and cumulative exhaustion.
 * Knowledge: artifacts/r173-index-admission-audit.md, r173-dependency-delta.md;
 * R176: building ring envelope admission, degrees WGS84 and metres ASL.
 * Knowledge: artifacts/r176-ring-envelope-audit.md; CHANGELOG.md v0.1.139-alpha baseline.
 * Status: R176 scoped candidate; geometry integration not yet verified.
 */
import assert from 'node:assert/strict';
import {createCollisionCellBudget,validateCollisionBundle} from '../src/planet/collisionIndexAdmission.ts';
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

// Each chart exercises all four envelope edges and valid conservative bounds.
// Roof eaves are deliberately outside the wall ring: their own index coverage
// must remain independent, not incorrectly rejected by the wall contract.
let envelopeChecks=0;
const envelopeFailures:string[]=[];
for(const [lat,lon] of [[17.5,-88.2],[-33,151],[70,20]]){
 const ring=[[lat,lon],[lat+.0001,lon],[lat+.0001,lon+.0001],[lat,lon+.0001]] as const;
 const building={id:'b',name:'fixture',ring,minLat:lat,maxLat:lat+.0001,minLon:lon,maxLon:lon+.0001,baseElevM:0,roofElevM:3};
 const bundle={chunkId:'fixture',minLat:lat-.001,maxLat:lat+.001,minLon:lon-.001,maxLon:lon+.001,strips:[],disks:[],barriers:[],buildings:[building],culvertCount:0} satisfies Parameters<typeof validateCollisionBundle>[0];
 // Collect all failures on the old validator to quantify the defect.
 for(const [field,value] of [['minLat',lat+.00001],['maxLat',lat+.00009],['minLon',lon+.00001],['maxLon',lon+.00009]] as const){
  envelopeChecks++;
  try{validateCollisionBundle({...bundle,buildings:[{...building,[field]:value}]});envelopeFailures.push(`${lat}/${lon}: ${field} admitted`);}
  catch(error){if(!(error instanceof RangeError))envelopeFailures.push(`${lat}/${lon}: ${field} wrong error`);}
 }
 // Exact, conservative (not necessarily tight), and overhanging roofs are valid.
 assert.doesNotThrow(()=>validateCollisionBundle(bundle));envelopeChecks++;
 assert.doesNotThrow(()=>validateCollisionBundle({...bundle,buildings:[{...building,minLat:lat-.00001,maxLat:lat+.00011,minLon:lon-.00001,maxLon:lon+.00011}]}));envelopeChecks++;
 assert.doesNotThrow(()=>validateCollisionBundle({...bundle,buildings:[{...building,roofTriangles:[[[lat-.00001,lon,3],[lat,lon-.00001,3],[lat,lon,3]]]}]}));envelopeChecks++;
}
console.log('COLLISION_RING_ENVELOPE',JSON.stringify({checks:envelopeChecks,failures:envelopeFailures.length,examples:envelopeFailures}));
assert.deepEqual(envelopeFailures,[],'Building wall ring must fit its declared collision envelope');
