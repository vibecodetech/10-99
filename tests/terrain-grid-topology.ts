/**
 * File: tests/terrain-grid-topology.ts — deterministic saddle connectivity controls.
 * Engineering regression; exercises production index writer, not GPU rendering,
 * actual coast survey or physics. Depends on node:assert/strict and
 * src/planet/terrainGridTopology.ts; consumer scripts/validateGeometry.mjs.
 * Units: grid indices and wet flags. No external IO; assertions fail closed.
 * KB r183-terrain-topology-audit.md. Candidate.
 */
import assert from 'node:assert/strict';
import {writeTerrainGridIndices} from '../src/planet/terrainGridTopology.ts';
let checks=0,legacyWrong=0,alternateCount=0;
const check=(condition:boolean,label:string)=>{assert.ok(condition,label);checks++;};
const flags=(mask:number)=>{const a=new Float32Array(12);for(let i=0;i<4;i++)a[i*3]=(mask>>i)&1;return a;};
const legacy=[0,1,3,0,3,2];
const alt=[0,1,2,1,3,2];
// Exhaust all sixteen corner patterns with both possible center classes.
for(let mask=0;mask<16;mask++)for(const center of [false,true]){
  const scratch=flags(mask),out=new Uint32Array(6);let calls=0;
  const count=writeTerrainGridIndices(out,1,scratch,()=>{calls++;return center;});
  const saddle=mask===6||mask===9;
  const expected=saddle&&Boolean(mask&2)===center?alt:legacy;
  check(count===6&&out.every((v,i)=>v===expected[i]),'exact triangles');
  check(calls===Number(saddle),'center query only for saddle');
  // Independent signed area and shared-edge check: no winding reversal or hole.
  const points=[[0,0],[1,0],[0,1],[1,1]];
  let twiceArea=0;const edges=new Map<string,number>();
  for(let i=0;i<6;i+=3){
    const [a,b,c]=[out[i],out[i+1],out[i+2]],p=points[a],q=points[b],r=points[c];
    const area=(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
    check(area===1,'positive winding');twiceArea+=area;
    for(const [u,v] of [[a,b],[b,c],[c,a]]){const k=[u,v].sort().join(':');edges.set(k,(edges.get(k)??0)+1);}
  }
  check(twiceArea===2,'complete cell area');
  check(['0:1','0:2','1:3','2:3'].every(k=>edges.get(k)===1),'unchanged boundary edges');
  if(saddle){
    const oldClass=Boolean(mask&1),diagonal=out[2]===2?'1:2':'0:3';
    check(edges.get(diagonal)===2,'shared saddle diagonal');
    check((diagonal==='1:2'?Boolean(mask&2):oldClass)===center,'center class connected');
    if(oldClass!==center)legacyWrong++;
    if(diagonal==='1:2')alternateCount++;
  }
}
// Independent full 20x20 checkerboard: every cell is ambiguous, no new buffers.
const n=20,side=n+1,scratch=new Float32Array(side*side*3),out=new Uint32Array(n*n*6);
for(let r=0;r<side;r++)for(let c=0;c<side;c++)scratch[(r*side+c)*3]=(r+c)%2;
let sampled=0;
check(writeTerrainGridIndices(out,n,scratch,(r,c)=>{sampled++;return Boolean((r+c+1)%2);})===out.length,'full grid count');
check(sampled===400,'bounded worst-case center queries');
for(let r=0;r<n;r++)for(let c=0;c<n;c++){
  const a=r*side+c,b=a+1,d=a+side+1,base=(r*n+c)*6;
  check(out[base]===a&&out[base+1]===b&&out[base+2]===a+side&&out[base+4]===d,'full-grid alternate connectivity');
}
scratch.fill(0);sampled=0;writeTerrainGridIndices(out,n,scratch,()=>{sampled++;return false;});
check(sampled===0,'uniform tile no extra queries');
for(const [s,len,flagsLen] of [[0,0,0],[1,5,12],[1,6,11],[1.5,6,12]]){
  assert.throws(()=>writeTerrainGridIndices(new Uint32Array(len),s,new Float32Array(flagsLen),()=>false),RangeError);checks++;
}
console.log(JSON.stringify({suite:'R183 terrain grid topology',checks,legacyWrong,alternateCount,fullGridWorstCaseQueries:400,status:'PASS'}));
