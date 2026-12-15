/**
 * tests/channel-ribbon-joins.ts — R231 CPU regression for open canal bends.
 * Reads ../src/planet/{chunkChannelGeometry,channelRibbonJoins,chunkCorridorTypes}.ts
 * and node:assert. No exports, IO, persistent state or GPU. Owns local mesh
 * buffers in metres. Deterministic assertions on emitted endpoints, ambiguity
 * and folding. No wall, terminal or survey claim. scripts/validateGeometry.mjs,
 * r231-audit.md and CHANGELOG.md. Implemented.
 */
import assert from 'node:assert/strict';
import {emitChannelGeometry} from '../src/planet/chunkChannelGeometry.ts';
import {planChannelRibbonJoins} from '../src/planet/channelRibbonJoins.ts';
import type {ResolvedWaterwaySegment as Segment} from '../src/planet/chunkCorridorTypes.ts';

// Unequal midpoint drops expose a vertical crack even for equal mapped stages.
const point=(e:number,s:number)=>({e,s,lat:17-s/110675,lon:-88+e/106200,elev:0});
const a:Segment={waterwayId:'fixture',kind:'canal',a:point(0,0),b:point(20,0),
 len:20,ux:1,uz:0,nx:0,nz:1,halfW:2,waterY:.03,curveDrop:.01,
 bankTopY:1.5,bankTopAsl:1.51,crossingBreaks:[]};
const b:Segment={...a,a:a.b,b:point(36,12),ux:.8,uz:.6,nx:-.6,nz:.8,waterY:.02,curveDrop:.02};
const buf=()=>({pos:[] as number[],norm:[] as number[],uv:[] as number[]});
const waterBuf=buf(),bankBuf=buf();
emitChannelGeometry([a,b],{waterBuf,bankBuf,coverBuf:buf(),railBuf:buf(),promenadeStrips:[],
 barriers:[],metersPerLat:110675,metersPerLon:106200,ownsWaterway:()=>true});
// Both corners are bit-identical between emitted quads including up coordinate.
const p=waterBuf.pos;
assert.equal(p.length,36);
assert.deepEqual(p.slice(6,9),p.slice(21,24));
assert.deepEqual(p.slice(15,18),p.slice(18,21));
assert.ok(Math.abs(p[6]-(20-2/3))<1e-8&&p[8]===2&&p[7]>.039);
assert.ok(waterBuf.norm.every((n,i)=>i%3!==1||n>.99));
// The floor under the water must terminate at the same horizontal locations.
for(const j of [6,15]){
 const matches=bankBuf.pos.filter((x,i)=>i%3===0&&x===p[j]&&bankBuf.pos[i+2]===p[j+2]&&bankBuf.pos[i+1]<-1);
 assert.ok(matches.length>=2);
}
// No registration-order dependency or invented connections across discontinuities.
assert.deepEqual(planChannelRibbonJoins([b,a]).get(a),planChannelRibbonJoins([a,b]).get(a));
for(const other of [{...b,waterwayId:'other'},{...b,waterY:1},{...b,halfW:3},
 {...b,len:.5,b:point(20.4,.3)},{...b,a:point(20.01,0)}]){
 assert.equal(planChannelRibbonJoins([a,other]).size,0);
}
assert.equal(planChannelRibbonJoins([a,b,{...b}]).size,0);
console.log('Channel bend water and floor seams, winding and negative controls PASS');
