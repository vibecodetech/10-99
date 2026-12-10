/**
 * File: tests/channel-bank-grade.ts — independent longitudinal retaining-bank mesh probes.
 * Purpose: catch flat foundations over sloped water and mismatched coping/cut profiles.
 * Responsibilities: measure emitted triangle elevations and finite extents; negative
 * control of former midpoint wall. Non-responsibilities: surveyed stages, hydraulic
 * simulation, actual road clearance/bridge support, GPU or gameplay acceptance.
 * Layer/state: deterministic transient fixture. Dependencies: chunkChannelGeometry.ts,
 * channelBankProfile.ts, meshQuadBuffer.ts, chunkCorridorTypes.ts, node:assert.
 * Consumer: scripts/validateGeometry.mjs. Units: local metres, normalized station.
 * Failure: explicit assertion; no source changes or IO. R35 register and geodesy-physics.md.
 * Status: scoped buffer regression with isolated non-mesh dependencies; native runner pending.
 */
import assert from 'node:assert/strict';
import {emitChannelGeometry} from '../src/planet/chunkChannelGeometry.ts';
import {bankGrade,emitBankPrism} from '../src/planet/channelBankProfile.ts';
import type {ResolvedWaterwaySegment} from '../src/planet/chunkCorridorTypes.ts';
import type {PosNormUvBuf} from '../src/planet/meshQuadBuffer.ts';
import {channelBedAsl,channelWaterAsl} from '../src/world/channelTerrainProfile.ts';

// Independently intersect the emitted triangles with a vertical line. Do not
// use the bank profile or primitive under test to calculate expected heights.
function topAt(buf:PosNormUvBuf,x:number,z:number):number|null{
 let highest:number|null=null;
 for(let i=0;i<buf.pos.length;i+=9){
  const [ax,ay,az,bx,by,bz,cx,cy,cz]=buf.pos.slice(i,i+9);
  const den=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);
  if(Math.abs(den)<1e-12)continue;
  const a=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/den;
  const b=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/den,c=1-a-b;
  if(Math.min(a,b,c)<-1e-9)continue;
  const y=a*ay+b*by+c*cy;
  highest=highest===null?y:Math.max(y,highest);
 }
 return highest;
}
function near(actual:number|null,expected:number,label:string){
 assert.ok(actual!==null&&Math.abs(actual-expected)<1e-8,`${label}: ${actual} expected ${expected}`);
}
const buf=():PosNormUvBuf=>({pos:[],norm:[],uv:[]});
const ctx=()=>({waterBuf:buf(),bankBuf:buf(),coverBuf:buf(),railBuf:buf(),steelRailBuf:buf(),promenadeStrips:[],barriers:[],metersPerLat:110675,metersPerLon:106200,ownsWaterway:()=>true});
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
let probes=0,legacyFailures=0;
// Two channel kinds, both grades, a varying top profile, and a flat control.
for(const kind of ['canal','drain'] as const){
 const depth=channelBedAsl(kind)-channelWaterAsl(kind),width=kind==='drain'?.18:.45;
 for(const [w0,w1,f0,f1] of [[5,15,1.4,1.8],[15,5,1.8,1.4],[5,15,.08,.5],[3,3,.7,.7]]){
  const t0=w0+f0,t1=w1+f1;
  const seg:ResolvedWaterwaySegment={waterwayId:'fixture-grade',kind,a:{e:0,s:0,lat:17,lon:-88,elev:w0},b:{e:20,s:0,lat:17,lon:-88+20/106200,elev:w1},len:20,ux:1,uz:0,nx:0,nz:1,halfW:1,waterY:(w0+w1)/2,bankTopY:(t0+t1)/2,bankTopAsl:(t0+t1)/2,curveDrop:0,crossingBreaks:[[.25,.75]],bankBreaks:{left:[],right:[]},rail:null,inlandRiver:{startWaterY:w0,endWaterY:w1,startAsl:w0,endAsl:w1},bankProfile:{startTopY:t0,endTopY:t1,startTopAsl:t0,endTopAsl:t1}};
  const c=ctx();emitChannelGeometry([seg],c);
  const off=1+width*.45;
  // Sample interior stations on both sides of the opening, plus within it.
  for(const t of [.05,.12,.24,.26,.30,.4,.5,.6,.70,.74,.76,.88,.95]){
   const stage=lerp(w0,w1,t),bed=stage+depth,top=lerp(t0,t1,t);
   near(topAt(c.waterBuf,20*t,0),stage,'water');probes++;
   near(topAt(c.bankBuf,20*t,0),bed,'bed');probes++;
   const inCut=t>.25&&t<.75;
   // Foundation top is the interpolation of two endpoint minima, not a
   // fresh min at each subspan, which would create mismatched interfaces.
   const foundation=lerp(Math.min(t0-.18,w0-.05),Math.min(t1-.18,w1-.05),t);
   for(const side of [-1,1]){
    near(topAt(c.bankBuf,20*t,side*off),inCut?foundation:top+.12,'retaining mesh');probes++;
   }
   if(inCut){
    assert.ok(foundation<=stage-.05+1e-9,'foundation must remain submerged');probes++;
    const oldBottom=Math.min(w0+depth,w1+depth)-.05;
    const oldTop=oldBottom+Math.max(.05,Math.min((t0+t1)/2-.18,(w0+w1)/2-.05)-oldBottom);
    if(oldTop>stage)legacyFailures++;
   }
  }
  // All actual wall vertices must stay within the finite source span.
  for(let i=0;i<c.bankBuf.pos.length;i+=3)assert.ok(c.bankBuf.pos[i]>=-1e-9&&c.bankBuf.pos[i]<=20+1e-9);
  assert.ok(c.bankBuf.pos.every(Number.isFinite));
 }
}
assert.ok(legacyFailures>0,'old flat foundation must fail steep crossing witnesses');
// Endpoint-interface regression: min switches controlling constraint between
// endpoints. The cut must match interpolation of the continuous foundation.
const grade={start:{waterY:5,bedY:4.43,topY:5.08},end:{waterY:15,bedY:14.43,topY:15.5}};
const a=bankGrade(grade,0),b=bankGrade(grade,1);
for(const t of [.1,.3,.5,.7,.9])near(bankGrade(grade,t).lowerTop,lerp(a.lowerTop,b.lowerTop,t),'shared cut interface');
assert.throws(()=>bankGrade(grade,NaN),RangeError);
assert.throws(()=>bankGrade({...grade,start:{waterY:5,bedY:6,topY:7}},0),RangeError);
assert.throws(()=>emitBankPrism(buf(),{x:0,z:0},{x:0,z:0},1,{bottom:0,top:1},{bottom:0,top:1}),RangeError);
console.log('CHANNEL_BANK_GRADE_PASS',JSON.stringify({meshAndSubmergenceProbes:probes,legacyFlatFoundationViolations:legacyFailures,interfaceControls:5,invalidControls:3}));
