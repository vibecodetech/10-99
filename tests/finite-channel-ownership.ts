/**
 * File: tests/finite-channel-ownership.ts — finite bank and wall regression.
 * Engineering fixture; depends on channelCrossingOwnership.ts, chunkChannelGeometry.ts,
 * chunkGeometryUtils.ts, corridor/collision types, node assert and Three.js.
 * Consumer scripts/validateGeometry.mjs; deterministic local metres and WGS84.
 * Tests side-specific clipping, opposite guard preservation, true crossing,
 * finite emitted wall vertices. No survey or deployed visual acceptance.
 * Knowledge recording-audit-register.md; CHANGELOG v0.1.113; candidate.
 */
import assert from 'node:assert/strict';
import {markWaterwayCrossings} from '../src/planet/channelCrossingOwnership.ts';
import {emitChannelGeometry} from '../src/planet/chunkChannelGeometry.ts';
import {createPosNormUvBuf} from '../src/planet/chunkGeometryUtils.ts';
import type {ResolvedWaterwaySegment} from '../src/planet/chunkCorridorTypes.ts';
import type {BarrierSegmentCollider,SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';

const lat=17.5056,lon=-88.1962,my=110675,mx=106200;
const pt=(e:number,s:number)=>({e,s,lat:lat-s/my,lon:lon+e/mx,elev:0});
const make=():ResolvedWaterwaySegment=>({waterwayId:'rw_553113466',kind:'canal',a:pt(0,0),b:pt(0,20),len:20,ux:0,uz:1,nx:-1,nz:0,halfW:1.1,waterY:.04,bankTopY:1.6,bankTopAsl:1.6,curveDrop:0,crossingBreaks:[],bankBreaks:{left:[],right:[]}});
const ctx=()=>({waterBuf:createPosNormUvBuf(),bankBuf:createPosNormUvBuf(),coverBuf:createPosNormUvBuf(),railBuf:createPosNormUvBuf(),promenadeStrips:[] as SurfaceStripCollider[],barriers:[] as BarrierSegmentCollider[],metersPerLat:my,metersPerLon:mx,ownsWaterway:()=>true});
const grid=(w:ResolvedWaterwaySegment)=>new Map([['0_0',[w]],['-1_0',[w]]]);
// A short perpendicular approach stops at one bank. It cannot remove the far guard.
const touch=make();
assert.equal(markWaterwayCrossings(grid(touch),32,8,10,1.4,10,.5,.5),null);
assert.ok(touch.bankBreaks!.left.length>0);
assert.deepEqual(touch.bankBreaks!.right,[]);
assert.deepEqual(touch.crossingBreaks,[]);
const a=ctx();emitChannelGeometry([touch],a);
assert.ok(a.barriers.some(b=>b.lon1<lon&&Math.abs((b.lat1-b.lat2)*my-20)<.001));
// A genuine crossing cuts both banks with finite spans.
const cross=make();assert.equal(markWaterwayCrossings(grid(cross),32,8,10,-8,10,1,1),cross);
assert.ok(cross.bankBreaks!.left.length&&cross.bankBreaks!.right.length);
const b=ctx();emitChannelGeometry([cross],b);
assert.ok(b.barriers.length>=4);
// Independent coordinate bound: no concrete wall may project past its source
// segment at either end, unlike the deleted +.16/+ .08 metre box extensions.
const plain=ctx();emitChannelGeometry([make()],plain);
for(let i=2;i<plain.bankBuf.pos.length;i+=3)assert.ok(plain.bankBuf.pos[i]>=-1e-6&&plain.bankBuf.pos[i]<=20+1e-6);
assert.equal(plain.barriers.length,2);
console.log('Finite bank-specific clearance and exact concrete end bounds');
