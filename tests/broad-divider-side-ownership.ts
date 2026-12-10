/**
 * File: tests/broad-divider-side-ownership.ts — paired width to finite side ownership.
 * Engineering regression; owns temporary source fixtures and side interval records.
 * Depends on pairedCarriagewayDimensions.ts, dividerRoadEdges.ts, dividerSideOwnership.ts,
 * roadBoundaryPlan.ts (indirect), roadCrossingIntervals.ts, localWgs84Metric.ts,
 * chunkCorridorTypes.ts/worldRegistryTypes.ts (types), node:assert/strict and node:fs.
 * Consumer tests/paired-carriageway-paint.ts / scripts/validateGeometry.mjs.
 * Deterministic local metre/WGS84 chart; no source writes, survey or GPU.
 * Contract: actual reciprocal broad peers retain local reservation claims without
 * a positive gap; opposite source directions and local grade/order still required.
 * Explicit positive sidewalk evidence cannot be erased by inferred side assignment.
 * Native witness uses flat, undensified archived source boundaries, not final mesh.
 * Knowledge core-dependencies.md/recording-audit-register.md; CHANGELOG.
 * Status: uncommitted Milestone 1 candidate; full topology, CI and owner tests pending.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {inferCarriagewayDimensionContext} from '../src/planet/pairedCarriagewayDimensions.ts';
import {roadBoundaryChords,projectDividerEdge,pairStationAxis,groupAxis} from '../src/planet/dividerRoadEdges.ts';
import {recordCorroboratedSideClaims,applyDividerEdgeOwnership,type DividerSideClaim} from '../src/planet/dividerSideOwnership.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {ResolvedRoadCorridor} from '../src/planet/chunkCorridorTypes.ts';
import type {NarcoRoad,NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
const lat=17.51,lon=-88.2,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
const coord=(x:number,z:number):[number,number]=>[lat-z/my,lon+x/mx];
const a:NarcoRoad={id:'fixture-broad-a',name:'Fixture route',ref:'F1',highway:'primary',width:7,bridge:false,surface:'concrete',coords:[coord(0,0),coord(60,0)]};
const b:NarcoRoad={...a,id:'fixture-broad-b',coords:[coord(60,6),coord(0,6)]};
/** Attach the same width and peer evidence as topology, but deliberately use
 * undensified source points, flat grade and no junction/landing substitution. */
function resolved(roads:NarcoRoad[],elevation:(r:NarcoRoad)=>number=()=>2,contextRoads=roads):ResolvedRoadCorridor[]{
 const c=inferCarriagewayDimensionContext(contextRoads,lat,lon,my,mx);
 return roads.map(road=>{
  const pts=road.coords.map(([la,lo])=>({e:(lo-lon)*mx,s:(lat-la)*my,lat:la,lon:lo,key:la+':'+lo,y:elevation(road),rawElev:elevation(road),curveDrop:0,overCanal:false}));
  const spans=()=>Array.from({length:pts.length-1},():[number,number][]=>[]);
  const modes=()=>Array.from({length:pts.length-1},()=> 'sidewalk' as const);
  return {road,pts,width:7,halfW:3.5,layerY:0,isFootway:false,pairedSinglePassage:c.singlePassages.has(road.id),legacyPairedWidthPeers:c.legacyPairedPeers?.get(road.id),leftEdgeMode:modes(),rightEdgeMode:modes(),leftSidewalkBreaks:spans(),rightSidewalkBreaks:spans()} as unknown as ResolvedRoadCorridor;
 });
}
/** Use actual canonical facing-edge charts and the exact production claim
 * function. No physical cells are supplied: this is the lost-gap fallback. */
