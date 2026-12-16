/**
 * tests/canal-edge-continuity.ts — L3 channel contour acceptance R239.
 * scripts/validateGeometry.mjs runs Node assert against ../src/planet/
 * canalMaskDistance.ts, canalMaskPixels.ts and canalTerrainGrade.ts types.
 * Owns synthetic local metre rings and independent normal probes only.
 * Deterministic, no I/O except metrics. Throws on gaps, drift or malformed
 * input acceptance. No GPU or surveyed geometry claim. Implemented.
 * artifacts/r239-audit.md, CHANGELOG.md.
 */
import assert from 'node:assert/strict';
import {buildCanalDistance} from '../src/planet/canalMaskDistance.ts';
import {CanalMaskPixels} from '../src/planet/canalMaskPixels.ts';
import type {CanalGradePoint,CanalGradeSection} from '../src/planet/canalTerrainGrade.ts';

// Preserve production pitch in a small chart. Vary heading and subtexel phase.
const n=256,half=310*n/2048,pitch=2*half/n;
let worst=0,nearest=0,count=0;
for(const angle of [0,1,9,22,31,45,58,76,89,90,116,149,177,222,279,330]){
 const r=angle*Math.PI/180,c=Math.cos(r),s=Math.sin(r);
 const point=(u:number,v:number):CanalGradePoint=>[c*u-s*v+.074,s*u+c*v-.117];
 const section=(l:number,h:number,inner:number,outer:number):CanalGradeSection=>({
  ring:[point(l,inner),point(l,outer),point(h,outer),point(h,inner)],
  ax:0,az:0,bx:1,bz:0,startTopAsl:1,endTopAsl:1
 });
 // Shared caps, overlapping wet and retaining polygons and a second dry-separated bank.
 const parts=[section(-80,0,-4,0),section(0,80,-4,0),section(-80,80,-.48,.216),section(-20,20,2,4)];
 const data=buildCanalDistance(parts,n,half),mask=new CanalMaskPixels(n,half,data);
 assert.deepEqual(buildCanalDistance([...parts].reverse(),n,half),data);
 for(let i=-500;i<=500;i++){
  const u=i*.03;
  assert.ok(mask.contains(...point(u,-1)));
  assert.ok(!mask.contains(...point(u,1)));
  assert.ok(mask.contains(...point(u,3)));
  // Bisect the filtered crossing and the nearest-sample control independently.
  for(const filtered of [true,false]){
   let lo=-.4,hi=.4;
   for(let j=0;j<20;j++){
    const d=(lo+hi)/2,[x,y]=point(u,.216+d);
    const ix=Math.floor((x+half)/pitch),iy=Math.floor((y+half)/pitch);
    if(filtered?mask.contains(x,y):data[iy*n+ix]>127)lo=d;else hi=d;
   }
   if(filtered)worst=Math.max(worst,Math.abs(lo));else nearest=Math.max(nearest,Math.abs(lo));
  }
  count++;
 }
 // Verify an actual opening remains dry while the wet ribbon continues.
 const cut=new CanalMaskPixels(n,half,buildCanalDistance([section(-30,30,-4,0),
  section(-30,-1,-.48,.216),section(1,30,-.48,.216)],n,half));
 assert.ok(!cut.contains(...point(0,.1))&&cut.contains(...point(0,-.1)));
 assert.ok(cut.contains(...point(2,.1)));
}
assert.throws(()=>buildCanalDistance([],0,half),RangeError);
assert.throws(()=>buildCanalDistance([{ring:[[0,0],[0,1],[NaN,0]],ax:0,az:0,bx:1,bz:0,startTopAsl:1,endTopAsl:1}],n,half),RangeError);
console.log(JSON.stringify({count,worstMetres:worst,nearestControlMetres:nearest}));
assert.ok(nearest>.19&&worst<.002);
