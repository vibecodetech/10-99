/**
 * tests/canal-bank-seams.ts — R233 CPU seam and quantization regression.
 * scripts/validateGeometry.mjs runs this deterministic test. No exports, IO,
 * R235 adds rail-independent parallel pavement and emitted coping controls.
 * GPU or persistent state. Reads node:assert/strict and ../src/planet/
 * {chunkChannelGeometry,chunkCorridorTypes,channelBankSections,canalMaskSections,
 * localTerrainFrame,canalBridgeSupports,worldCollisionSystem}.ts. Local east/south metres and WGS84. Assertions fail
 * on dry opening loss, fold, mesh disagreement or missing coverage. Pixel
 * centres approximate rasterization. See r233-audit.md, CHANGELOG.md. Implemented.
 * R237 integration and dependencies in artifacts/r237-audit.md and CHANGELOG.md.
 */
import {WorldCollisionSystem,type SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
import {planCanalBridgeSupports} from '../src/planet/canalBridgeSupports.ts';
import assert from 'node:assert/strict';
import {emitChannelGeometry} from '../src/planet/chunkChannelGeometry.ts';
import type {ResolvedWaterwaySegment as Segment} from '../src/planet/chunkCorridorTypes.ts';
import {corridorBankRoadBreaks} from '../src/planet/channelRoadClearance.ts';
import {planBankSections} from '../src/planet/channelBankSections.ts';
import {canalMaskSections} from '../src/planet/canalMaskSections.ts';
import {LocalTerrainFrame} from '../src/planet/localTerrainFrame.ts';

// A 3:4 turn gives an independently known offset-line intersection.
const frame=new LocalTerrainFrame(17.5,-88.2);
function pt(e:number,s:number){
 const g=frame.coordinate(e,s);
 return {e,s,lat:g.latDeg,lon:g.lonDeg,elev:0};
}
const a:Segment={waterwayId:'axis',kind:'canal',a:pt(0,0),b:pt(20,0),
 len:20,ux:1,uz:0,nx:0,nz:1,halfW:2,waterY:.04,curveDrop:0,
 bankTopY:1.5,bankTopAsl:1.5,crossingBreaks:[]};
const b:Segment={...a,a:a.b,b:pt(36,12),ux:.8,uz:.6,nx:-.6,nz:.8};
const buf=()=>({pos:[] as number[],norm:[] as number[],uv:[] as number[]});
const bankBuf=buf();
emitChannelGeometry([a,b],{waterBuf:buf(),bankBuf,coverBuf:buf(),railBuf:buf(),promenadeStrips:[],
 barriers:[],metersPerLat:110675,metersPerLon:106200,ownsWaterway:()=>true});
const middle=bankBuf.pos.length/2;
let corners=0;
// Verify both incident meshes independently, including the coping overhang.
for(const side of [-1,1])for(const sign of [-1,1])for(const cap of [false,true]){
 const z=side*(2+.45*.48)+sign*(cap?.31:.24),x=20-z/3,y=cap?1.62:1.5;
 for(const start of [0,middle]){
  let error=Infinity;
  for(let i=start;i<start+middle;i+=3){
   const p=bankBuf.pos;
   error=Math.min(error,Math.hypot(p[i]-x,p[i+1]-y,p[i+2]-z));
  }
  assert.ok(error<1e-8,'Unmatched bank corner '+error);
  corners++;
 }
}
assert.ok(bankBuf.norm.every(Number.isFinite));
const cut={...a,bankBreaks:{left:[],right:[[.4,.6] as [number,number]]}};
const rings=[...canalMaskSections([cut],frame)];
// Independent even/odd point test against the polygons submitted to canvas.
function masked(x:number,z:number){
 return rings.some(r=>{
  let inside=false;
  for(let i=0;i<r.length;i++){
   const [u,v]=r[i],[s,t]=r[(i+1)%r.length];
   if((v>z)!==(t>z)&&x<u+(z-v)*(s-u)/(t-v))inside=!inside;
  }
  return inside;
 });
}
assert.ok(!masked(10,2.1)&&masked(10,-2.1)&&masked(10,1.99));
assert.ok(!masked(-.01,0)&&!masked(20.01,0));
let oldLeaks=0,checks=0;
// Worst signed pixel displacement over every rotation of a half-texel diagonal.
for(let angle=0;angle<360;angle++){
 const delta=Math.SQRT2*310/2048*Math.cos(angle*Math.PI/180);
 for(const side of [-1,1]){
  const wet=side*(2-.05*.48)+delta,dry=side*(2+.95*.48)+delta;
  if(Math.abs(wet)>2)oldLeaks++;
  assert.ok(masked(5,wet)&&!masked(5,dry));
  checks++;
 }
}
assert.ok(oldLeaks>0);
// A very short wall remnant before a cut cannot host either end of a miter.
const stub:Segment={...a,crossingBreaks:[[.1,.99]]};
const plans=planBankSections([stub,b]);
assert.ok(!plans.get(stub)?.end&&!plans.get(b)?.start);
assert.deepEqual(planBankSections([b,a]).get(a),planBankSections([a,b]).get(a));
// Register a real coping surface. Require a hit on each bank and no
// synthetic surface across a road cut or in the water.
const strips:SurfaceStripCollider[]=[];
emitChannelGeometry([cut],{waterBuf:buf(),bankBuf:buf(),coverBuf:buf(),railBuf:buf(),promenadeStrips:strips,
 barriers:[],metersPerLat:110675,metersPerLon:106200,ownsWaterway:()=>true});
assert.equal(strips.length,3);
const sys=new WorldCollisionSystem();
sys.registerChunk({chunkId:'coping',minLat:17.49,maxLat:17.51,minLon:-88.21,maxLon:-88.19,
 strips,disks:[],buildings:[],barriers:[],culvertCount:0});
for(const [x,z,expected] of [[5,2.216,true],[10,-2.216,true],[10,2.216,false],[10,0,false]] as const){
 const lat=a.a.lat-z/110675,lon=a.a.lon+x/106200;
 const hit=sys.querySurface(lat,lon,1.62,-2);
 assert.equal(hit.hasCollider,expected);
 if(expected)assert.ok(Math.abs(hit.elevM-1.62)<.001);
 assert.ok(!sys.querySpawnSurface(lat,lon,-2).hasCollider);
}
// A 6.5 m straight crossing formerly received 2.2 m deep seats and two
// centre columns. Preserve the existing planner for shorter or special spans.
const deck=[pt(10,-3.25),pt(10,3.25)];
const support=planCanalBridgeSupports(deck,8,[a]);
assert.ok(support&&support.clearOpeningM>=5.2);
assert.equal(support.abutments.length,2);
// Skewed bearing corners must leave a clear channel axis. Extremely
// broad skewed decks have no admissible seat under this policy.
const skew=[pt(7,-3.25),pt(13,3.25)];
const skewPlan=planCanalBridgeSupports(skew,6,[a]);
assert.ok(skewPlan);
for(const seat of skewPlan.abutments){
 const penetration=(seat.depthM*6.5+seat.widthM*3)/Math.hypot(6,6.5);
 assert.ok(penetration<=.75*3.25+1e-9);
}
assert.equal(planCanalBridgeSupports(skew,20,[a]),null);
for(const channels of [[],[a,a],[{...a,kind:'river' as const}],[b]])
 assert.equal(planCanalBridgeSupports(deck,8,channels),null);
for(const ends of [[pt(10,-2),pt(10,2)],[pt(10,-8),pt(10,8)],[...deck,pt(12,2)],[pt(10,-1),pt(10,6)]])
 assert.equal(planCanalBridgeSupports(ends,8,[a]),null);
// R235: parallel pavement at z=±6 m is clear of both finite walls.
// Old generic 4.85 m clearance removed both upper spans for rail:null.
const bare:Segment={...a,rail:null,bankBreaks:{left:[],right:[]}};
for(const side of ['left','right'] as const){
 const z=side==='left'?-6:6;
 bare.bankBreaks![side].push(...corridorBankRoadBreaks(0,z,20,z,4.85,3,bare,side));
 assert.deepEqual(bare.bankBreaks![side],[]);
 // Actual pavement overlap is not exempt from the structural clearance rule.
 const nearZ=side==='left'?-5:5;
 assert.ok(corridorBankRoadBreaks(0,nearZ,20,nearZ,4.85,3,bare,side).length);
}
const restored:SurfaceStripCollider[]=[];
emitChannelGeometry([bare],{waterBuf:buf(),bankBuf:buf(),coverBuf:buf(),railBuf:buf(),promenadeStrips:restored,
 barriers:[],metersPerLat:110675,metersPerLon:106200,ownsWaterway:()=>true});
assert.equal(restored.length,2);
console.log('CANAL_BANK_SEAMS_PASS',JSON.stringify({corners,checks,oldLeaks}));
