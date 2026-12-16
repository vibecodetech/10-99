/**
 * R244 explicitly rejects a malformed water stage before publishing a
 * replacement. See artifacts/r244-publication-audit.md. No public exports.
 * R243 validates finite bed profile rollback, empty publication, replacement and disposal
 * alongside raster and grade state. See artifacts/r243-publication-audit.md.
 * tests/local-canal-mask-transaction.ts — R239 L3 publication regression.
 * Tests ../src/planet/{localCanalMask,canalMaskPixels,localTerrainFrame,chunkCorridorTypes}.ts
 * via scripts/validateGeometry.mjs. Node assert and Three.js, local east/south
 * metres and R8 bytes. Owns disposable fixtures only. Deterministic, throws
 * on rollback or filter mismatch. No GPU claims. Replaces obsolete canvas
 * fault injection with real invalid geometry, grade and extent paths.
 * Implemented. artifacts/r239-audit.md, CHANGELOG.md.
 */
import {LinearFilter,RedFormat} from 'three';
import assert from 'node:assert/strict';
import {LocalCanalMask} from '../src/planet/localCanalMask.ts';
import {CanalMaskPixels} from '../src/planet/canalMaskPixels.ts';
import {LocalTerrainFrame} from '../src/planet/localTerrainFrame.ts';
import type {ResolvedWaterwaySegment} from '../src/planet/chunkCorridorTypes.ts';
// Distinct centre values catch transpose, flip and wrong threshold.
const red=new Uint8Array(16);red[1]=127;red[4]=128;red[14]=255;
const bits=new CanalMaskPixels(4,2,red);let pixelChecks=0;
for(let y=0;y<4;y++)for(let x=0;x<4;x++){
 assert.equal(bits.contains(x-1.5,y-1.5),(x===0&&y===1)||(x===2&&y===3));pixelChecks++;
}
assert.equal(bits.contains(-100,-.5),true);assert.equal(bits.contains(.5,100),true);assert.equal(bits.contains(-.5,-1.5),false);pixelChecks+=3;
assert.throws(()=>new CanalMaskPixels(4,2,new Uint8Array(4)),RangeError);assert.throws(()=>bits.contains(NaN,0),RangeError);
// Strict threshold at an exact half-tap, inclusive clamp at the final row.
assert.equal(bits.contains(0,1.5),false);
assert.equal(bits.contains(.0001,1.5),true);
 const mask=new LocalCanalMask(),frame=new LocalTerrainFrame(17.5,-88.2),a=frame.coordinate(0,-5),b=frame.coordinate(0,5);
 const seg:ResolvedWaterwaySegment={waterwayId:'fixture',kind:'canal',a:{e:0,s:-5,lat:a.latDeg,lon:a.lonDeg,elev:0},b:{e:0,s:5,lat:b.latDeg,lon:b.lonDeg,elev:0},len:10,ux:0,uz:1,nx:1,nz:0,halfW:1,waterY:0,bankTopY:1,bankTopAsl:1,curveDrop:0,crossingBreaks:[]};
 // Candidate grade is paired with the same published raster transaction.
 const tex=mask.texture;
 mask.rebuild([seg],frame,310);const image=tex.image,version=tex.version;
 assert.equal(tex.format,RedFormat);assert.equal(tex.magFilter,LinearFilter);assert.equal(tex.minFilter,LinearFilter);
 assert.equal(tex.flipY,false);assert.equal(tex.generateMipmaps,false);assert.equal(mask.isMasked(0,0),true);assert.equal(mask.isMasked(20,20),false);
 assert.ok(Math.abs(mask.requireMaskedGrade(0,0)-.92)<1e-12);
 const bed=mask.bedAt(0,0,2);
 assert.ok(bed&&bed.inside&&Math.abs(bed.elevation+2.09)<1e-12&&bed.stage===0);
 assert.equal(mask.bedAt(20,20,2),null);
 assert.throws(()=>mask.requireMaskedGrade(20,20));
 // Finite polygons own these two queries.
 assert.ok(mask.touchesBoundary([[.5,-1],[2,-1],[.5,1]]));
 assert.equal(mask.touchesBoundary([[20,20],[21,20],[20,21]]),false);
 const transition=mask.landTransitionAt(2,0);assert.ok(transition&&transition.weight>0);
 assert.equal(mask.landTransitionAt(20,20),null);
 // Fail before projection, during section construction, grade indexing and extent checks.
 for(const fail of [()=>mask.rebuild([seg],frame,NaN),()=>mask.rebuild([seg,{...seg,halfW:NaN}],frame,310),
  ()=>mask.rebuild([seg,{...seg,bankTopAsl:NaN}],frame,310),()=>mask.rebuild([seg],frame,1001),
  // Invalid bed in a later section must preserve every previous query.
  ()=>mask.rebuild([seg,{...seg,waterY:NaN}],frame,310)]){
  assert.throws(fail,RangeError);
  assert.equal(mask.texture,tex);assert.equal(tex.image,image);assert.equal(tex.version,version);
  assert.equal(mask.isMasked(0,0),true);assert.equal(mask.isMasked(20,20),false);
  assert.ok(Math.abs(mask.requireMaskedGrade(0,0)-.92)<1e-12);
  assert.deepEqual(mask.landTransitionAt(2,0),transition);
  assert.deepEqual(mask.bedAt(0,0,2),bed);
 }
 // Empty and repopulated generations must invalidate stale GPU and CPU data.
 mask.rebuild([],frame,310);
 assert.equal(mask.texture,tex);assert.notEqual(tex.image,image);assert.equal(tex.version,version+1);assert.equal(mask.isMasked(0,0),false);
 assert.throws(()=>mask.requireMaskedGrade(0,0));
 assert.equal(mask.bedAt(0,0,2),null);
 mask.rebuild([seg],frame,310);assert.equal(mask.isMasked(0,0),true);assert.equal(tex.version,version+2);
 assert.ok(Math.abs(mask.requireMaskedGrade(0,0)-.92)<1e-12);
 assert.deepEqual(mask.bedAt(0,0,2),bed);
 mask.dispose();assert.equal(mask.isMasked(0,0),false);assert.equal(mask.bedAt(0,0,2),null);
 console.log(JSON.stringify({status:'PASS',pixelChecks,transactionFailureControls:5,successfulReplacementControls:3}));
