/**
 * tests/terrain-transition-precision.ts — R247 finite-feature bracket regression.
 * Node assert; terrainTransitionPrecision.ts; consumer validateGeometry.mjs.
 * Local metres, Float32 grid, pure synthetic fixtures; no mesh/GPU claim.
 * Deterministic, throws on lost bracket or excessive tolerance.
 * See artifacts/r247-surface-precision-audit.md and CHANGELOG.md.
 */
import assert from 'node:assert/strict';
import {terrainTransitionBracket} from '../src/planet/terrainTransitionPrecision.ts';
let count=0,worst=0,oldWorst=0;
// All chart offsets, both directed edge orders and varied edge lengths.
for(const offset of [-300,-99,0,99,300])for(const length of [.03,.48,2.42,13.5])for(let k=1;k<100;k++){
 const a=[Math.fround(offset),0] as const,b=[Math.fround(offset+length),0] as const,cross=a[0]+(b[0]-a[0])*k/100;
 for(const reverse of [false,true]){
  const q=(x:number,_z:number)=>({label:x<cross?0:3});
  const p=terrainTransitionBracket(reverse?b:a,reverse?a:b,reverse?3:0,q,true);
  const width=Math.abs(p.a[0]-p.b[0]);
  assert.ok(width<=.002001);
  assert.ok(Math.min(p.a[0],p.b[0])<=cross&&Math.max(p.a[0],p.b[0])>=cross);
  worst=Math.max(worst,width);count++;
  const old=terrainTransitionBracket(reverse?b:a,reverse?a:b,reverse?3:0,q,false);
  oldWorst=Math.max(oldWorst,Math.abs(old.a[0]-old.b[0]));
 }
}
assert.throws(()=>terrainTransitionBracket([NaN,0],[1,0],0,()=>({label:1}),true),RangeError);
console.log('R247 BRACKET PASS',JSON.stringify({count,worst,oldWorst,invalidControl:1}));
