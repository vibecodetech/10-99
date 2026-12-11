/**
 * File: tests/global-land-mask-precision.ts — native coastline query controls.
 * L2 regression only; owns synthetic closed-ring fixtures and an exhaustive
 * oracle, not production geography or renderer. Depends on node:assert/strict
 * and src/geospatial/globalLandMaskQuery.ts; consumer tests/global-land-mask.ts.
 * WGS84 degrees, binary64, deterministic seed, no IO or world mutations.
 * Explicit failures propagate; no surveyed-distance or browser claim.
 * KB 10-99/knowledge/project_engineering_reference/artifacts/r179-land-query-audit.md.
 * CHANGELOG v0.1.141-alpha baseline; status uncommitted R179.
 */
import assert from 'node:assert/strict';
import {queryGlobalLandMask, type GlobalLandMaskIndex} from '../src/geospatial/globalLandMaskQuery.ts';
type Point = readonly [number,number];
type Ring = readonly Point[];
const rect=(a:number,b:number,c:number,d:number):Ring=>[[a,b],[c,b],[c,d],[a,d],[a,b]];
const rings:Ring[]=[rect(-1.5,-1.5,0,1.5),rect(179.5,10,180,11.5),rect(-180,-11.5,-179.5,-10),rect(12,89.99999999995,13,90)];
// Place nonoverlapping islands around a dense query neighborhood to exercise
// nearest-cell pruning while retaining clear, independently known boundaries.
for(let row=-2;row<=2;row++)for(let col=-2;col<=2;col++)for(let k=0;k<16;k++){
 const x=30+col*2+.04+(k%4)*.45,y=30+row*2+.04+Math.floor(k/4)*.45;
 rings.push(rect(x,y,x+.21,y+.21));
}
/** Independent full ray parity for the nonoverlapping synthetic polygons. */
function parity(x:number,y:number):boolean{
 let inside=false;
 for(const ring of rings)for(let i=1;i<ring.length;i++){
  const [a,b]=ring[i-1],[c,d]=ring[i];
  if((b>y)!==(d>y)&&a+(c-a)*(y-b)/(d-b)>x)inside=!inside;
 }
 return inside;
}
/** Create a synthetic CSR index; brute force cell centres establish parity. */
function fixture():GlobalLandMaskIndex{
 const vertices:number[]=[],offsets=[0],edges:number[]=[],cells:number[][]=Array.from({length:16200},()=>[]);
 const column=(x:number)=>Math.max(0,Math.min(179,Math.floor((x+180)/2)));
 const row=(y:number)=>Math.max(0,Math.min(89,Math.floor((y+90)/2)));
 for(const ring of rings){
  const start=vertices.length/2;for(const p of ring)vertices.push(...p);
  for(let i=1;i<ring.length;i++){
   const [a,b]=ring[i-1],[c,d]=ring[i];
   for(let yy=row(Math.min(b,d));yy<=row(Math.max(b,d));yy++)for(let xx=column(Math.min(a,c));xx<=column(Math.max(a,c));xx++)cells[yy*180+xx].push(start+i-1);
  }
 }
 let inside='';
 for(let i=0;i<cells.length;i++){
  inside+=parity(-179+(i%180)*2,-89+Math.floor(i/180)*2)?'1':'0';
  for(const edge of cells[i])edges.push(edge);offsets.push(edges.length);
 }
 return {vertices,offsets,edges,inside};
}
/** Exhaustive angular-distance oracle: no index or spatial pruning. */
function distance(x:number,y:number):number{
 let best=4;
 for(const ring of rings)for(let i=1;i<ring.length;i++){
  const [a,b]=ring[i-1],[c,d]=ring[i];
  if((a===c&&Math.abs(a)===180)||(Math.abs(b)>89.999999&&Math.abs(d)>89.999999))continue;
  const vx=c-a,vy=d-b;
  for(const shift of [-360,0,360]){
   const px=x+shift-a,py=y-b;
   const u=Math.max(0,Math.min(1,(px*vx+py*vy)/(vx*vx+vy*vy)));
   best=Math.min(best,Math.hypot(px-u*vx,py-u*vy));
  }
 }
 return best;
}
const index=fixture();
let checks=0;const failures:string[]=[];
function check(name:string,run:()=>void){checks++;try{run();}catch(e){failures.push(name+': '+String(e));}}
// Binary64 witnesses: the old shifted modulo moved the west point to zero,
// wrapped a representable east-side point across the seam and clamped near-pole land.
for(const [name,x,y,expected] of [
 ['Greenwich west',-1e-14,.2,true],['Greenwich east',1e-14,.2,false],
 ['east dateline interior',179.99999999999997,10.5,true],
 ['west dateline interior',-179.99999999999997,-10.5,true],
 ['near north pole',12.5,89.99999999998,true],
] as const)check(name,()=>{assert.equal(parity(x,y),expected);assert.equal(queryGlobalLandMask(index,y,x).isLand,expected);});
// Check an independent nonindexed distance oracle across random and clustered
// samples, seam-adjacent points and both sides of the dense synthetic coast.
let seed=0x179;
const next=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
for(let i=0;i<1200;i++){
 const x=i<600?25+next()*12:-179.9+next()*359.8,y=i<600?25+next()*12:-89.9+next()*179.8;
 check('oracle '+i,()=>{
  const result=queryGlobalLandMask(index,y,x);
  assert.equal(result.isLand,parity(x,y));
  assert.ok(Math.abs(Math.abs(result.signedDistDeg)-distance(x,y))<1e-11);
 });
}
for(const y of [-80,0,65,90])check('canonical seam '+y,()=>assert.deepEqual(queryGlobalLandMask(index,y,-180),queryGlobalLandMask(index,y,180)));
for(const lon of [-720,-360,360,720])check('period '+lon,()=>assert.deepEqual(queryGlobalLandMask(index,0,lon),queryGlobalLandMask(index,0,0)));
for(const [y,x] of [[NaN,0],[0,Infinity],[91,0],[-91,0]])check('reject invalid',()=>assert.throws(()=>queryGlobalLandMask(index,y,x),RangeError));
// Count actual CSR edge accesses on a near-coast query, independent of elapsed
// time, hardware and JIT warmup. The new order must visit fewer than 500.
let visits=0;
const counted=new Proxy(index.edges as readonly number[],{get(target,key,receiver){if(typeof key==='string'&&/^\d+$/.test(key))visits++;return Reflect.get(target,key,receiver);}});
check('near-coast edge work',()=>{queryGlobalLandMask({...index,edges:counted},30.1,30.1);assert.ok(visits<500,`edge reads ${visits}`);});
console.log(JSON.stringify({suite:'R179 global land query',checks,failures:failures.length,edgeReads:visits,examples:failures.slice(0,10)}));
assert.deepEqual(failures,[]);
