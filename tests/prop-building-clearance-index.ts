/**
 * File: tests/prop-building-clearance-index.ts — exact physical clearance index parity.
 * Engineering CPU regression; owns deterministic synthetic source footprints and
 * an exhaustive polygon oracle, not runtime geometry or permanent world assets.
 * Depends on src/planet/propBuildingClearance.ts, src/world/worldRegistryTypes.ts,
 * node:assert/strict; consumer scripts/validateGeometry.mjs.
 * Local east/south metres and WGS84 degree pairs; deterministic, no IO/network.
 * Contract: inside/edge/radius/ignoreId semantics, grid seams, concave and tiny
 * segments, duplicate IDs, source order and extreme query clipping remain exact.
 * Failure: nonzero assertion exit; no timings used as CI acceptance thresholds.
 * R205: large envelopes, sparse query ranges, aggregate budget and large rings.
 * KB r204-prop-clearance-audit.md, r205-release-audit.md; scoped validation.
 */
import assert from 'node:assert/strict';
import {buildPropBuildingClearance} from '../src/planet/propBuildingClearance.ts';
import type {NarcoBuilding} from '../src/world/worldRegistryTypes.ts';
type Point=readonly [number,number];
const lat=17.49,lon=-88.18,my=111132,mx=111320*Math.cos(lat*Math.PI/180);
// Construct source records with no extra projected or collision data.
function building(id:string,p:readonly Point[]):NarcoBuilding {
 return {id,name:'',kind:'yes',height:5,roofShape:'',center:[lat,lon],
  footprint:p.map(([x,z])=>[lat-z/my,lon+x/mx])};
}
function rect(id:string,x:number,z:number,w:number,d:number):NarcoBuilding {
 return building(id,[[x,z],[x+w,z],[x+w,z+d],[x,z+d],[x,z]]);
}
// Exhaustive independent broad phase: inspect every projected source polygon.
// The narrow phase deliberately freezes legacy arithmetic, including short chords.
function oracle(buildings:readonly NarcoBuilding[]){
 const rings=buildings.filter(b=>b.footprint.length>=3).map(b=>({id:b.id,
  p:b.footprint.map(([a,o])=>[(o-lon)*mx,-(a-lat)*my] as const)}));
 return (x:number,z:number,r:number,ignore?:string):boolean=>{
  for(const ring of rings){
   if(ring.id===ignore)continue;
   const p=ring.p;
   // Frozen bounding-box rejection also preserves the original tiny-edge policy.
   if(x+r<Math.min(...p.map(a=>a[0]))||x-r>Math.max(...p.map(a=>a[0]))||
      z+r<Math.min(...p.map(a=>a[1]))||z-r>Math.max(...p.map(a=>a[1])))continue;
   let inside=false;
   for(let i=0,j=p.length-1;i<p.length;j=i++){
    const [ax,az]=p[i],[bx,bz]=p[j];
    if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;
   }
   if(inside)return false;
   for(let i=0;i<p.length;i++){
    const [ax,az]=p[i],[bx,bz]=p[(i+1)%p.length];
    const dx=bx-ax,dz=bz-az,n=dx*dx+dz*dz;
    const t=n<1e-4?0:Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/n));
    const d=n<1e-4?Math.hypot(x-ax,z-az):Math.hypot(x-(ax+t*dx),z-(az+t*dz));
    if(d<=r)return false;
   }
  }
  return true;
 };
}
let seed=0x1937a0ef;
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const records=[rect('duplicate',-65,-65,130,130),rect('duplicate',95,95,10,10),
 building('concave',[[-120,-120],[-70,-120],[-70,-110],[-110,-110],[-110,-70],[-120,-70],[-120,-120]]),
 building('tiny',[[60,60],[60.001,60],[60.001,60.001],[60,60.001],[60,60]]),
 building('short',[[1,1],[2,2]])];