function claims(roads:ResolvedRoadCorridor[]):DividerSideClaim[]{
 const group=roads.map((r,order)=>({r,order})),axis=groupAxis(group),chords=roadBoundaryChords(group,{junctions:new Map(),landings:new Map()}),out:DividerSideClaim[]=[];
 for(let i=0;i<chords.length;i++)for(let j=i+1;j<chords.length;j++){
  const x=chords[i],y=chords[j];if(x.r===y.r)continue;
  const local=pairStationAxis(x,y,axis),u=projectDividerEdge(x,local),v=projectDividerEdge(y,local);
  if(!u||!v||u.kind===v.kind)continue;
  const [l,h]=u.kind==='high'?[u,v]:[v,u];
  recordCorroboratedSideClaims(l,h,local,out);
 }
 return out;
}
const pair=resolved([a,b]),before=JSON.stringify([a,b]);
assert.equal(pair.some(r=>r.pairedSinglePassage),false);
const extra=claims(pair);
assert.equal(extra.length,2,'broad paired touching/overlapping edges require finite nonpedestrian claims');
applyDividerEdgeOwnership(pair,[],extra);
for(const r of pair){
 assert.deepEqual(r.rightEdgeMode,['median']);assert.deepEqual(r.leftEdgeMode,['sidewalk']);
 assert.equal(r.pairedCarriagewayIntervals?.[0].length,1);
}
// Raw-only reversed oneway is supported by broad width evidence; the
// direction consumed by edge claims must use exactly that same contract.
const reversed={...b,coords:[...b.coords].reverse(),sourceTags:{oneway:'-1'}};
const reversedPair=resolved([a,reversed]);const reverseClaims=claims(reversedPair);
assert.equal(reverseClaims.length,2);applyDividerEdgeOwnership(reversedPair,[],reverseClaims);
assert.deepEqual(reversedPair[1].leftEdgeMode,['median']);assert.deepEqual(reversedPair[1].rightEdgeMode,['sidewalk']);
// Admission by ID alone is not enough. A missing reciprocal peer must not
// authorize an inner-side claim, nor may distant or different-grade roads.
// A touching 7m pair also has no positive median area, but does not gain a sidewalk.
const touching=resolved([a,{...b,coords:[coord(60,7),coord(0,7)]}]);
assert.equal(claims(touching).length,2);
const noPeer=resolved([a,b]);noPeer[1].legacyPairedWidthPeers=undefined;assert.equal(claims(noPeer).length,0);
for(const other of [{...b,name:'Unrelated route',ref:'F2'},{...b,oneway:'no'},{...b,coords:[coord(60,30),coord(0,30)]}])assert.equal(claims(resolved([a,other])).length,0);
assert.equal(claims(resolved([a,b],r=>r.id===a.id?2:3)).length,0);
const explicit=resolved([{...a,sidewalkRight:'yes'},b]);applyDividerEdgeOwnership(explicit,[],claims(explicit));
assert.deepEqual(explicit[0].rightEdgeMode,['sidewalk']);assert.deepEqual(explicit[0].rightSidewalkBreaks,[[]]);
assert.ok(explicit[0].pairedCarriagewayIntervals?.[0].length,'pedestrian evidence does not erase paired paint evidence');
assert.deepEqual(explicit[1].rightEdgeMode,['median']);
assert.equal(JSON.stringify([a,b]),before);
// Native residual pair meets at a shared archived junction node; do not
// infer a median through that node. Demonstrate local, ordered peer claims
// in the remaining geometry without claiming all source overlap is illegal.
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const native=pack.bz_r90_c57.roads,ids=['w_553386732','w_962912484'],sources=ids.map(id=>native.find(r=>r.id===id)!);
assert.ok(sources.every(Boolean));assert.deepEqual(sources[0].coords[0],sources[1].coords.at(-1));
const original=JSON.stringify(sources),nativePair=resolved(sources,()=>2,native),nativeClaims=claims(nativePair);
assert.ok(nativeClaims.length>0,'actual broad residual pair must carry finite side claims');
applyDividerEdgeOwnership(nativePair,[],nativeClaims);
const intervals=nativePair.flatMap(r=>r.pairedCarriagewayIntervals??[]).flat();
assert.ok(intervals.length>0&&intervals.every(([u,v])=>u>=0&&v<=1&&v>u));
// The shared endpoint is a merge witness, not evidence for a central strip.
// At that endpoint the two actual centreline coordinates coincide; no
// fallback claim may extend all the way into either source endpoint there.
assert.ok(!(nativePair[0].pairedCarriagewayIntervals?.[0]??[]).some(([u])=>u<1e-8));
assert.ok(!(nativePair[1].pairedCarriagewayIntervals?.at(-1)??[]).some(([,v])=>v>1-1e-8));
assert.equal(JSON.stringify(sources),original);
console.log('Broad side ownership: two synthetic inner-side claims; reverse raw direction, missing peer, grade, identity and explicit sidewalk controls PASS');
console.log('Native shared-node residual pair',ids.join('/'),'node',sources[0].coords[0].join(','),'finite side claims',nativeClaims.length,'normalized intervals',intervals.length);
