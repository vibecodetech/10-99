/**
 * File: tests/divider-peer-grouping.ts — reciprocal source identity to actual cells.
 * Engineering regression; temporary local-metre fixtures and archived identity subset.
 * Depends on pairedCarriagewayDimensions.ts, dividerRoadEdges.ts, dividerEdgeCells.ts,
 * dividerSideOwnership.ts, roadDimensionPolicy.ts, localWgs84Metric.ts, node assert/fs;
 * ResolvedRoadCorridor and NarcoRoad types. Consumer tests/paired-carriageway-paint.ts.
 * Contract: missing name on a mutually corroborated ref peer must not erase
 * actual median cells or side claims; preserve existing groups, finite contact,
 * unrelated/one-sided peer rejection and width/grade protections. No new survey,
 * source writes, topology sampling, mesh, collision or browser acceptance.
 * Local WGS84 metric, flat undensified source charts; deterministic.
 * Consumer validation registry: scripts/validateGeometry.mjs.
 * Knowledge core-dependencies.md, recording-audit-register.md; CHANGELOG.
 * Status: uncommitted M1 candidate; complete integration pending.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {inferCarriagewayDimensionContext} from '../src/planet/pairedCarriagewayDimensions.ts';
import {dividerRoadGroups} from '../src/planet/dividerRoadEdges.ts';
import {deriveRoadEdgeDividers,applyDividerEdgeOwnership} from '../src/planet/dividerEdgeCells.ts';
import type {DividerSideClaim} from '../src/planet/dividerSideOwnership.ts';
import {resolveRoadDimensions} from '../src/planet/roadDimensionPolicy.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {NarcoRoad,NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
import type {ResolvedRoadCorridor} from '../src/planet/chunkCorridorTypes.ts';
const lat=17.51,lon=-88.2,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
const coord=(x:number,z:number):[number,number]=>[lat-z/my,lon+x/mx];
const a:NarcoRoad={id:'a',name:'Fixture Highway',ref:'X1',highway:'primary',width:7,bridge:false,surface:'concrete',coords:[coord(0,0),coord(60,0)]};
const b:NarcoRoad={...a,id:'b',coords:[coord(60,7.8),coord(0,7.8)]};
/** Assemble only the fields consumed by the actual cell/side algorithms.
 * Source samples and widths are real; this is not full terrain/topology. */
function resolved(input:NarcoRoad[],elevation=(r:NarcoRoad)=>2){
 const evidence=inferCarriagewayDimensionContext(input,lat,lon,my,mx);
 return input.map(road=>{
  const pts=road.coords.map(([la,lo])=>({lat:la,lon:lo,e:(lo-lon)*mx,s:(lat-la)*my,y:elevation(road),rawElev:elevation(road),curveDrop:0,key:la+':'+lo,overCanal:false}));
  const spans=()=>Array.from({length:pts.length-1},():[number,number][]=>[]);
  const modes=()=>Array.from({length:pts.length-1},()=> 'sidewalk' as const);
  const width=resolveRoadDimensions(road,evidence.singlePassages.has(road.id),evidence.legacyPairedWidths.has(road.id)).widthM;
  return {road,pts,width,halfW:width/2,layerY:0,isFootway:false,pairedSinglePassage:evidence.singlePassages.has(road.id),legacyPairedWidthPeers:evidence.legacyPairedPeers.get(road.id),leftEdgeMode:modes(),rightEdgeMode:modes(),leftSidewalkBreaks:spans(),rightSidewalkBreaks:spans()} as unknown as ResolvedRoadCorridor;
 });
}
/** Run the actual production grouping, finite pair, cell retention and side
 * ownership loop. Area is candidate trapezoid area, not final union/mesh. */