for(let i=0;i<160;i++)records.push(rect('r'+i,rand()*600-300,rand()*600-300,.1+rand()*52,.1+rand()*52));
const query=buildPropBuildingClearance(records,lat,lon,my,mx),ref=oracle(records);
const reverse=buildPropBuildingClearance([...records].reverse(),lat,lon,my,mx);
let checks=0,open=0,blocked=0;
// Query all four sides of exact spatial cell seams, including negative cells.
for(let i=-10;i<=10;i++)for(let j=-10;j<=10;j++)for(const eps of [-1e-8,0,1e-8]){
 const x=i*32+eps,z=j*32-eps,r=(i+j)%2===0?0:5.4;
 const expected=ref(x,z,r,'duplicate');
 assert.equal(query(x,z,r,'duplicate'),expected);assert.equal(reverse(x,z,r,'duplicate'),expected);checks+=2;
}
// Randomized coverage includes broad multi-cell spans, ignored IDs and overlaps.
for(let i=0;i<24000;i++){
 const x=rand()*800-400,z=rand()*800-400,r=i%5===0?rand()*100:i%3===0?0:rand()*7;
 const ignore=i%4===0?'duplicate':i%4===1?'r'+(i%160):undefined;
 const expected=ref(x,z,r,ignore);assert.equal(query(x,z,r,ignore),expected);
 assert.equal(reverse(x,z,r,ignore),expected);checks+=2;if(expected)open++;else blocked++;
}
// A huge finite query used to enumerate effectively unbounded empty cells.
// The new grid intersection must return promptly, and preserve actual blockers.
assert.equal(query(Number.MAX_VALUE,0,0),true);
assert.equal(query(0,0,Number.MAX_VALUE),false);
assert.equal(buildPropBuildingClearance([],lat,lon,my,mx)(0,0,Number.MAX_VALUE),true);
assert.equal(query(1e100,1e100,1e90),true);
assert.equal(query(0,0,0,'duplicate'),ref(0,0,0,'duplicate'));
for(const [x,z,r] of [[NaN,0,0],[0,Infinity,0],[0,0,-1],[0,0,Infinity]])assert.throws(()=>query(x,z,r));
assert.throws(()=>buildPropBuildingClearance([rect('unsafe',1e100,0,1,1)],lat,lon,my,mx));
// Oversized finite envelopes must not expand millions of cell references.
const wide=rect('wide',-50000,-50000,100000,100000);
const sparse=[wide,rect('west',-1000000,-1000000,10,10),rect('east',1000000,1000000,10,10)];
const sparseQuery=buildPropBuildingClearance(sparse,lat,lon,my,mx),sparseRef=oracle(sparse);
let bounded=0;
for(const [x,z,r] of [[0,0,0],[60000,0,100],[50001,0,2],[1000005,1000005,0],[-1000005,-1000005,20],[0,0,2000000],[0,100000,90000]]){
 for(const ignore of [undefined,'wide','east','west']){
  assert.equal(sparseQuery(x,z,r,ignore),sparseRef(x,z,r,ignore));bounded++;
 }
}
// Exceed aggregate reference capacity with individually small enough envelopes.
const crowded=Array.from({length:70},(_,i)=>rect('budget'+i,i*3000,0,1950,1950));
const budgetQuery=buildPropBuildingClearance(crowded,lat,lon,my,mx),budgetRef=oracle(crowded);
for(let i=0;i<crowded.length;i++)for(const r of [0,10]){
 const x=i*3000+500,z=500;
 assert.equal(budgetQuery(x,z,r),budgetRef(x,z,r));bounded++;
 assert.equal(budgetQuery(x,z,r,'budget'+i),budgetRef(x,z,r,'budget'+i));bounded++;
}
// A large valid vertex array must not exceed the JS spread argument limit.
const many=building('many',Array.from({length:150000},(_,i)=>[10*Math.cos(i*2*Math.PI/150000),10*Math.sin(i*2*Math.PI/150000)] as const));
const manyQuery=buildPropBuildingClearance([many],lat,lon,my,mx);
assert.equal(manyQuery(0,0,0),false);assert.equal(manyQuery(20,0,1),true);bounded+=2;
assert.ok(open>0&&blocked>0);
console.log('PROP_CLEARANCE_INDEX_PASS',JSON.stringify({checks,open,blocked,extremeControls:4,invalidControls:5,boundedControls:bounded}));
