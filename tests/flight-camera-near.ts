/**
 * File: tests/flight-camera-near.ts — physical/inspection camera projection admission.
 * L3 deterministic CPU fixture, owns no rendering, terrain or actor. Uses real
 * sceneCameraNear.ts policy and node assert with narrow projection contract.
 * Consumer scripts/validateGeometry.mjs; metres, no network, errors propagate.
 * Knowledge artifacts/r178-orbit-audit.md; CHANGELOG v0.1.141-alpha.
 * Status: scoped fixture; actor frustum tested separately in character-flight.ts.
 */
import assert from 'node:assert/strict';
import {desiredCameraNear,syncCameraNear} from '../src/planet/sceneCameraNear.ts';
let checks=0,updates=0;
const failures:string[]=[];
const camera={near:.22,updateProjectionMatrix:()=>{updates++;}};
function check(label:string,run:()=>void){checks++;try{run();}catch(e){failures.push(label+': '+String(e));}}
// Test near surface, aerial, orbital and far space; physical mode must remain
// independent of the planet distance while detached inspection preserves depth.
for(const clearance of [0,15,40,300,5000,80000,100000,1362365,22000000]){
 check('physical near '+clearance,()=>assert.equal(desiredCameraNear(clearance,true),.22));
 check('mode handoff '+clearance,()=>{
  camera.near=desiredCameraNear(clearance);syncCameraNear(camera,clearance,true);
  assert.equal(camera.near,.22);const previous=updates;syncCameraNear(camera,clearance,true);assert.equal(updates,previous);
 });
}
check('inspection altitude curve',()=>assert.equal(desiredCameraNear(22000000),8000));
check('inspection mode restored',()=>{camera.near=.22;syncCameraNear(camera,1362365,false);assert.ok(camera.near>1000);});
for(const bad of [NaN,Infinity,-1])check('invalid input',()=>{const before=camera.near;assert.throws(()=>syncCameraNear(camera,bad,true),RangeError);assert.equal(camera.near,before);});
console.log('FLIGHT_CAMERA_NEAR',JSON.stringify({checks,failures:failures.length,examples:failures}));assert.deepEqual(failures,[]);
