/**
 * File: tests/pocket-editor-policy.ts — regression for inspector commits and scene fit.
 * Owns CPU-only synthetic inputs; no DOM, renderer, Earth or network dependencies.
 * Depends on node:assert/strict, src/pocket/pocketField.ts, pocketCameraFit.ts.
 * Consumer package.json test:unit. Deterministic; metres, degrees, aspect ratios.
 * Throws on failure; no writes. Knowledge: artifacts/r250-pocket-audit.md.
 * Status: R250 uncommitted candidate; browser integration still unverified.
 */
import assert from 'node:assert/strict';
import {createFieldCommit,finiteField} from '../src/pocket/pocketField.ts';
import {fitPocketCamera} from '../src/pocket/pocketCameraFit.ts';

const field={value:'1'};
let state=1;
const commit=createFieldCommit(field,raw=>String(state=finiteField(raw,0.001,10000)));
// Success followed by invalid input used to restore the original value, not the accepted one.
field.value='2.123456';commit();assert.equal(state,2.123456);assert.equal(field.value,'2.123456');
for(const raw of ['', ' ', 'NaN','Infinity','-1','0','10001']){
  field.value=raw;assert.throws(commit);assert.equal(field.value,'2.123456');assert.equal(state,2.123456);
}
field.value='4';commit();field.value='bad';assert.throws(commit);assert.equal(field.value,'4');assert.equal(state,4);
const title={value:'Old'};
const rename=createFieldCommit(title,raw=>{if(!raw.trim())throw Error('Empty');return raw.trim();});
title.value=' New ';rename();assert.equal(title.value,'New');title.value=' ';assert.throws(rename);assert.equal(title.value,'New');
assert.equal(finiteField('-0.123456',-100000,100000),-0.123456);

let fits=0;
for(const radius of [0,0.0005,0.5,10,1000,200000]){
  for(const aspect of [0.05,0.2,0.5,1,1.6,3,10]){
    for(const fov of [30,50,90]){
      const fit=fitPocketCamera(radius,aspect,fov),r=Math.max(radius,0.0005);
      // Independently test angular tangent of the sphere against both frustum axes.
      const angle=Math.asin(r/fit.distance),vertical=fov*Math.PI/360;
      assert.ok(angle<vertical);assert.ok(Math.tan(angle)<Math.tan(vertical)*aspect);
      assert.ok(fit.near<fit.distance-r);assert.ok(fit.far>fit.distance+r);
      assert.ok(fit.maxDistance>=fit.distance);assert.ok(fit.far>fit.maxDistance+r);fits++;
    }
  }
}
for(const args of [[-1,1,50],[1,0,50],[1,1,180],[NaN,1,50],[1,Infinity,50],[1,1,0]] as const)assert.throws(()=>fitPocketCamera(...args));
console.log('Pocket editor policy PASS: 7 invalid field controls, canonical rollback, '+fits+' camera fits, 6 invalid camera controls');
