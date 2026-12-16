/**
 * File: tests/local-canal-mask-transaction.ts — mask publication and CPU UV contract.
 * CPU fixture of production LocalCanalMask and CanalMaskPixels, with instrumented
 * DOM canvas boundaries. Tests retained texture identity, readback and failure
 * paths; does not claim real canvas rasterization, GPU upload or shader execution.
 * Depends on localCanalMask.ts, canalMaskPixels.ts, localTerrainFrame.ts,
 * chunkCorridorTypes.ts, assert. Consumer scripts/validateGeometry.mjs.
 * Metres, nearest red bytes and pixel coordinates; deterministic temporary fixtures.
 * R235 checks grade publication and retained grade on failure; r235-audit.md.
 * R236 verifies retained finite constraints after candidate failures; r236-audit.md.
 * Knowledge unified-construction.md, R96 register, CHANGELOG R96; candidate.
 * R237 integration and dependencies in artifacts/r237-audit.md and CHANGELOG.md.
 */
import assert from 'node:assert/strict';
import {LocalCanalMask} from '../src/planet/localCanalMask.ts';
import {CanalMaskPixels} from '../src/planet/canalMaskPixels.ts';
import {LocalTerrainFrame} from '../src/planet/localTerrainFrame.ts';
import type {ResolvedWaterwaySegment} from '../src/planet/chunkCorridorTypes.ts';
// Asymmetric row/column and threshold values catch transpose, flipY, bilinear
// filtering and incorrect >=0.5 byte interpretation independently of canvas.
const rgba=new Uint8ClampedArray(4*4*4);rgba[(0*4+1)*4]=127;rgba[(1*4+0)*4]=128;rgba[(3*4+2)*4]=255;
const bits=new CanalMaskPixels(4,2,rgba);let pixelChecks=0;
for(let y=0;y<4;y++)for(let x=0;x<4;x++){
 assert.equal(bits.contains(x-1.5,y-1.5),(x===0&&y===1)||(x===2&&y===3));pixelChecks++;
}
assert.equal(bits.contains(-100,-.5),true);assert.equal(bits.contains(.5,100),true);assert.equal(bits.contains(-.5,-1.5),false);pixelChecks+=3;
assert.throws(()=>new CanalMaskPixels(4,2,new Uint8ClampedArray(4)),RangeError);assert.throws(()=>bits.contains(NaN,0),RangeError);
// Keep the real mask implementation; replace only platform canvas operations.
// Distinct fake canvases make mutation of the published image detectable.
let failure:'none'|'context'|'draw'|'readback'='none',readbacks=0;
class CanvasFixture {
 width=0;height=0;paint=0;fills=0;
 getContext(){if(failure==='context')return null;return {
  fillStyle:'',fillRect:()=>{this.paint=0;},beginPath:()=>{},moveTo:()=>{},lineTo:()=>{},closePath:()=>{},fill:()=>{
    if(failure==='draw'&&this.fills>0)throw Error('draw fixture');this.fills++;this.paint=255;
  },getImageData:()=>{readbacks++;if(failure==='readback')throw Error('readback fixture');
    const data=new Uint8ClampedArray(this.width*this.height*4);data[(1024*this.width+1024)*4]=this.paint;return {data};},
 };}
}
const original=Object.getOwnPropertyDescriptor(globalThis,'document');
Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:(tag:string)=>{assert.equal(tag,'canvas');return new CanvasFixture();}}});
try{
 const mask=new LocalCanalMask(),frame=new LocalTerrainFrame(17.5,-88.2),a=frame.coordinate(0,-5),b=frame.coordinate(0,5);
 const seg:ResolvedWaterwaySegment={waterwayId:'fixture',kind:'canal',a:{e:0,s:-5,lat:a.latDeg,lon:a.lonDeg,elev:0},b:{e:0,s:5,lat:b.latDeg,lon:b.lonDeg,elev:0},len:10,ux:0,uz:1,nx:1,nz:0,halfW:1,waterY:0,bankTopY:1,bankTopAsl:1,curveDrop:0,crossingBreaks:[]};
 // Candidate grade is paired with the same published raster transaction.
 const tex=mask.texture;
 mask.rebuild([seg],frame,310);const canvas=mask.canvas,version=tex.version;
 assert.equal(tex.image,canvas);assert.equal(mask.isMasked(0,0),true);assert.equal(mask.isMasked(20,20),false);
 assert.ok(Math.abs(mask.requireMaskedGrade(0,0)-.92)<1e-12);
 assert.throws(()=>mask.requireMaskedGrade(20,20));
 // Finite polygons, not instrumented canvas pixels, own these two queries.
 assert.ok(mask.touchesBoundary([[.5,-1],[2,-1],[.5,1]]));
 assert.equal(mask.touchesBoundary([[20,20],[21,20],[20,21]]),false);
 const transition=mask.landTransitionAt(2,0);assert.ok(transition&&transition.weight>0);
 assert.equal(mask.landTransitionAt(20,20),null);
 for(const mode of ['context','draw','readback'] as const){
  failure=mode;assert.throws(()=>mask.rebuild([seg,seg],frame,310));
  assert.equal(mask.texture,tex);assert.equal(mask.canvas,canvas);assert.equal(tex.image,canvas);assert.equal(tex.version,version);
  assert.equal(mask.isMasked(0,0),true);assert.equal(mask.isMasked(20,20),false);
  assert.ok(Math.abs(mask.requireMaskedGrade(0,0)-.92)<1e-12);
  assert.deepEqual(mask.landTransitionAt(2,0),transition);
 }
 failure='none';assert.throws(()=>mask.rebuild([seg,{...seg,halfW:NaN}],frame,310),RangeError);
 assert.equal(tex.version,version);assert.equal(mask.canvas,canvas);assert.equal(mask.isMasked(0,0),true);
 const beforeReadback=readbacks;mask.rebuild([],frame,310);assert.equal(readbacks,beforeReadback);
 assert.equal(mask.texture,tex);assert.notEqual(mask.canvas,canvas);assert.equal(tex.image,mask.canvas);assert.equal(tex.version,version+1);assert.equal(mask.isMasked(0,0),false);
 assert.throws(()=>mask.requireMaskedGrade(0,0));
 mask.rebuild([seg],frame,310);assert.equal(mask.isMasked(0,0),true);assert.equal(tex.version,version+2);
 assert.ok(Math.abs(mask.requireMaskedGrade(0,0)-.92)<1e-12);
 mask.dispose();console.log(JSON.stringify({status:'PASS',pixelChecks,transactionFailureControls:4,successfulReplacementControls:3,readbacks}));
}finally{if(original)Object.defineProperty(globalThis,'document',original);else Reflect.deleteProperty(globalThis,'document');}
