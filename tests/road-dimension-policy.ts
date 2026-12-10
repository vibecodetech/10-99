/**
 * File: tests/road-dimension-policy.ts — shared road/deck dimensions and bank ownership.
 * Engineering regression; synthetic local metre fixtures; no source writes.
 * Depends on node:assert/strict, roadDimensionPolicy.ts, chunkCorridorTypes.ts,
 * chunkBridgeBuilder.ts, chunkGeometryUtils.ts, channelRoadClearance.ts,
 * chunkChannelGeometry.ts, waterwayRailPolicy.ts, registry/collider types.
 * Consumer scripts/validateGeometry.mjs. WGS84 degrees, metres ASL.
 * Invariants: same width for generic vehicle road/deck, tagged widths win,
 * named section retained, invalid evidence fails, bank cuts preserve other bank.
 * No survey, deployed browser or owner acceptance. CHANGELOG v0.1.32; CI pending.
 */
import assert from 'node:assert/strict';
import {resolveRoadDimensions,getEffectiveRoadWidth} from '../src/planet/roadDimensionPolicy.ts';
import {getEffectiveRoadWidth as topologyWidth} from '../src/planet/chunkCorridorTypes.ts';
import {buildContinuousBridge} from '../src/planet/chunkBridgeBuilder.ts';
import {createPosNormUvBuf} from '../src/planet/chunkGeometryUtils.ts';
import {corridorBankRoadBreaks} from '../src/planet/channelRoadClearance.ts';
import {emitChannelGeometry} from '../src/planet/chunkChannelGeometry.ts';
import {resolveWaterwayRail} from '../src/world/waterwayRailPolicy.ts';
import type {NarcoRoad} from '../src/world/worldRegistryTypes.ts';
import type {ResolvedWaterwaySegment} from '../src/planet/chunkCorridorTypes.ts';
import type {BarrierSegmentCollider,SurfaceStripCollider} from '../src/planet/worldCollisionSystem.ts';
const lat=17.5,lon=-88.2,my=111132,mx=106100;
const source:NarcoRoad={id:'fixture',name:'Fixture',ref:'',highway:'primary',width:5,bridge:false,surface:'asphalt',coords:[[lat,lon],[lat-20/my,lon]]};
for(const highway of ['primary','secondary','tertiary','residential','service']){
 const road={...source,highway},bridge={...road,bridge:true};
 assert.equal(topologyWidth(road),getEffectiveRoadWidth(bridge));
 assert.equal(resolveRoadDimensions(bridge).basis,'legacy-estimate');
 const ctx={asphalt:createPosNormUvBuf(),bridgeWalkways:createPosNormUvBuf(),concrete:createPosNormUvBuf(),steel:createPosNormUvBuf(),laneWhite:createPosNormUvBuf(),walkableBridges:[],strips:[] as SurfaceStripCollider[],barriers:[] as BarrierSegmentCollider[],metersPerLat:my,metersPerLon:mx,toLocal:(la:number,lo:number)=>({east:(lo-lon)*mx,south:-(la-lat)*my,elev:1.4,rawElev:1.4,curveDrop:0})};
 buildContinuousBridge(bridge,ctx);
 const decks=ctx.strips.filter(s=>s.kind==='bridge');assert.ok(decks.length);
 assert.ok(decks.every(s=>s.roadWidthM===topologyWidth(road)&&s.halfWidthM===topologyWidth(road)/2));
}
const explicit={...source,width:3.8,widthEvidence:{source:'osm_width',value:'3.8'} as const};
assert.equal(getEffectiveRoadWidth({...explicit,bridge:true}),3.8);
assert.throws(()=>getEffectiveRoadWidth({...explicit,width:NaN}));
assert.equal(getEffectiveRoadWidth({...source,id:'w_29371236',bridge:true}),5.6);
assert.equal(getEffectiveRoadWidth({...source,highway:'footway',bridge:true,width:2}),2);
// The physical bank cut belongs to the road-facing bank only.
const p=(e:number,s:number)=>({e,s,lat:lat-s/my,lon:lon+e/mx,elev:0});
const rail=resolveWaterwayRail({id:'fixture',kind:'canal',railEvidence:{side:'both',finish:'yellow',source:'synthetic'}});assert.ok(rail);
const w:ResolvedWaterwaySegment={waterwayId:'fixture',kind:'canal',a:p(0,0),b:p(0,10),len:10,ux:0,uz:1,nx:-1,nz:0,halfW:1,waterY:0,bankTopY:1,bankTopAsl:1,curveDrop:0,crossingBreaks:[],rail};
const left=corridorBankRoadBreaks(4,0,4,10,5.35,3.5,w,'left');
const right=corridorBankRoadBreaks(4,0,4,10,5.35,3.5,w,'right');
assert.ok(left.length);assert.deepEqual(right,[]);
const ctx={waterBuf:createPosNormUvBuf(),bankBuf:createPosNormUvBuf(),coverBuf:createPosNormUvBuf(),railBuf:createPosNormUvBuf(),promenadeStrips:[] as SurfaceStripCollider[],barriers:[] as BarrierSegmentCollider[],metersPerLat:my,metersPerLon:mx,ownsWaterway:()=>true};
emitChannelGeometry([{...w,bankBreaks:{left,right}}],ctx);
assert.equal(ctx.barriers.length,1);assert.ok(ctx.barriers[0].lon1<lon);
console.log('Shared road and bridge width, evidence precedence and opposite-bank protection PASS');
