/**
 * File: tests/waterway-rail-policy.ts — ID-independent observed bank rail regression.
 * Engineering layer; synthetic WGS84/local metre fixtures; no IO/source mutation.
 * Depends on node:assert/strict, three, waterwayRailPolicy.ts, chunkChannelGeometry.ts,
 * channelRoadClearance.ts, chunkGeometryUtils.ts, worldCollisionSystem.ts and types.
 * Consumer scripts/validateGeometry.mjs. No actual waterway survey or owner acceptance.
 * Invariants: evidence drives both sides/one side, material, crossing cuts and
 * finite collision; missing evidence produces neither rail nor phantom barrier.
 * Knowledge unified-construction.md; CHANGELOG v0.1.31. CI pending.
 */
import assert from 'node:assert/strict';
import {resolveWaterwayRail} from '../src/world/waterwayRailPolicy.ts';
import {emitChannelGeometry} from '../src/planet/chunkChannelGeometry.ts';
import {corridorBankRoadBreaks} from '../src/planet/channelRoadClearance.ts';
import {createPosNormUvBuf} from '../src/planet/chunkGeometryUtils.ts';
import type {ResolvedWaterwaySegment} from '../src/planet/chunkCorridorTypes.ts';
import type {BarrierSegmentCollider,SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
const lat=17.5,lon=-88.2,my=111132,mx=106100;
const point=(e:number,s:number)=>({e,s,lat:lat-s/my,lon:lon+e/mx,elev:0});
const source={id:'arbitrary-observed-id',kind:'canal',railEvidence:{side:'both',finish:'steel',source:'synthetic evidence',heightM:1.1,postSpacingM:2} as const};
const rail=resolveWaterwayRail(source);assert.ok(rail);
assert.equal(resolveWaterwayRail({id:'unknown',kind:'canal'}),null);
assert.equal(resolveWaterwayRail({...source,railEvidence:{...source.railEvidence,side:'left'}})?.side,'left');
assert.throws(()=>resolveWaterwayRail({...source,railEvidence:{...source.railEvidence,heightM:NaN}}));
const w:ResolvedWaterwaySegment={waterwayId:source.id,kind:'canal',a:point(0,0),b:point(0,10),len:10,ux:0,uz:1,nx:-1,nz:0,halfW:1,waterY:0,bankTopY:1,bankTopAsl:1,curveDrop:0,crossingBreaks:[[.4,.6]],rail};
const ctx=()=>({waterBuf:createPosNormUvBuf(),bankBuf:createPosNormUvBuf(),coverBuf:createPosNormUvBuf(),railBuf:createPosNormUvBuf(),steelRailBuf:createPosNormUvBuf(),
 promenadeStrips:[] as SurfaceStripCollider[],barriers:[] as BarrierSegmentCollider[],metersPerLat:my,metersPerLon:mx,ownsWaterway:()=>true});
const c=ctx();emitChannelGeometry([w],c);assert.equal(c.barriers.length,4);assert.ok(c.steelRailBuf.pos.length);assert.equal(c.railBuf.pos.length,0);
assert.ok(Math.abs(Math.max(...c.steelRailBuf.pos.filter((_,i)=>i%3===1))-2.22)<1e-8);
for(const bar of c.barriers){
 assert.ok(Math.abs(bar.topElevM-2.22)<1e-8);
 const z1=(lat-bar.lat1)*my,z2=(lat-bar.lat2)*my;assert.ok(Math.max(z1,z2)<=4.000001||Math.min(z1,z2)>=5.999999);
}
const one=ctx();emitChannelGeometry([{...w,rail:{...rail,side:'left',finish:'yellow'}}],one);
assert.equal(one.barriers.length,2);assert.ok(one.barriers.every(b=>b.lon1>lon));assert.ok(one.railBuf.pos.length);assert.equal(one.steelRailBuf.pos.length,0);
const none=ctx();emitChannelGeometry([{...w,rail:null}],none);assert.equal(none.barriers.length,0);assert.equal(none.railBuf.pos.length+none.steelRailBuf.pos.length,0);
assert.deepEqual(corridorBankRoadBreaks(5.3,0,5.3,10,5.35,3.5,w),[]);
assert.ok(corridorBankRoadBreaks(-5,5,5,5,2,1.5,w).length);
console.log('ID-independent waterway rail evidence, material, sides, physical height and crossing clearance PASS');