function inspect(roads:ResolvedRoadCorridor[]){
 const claims:DividerSideClaim[]=[];
 const cells=deriveRoadEdgeDividers(roads,{junctions:new Map(),landings:new Map()},[],{lat,lon,my,mx},claims);
 applyDividerEdgeOwnership(roads,cells,claims);
 return {cells,claims,area:cells.reduce((n,c)=>n+(c.hi-c.lo)*(c.high0-c.low0+c.high1-c.low1)/2,0)};
}
const reference=inspect(resolved([a,b]));
assert.equal(reference.cells.length,1);assert.ok(reference.area>47&&reference.area<49);
const unnamed=resolved([a,{...b,name:''}]);
assert.ok(unnamed.every(r=>r.width===7&&r.legacyPairedWidthPeers?.size===1));
const repaired=inspect(unnamed);
assert.equal(repaired.cells.length,reference.cells.length,'reciprocal ref-only peer must reach actual physical divider cells');
assert.ok(Math.abs(repaired.area-reference.area)<1e-7);assert.equal(repaired.claims.length,reference.claims.length);
for(const r of unnamed){assert.deepEqual(r.rightEdgeMode,['median']);assert.deepEqual(r.leftEdgeMode,['sidewalk']);assert.equal(r.pairedSinglePassage,false);}
// Do not duplicate existing name-key pairs, change grade rules or broaden
// independent source relationships. Missing reciprocal evidence stays separate.
const oneSided=resolved([a,{...b,name:''}]);oneSided[1].legacyPairedWidthPeers=undefined;
assert.equal(inspect(oneSided).cells.length,0);
assert.equal(inspect(resolved([a,{...b,name:'Other Highway'}])).cells.length,0);
assert.equal(inspect(resolved([a,{...b,name:'',ref:'Y2'}])).cells.length,0);
assert.equal(inspect(resolved([a,{...b,name:''}],r=>r.id==='a'?2:3)).cells.length,0);
const touching=resolved([a,{...b,name:'',coords:[coord(60,6),coord(0,6)]}]);
const overlap=inspect(touching);assert.equal(overlap.cells.length,0);assert.equal(overlap.claims.length,2);
assert.deepEqual(touching[0].rightEdgeMode,['median']);assert.deepEqual(touching[1].rightEdgeMode,['median']);
const reversed=resolved([{...b,name:'',oneway:'-1',coords:[...b.coords].reverse()},a]);
const rev=inspect(reversed);assert.equal(rev.cells.length,1);assert.ok(Math.abs(rev.area-reference.area)<1e-7);
// Both named and ref-only subways retain physical connectivity. Compare the
// entire split fixture against the same geometry with complete names.
const x={...a,id:'a0',coords:[coord(0,0),coord(30,0)]},y={...a,id:'a1',coords:[coord(30,0),coord(60,0)]};
const u={...b,id:'b0',coords:[coord(30,7.8),coord(0,7.8)]},v={...b,id:'b1',coords:[coord(60,7.8),coord(30,7.8)]};
const split=inspect(resolved([x,y,u,v]));const partial=inspect(resolved([x,y,{...u,name:''},{...v,name:''}]));
// The named case can propose redundant endpoint-overhang cells; compare
// unique occupied station length and constant physical width independently.
// Do not require duplicate cells merely to match a raw sum.
function straightUnion(result:ReturnType<typeof inspect>):number{
 const spans=result.cells.map(c=>{
  assert.ok(Math.abs(c.high0-c.low0-.8)<1e-7&&Math.abs(c.high1-c.low1-.8)<1e-7);
  assert.ok(Math.abs(c.source.taper!.nz-1)<1e-7,'straight fixture must share x station chart');
  return [c.lo,c.hi] as const;
 }).sort((x,y)=>x[0]-y[0]);
 let end=-Infinity,total=0;
 for(const [lo,hi] of spans){total+=Math.max(0,hi-Math.max(lo,end));end=Math.max(end,hi);}
 return total*.8;
}
assert.ok(Math.abs(straightUnion(partial)-straightUnion(split))<1e-7);
assert.ok(Math.abs(straightUnion(partial)-reference.area)<1e-7);
assert.equal(partial.cells.length,2,'only actual finite reciprocal pairs, not redundant end-overhang pairs');
// Synthetic transitive bridge: actual A<->B and B<->C peers do not authorize
// a new A<->C pair (two conflicting road names). Force trusted peer sets only
// for this graph control; actual finite pair and grade checks still run.
const g=resolved([a,{...b,name:''},{...a,id:'c',name:'Other Highway',coords:[coord(60,10.5),coord(0,10.5)]}]);
g[0].legacyPairedWidthPeers=new Set(['b']);g[1].legacyPairedWidthPeers=new Set(['a','c']);g[2].legacyPairedWidthPeers=new Set(['b']);
assert.equal(dividerRoadGroups(g).size,1);
const graph=inspect(g);assert.equal(graph.cells.length,1);assert.ok(graph.cells.every(c=>c.source.dividerBoundaryOwners?.slice().sort().join(':')==='a:b'));assert.equal(graph.claims.length,2);
// Actual source pair from the archived chunk, same-name identity unchanged.
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const native=pack.bz_r90_c57.roads.filter(r=>['w_25879646','w_25976860'].includes(r.id));assert.equal(native.length,2);
const source=JSON.stringify(native);const nativeResolved=resolved(native);const observed=inspect(nativeResolved);
assert.ok(observed.cells.length>0);assert.equal(JSON.stringify(native),source);
console.log('Physical divider candidate area (same-name / mixed-name / split same-name / split mixed-name):',reference.area.toFixed(6),repaired.area.toFixed(6),split.area.toFixed(6),partial.area.toFixed(6),'m2; split unique area',straightUnion(split).toFixed(6),straightUnion(partial).toFixed(6));
console.log('Native Philip Goldson source-only cell count',observed.cells.length,'candidate area',observed.area.toFixed(6),'m2; no final union or mesh claim');
console.log('Reciprocal grouping, actual physical cells, duplicate/grade/identity/reversal/split controls PASS');
