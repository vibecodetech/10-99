/**
 * tests/canal-bank-cut-face.ts — R240 recovered L3 channel section regression.
 * Node assert, ./browser/zietown_segments.json, ../src/planet/chunkChannelGeometry.ts,
 * chunkCorridorTypes.ts, canalBankCutFace.ts, meshQuadBuffer.ts. Registered
 * by scripts/validateGeometry.mjs. Local east/up/south metres, disposable
 * fixtures. Deterministic, throws on missing face, incorrect normal, overlap
 * or invented support. No GPU claim. artifacts/r241-waterway-junction-audit.md.
 */
import assert from 'node:assert/strict';
import parts from './browser/zietown_segments.json' with {type:'json'};
import {emitChannelGeometry} from '../src/planet/chunkChannelGeometry.ts';
import {emitCanalBankCutFace} from '../src/planet/canalBankCutFace.ts';
import type {ResolvedWaterwaySegment} from '../src/planet/chunkCorridorTypes.ts';
import type {PosNormUvBuf} from '../src/planet/meshQuadBuffer.ts';

const buf=():PosNormUvBuf=>({pos:[],norm:[],uv:[]});
const source=(parts as unknown as ResolvedWaterwaySegment[])[2];
const grade={start:{waterY:0,bedY:-1,topY:1},end:{waterY:0,bedY:-1,topY:2}};
// A diagonal wet edge may have a longitudinal miter. Verify each side
// using a straight reference segment and asymmetric cuts.
for(const side of [-1,1]){
 const cuts:[number,number][]=[[.1,.55],[.5,.95]];
 const opposite:[number,number][]=[[.2,.3]];
 const s:ResolvedWaterwaySegment={...source,a:{...source.a,e:0,s:0},b:{...source.b,e:10,s:0},
  ux:1,uz:0,nx:0,nz:1,len:10,halfW:2,crossingBreaks:[[.6,.8]],
  bankBreaks:side===1?{right:cuts,left:opposite}:{left:cuts,right:opposite}};
 const f=buf();
 emitCanalBankCutFace(f,s,side,grade,0,2,.1,2);
 // Three intervals, each exactly one vertical quad and no horizontal lid.
 assert.equal(f.pos.length,54);
 for(const [j,[lo,hi]] of [[.1,.2],[.3,.6],[.8,.95]].entries()){
  const stations:number[]=[];
  for(let i=j*18;i<(j+1)*18;i+=3){
   const t=f.pos[i]/10;
   stations.push(t);
   assert.ok(Math.abs(f.pos[i+2]-side*1.976)<1e-9);
   assert.ok(f.pos[i+1]===-.05||Math.abs(f.pos[i+1]-1-t)<1e-9);
   assert.ok(f.norm[i+2]*side<-.999);
  }
  assert.ok(Math.abs(Math.min(...stations)-lo)<1e-9&&Math.abs(Math.max(...stations)-hi)<1e-9);
 }
 // An uninterrupted cut must instead meet the shared miter at the endpoint.
 const full=buf();
 emitCanalBankCutFace(full,{...s,crossingBreaks:[],bankBreaks:side===1?
  {left:[],right:[[0,1]]}:{left:[[0,1]],right:[]}},side,grade,0,2,.1,2);
 assert.equal(full.pos.length,18);
 assert.ok(full.pos.some((v,i)=>i%3===0&&v===10+side*.1&&full.pos[i+2]===side*2));
 // No lining at common cuts or other channel types.
 for(const seg of [{...s,bankBreaks:{left:cuts,right:cuts}},{...s,kind:'river' as const},{...s,kind:'drain' as const}]){
  const empty=buf();emitCanalBankCutFace(empty,seg,side,grade,0,2,0,2);assert.equal(empty.pos.length,0);
 }
 // R241: even a one-sided road reservation must not reclose an open-water junction.
 const wet=buf();
 emitCanalBankCutFace(wet,{...s,waterwayJunctionBreaks:{left:[[0,1]],right:[[0,1]],endOpen:true}},side,grade,0,2,0,2);
 assert.equal(wet.pos.length,0);
}
// Reconstruct the annotated road reservation through the real buffer owner.
const ctx={waterBuf:buf(),bankBuf:buf(),coverBuf:buf(),railBuf:buf(),promenadeStrips:[],barriers:[],
 metersPerLat:111132,metersPerLon:106200,ownsWaterway:()=>true};
emitChannelGeometry([source],ctx);
assert.equal(ctx.barriers.length,0);
const {pos,norm}=ctx.bankBuf;
let matches=0;
for(let i=0;i<pos.length;i+=3){
 // Foundation, two upper wall faces and the lining share the inner offset.
 const d=(pos[i]-source.a.e)*source.nx+(pos[i+2]-source.a.s)*source.nz;
 if(Math.abs(d-(source.halfW-.024))<1e-7&&norm[i]*source.nx+norm[i+2]*source.nz<-.999)matches++;
}
assert.equal(matches,24);
// At each cut, require matching concrete end and lining vertices at top
// and foundation height in the actual triangle stream.
for(const t of [.10740645072967787,.9859681693435027]){
 const heights=new Map<number,number>();
 for(let i=0;i<pos.length;i+=3){
  const x=source.a.e+t*(source.b.e-source.a.e)+source.nx*1.776;
  const z=source.a.s+t*(source.b.s-source.a.s)+source.nz*1.776;
  if(Math.hypot(pos[i]-x,pos[i+2]-z)<1e-8)heights.set(pos[i+1],(heights.get(pos[i+1])??0)+1);
 }
 assert.equal(heights.size,2);
 assert.ok([...heights.values()].every(n=>n>=3));
}
console.log('PASS both sides, shared cuts, crossing subtraction, inner wall offset, actual merged Zietown face');
