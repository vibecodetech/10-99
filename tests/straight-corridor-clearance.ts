/**
 * File: tests/straight-corridor-clearance.ts — source-subdivision invariant fit.
 * Engineering test; local east/south metres projected to WGS84 fixture coords.
 * Depends on roadBuildingWidthFit.ts, buildingFootprintConflictIndex.ts via
 * actual query, roadBoundaryPlan.ts (physical sections), chunkCorridorTypes.ts
 * and worldRegistryTypes.ts (types), node assert. Consumer:
 * building-corridor-clearance.ts / scripts/validateGeometry.mjs.
 * Deterministic, no IO or source edits. Exact straight path subdivision does
 * not change the fitted width; explicit dimensions and protected grades stay
 * intact. Bent/reversed-within-way/short/invalid paths are not silently fitted.
 * No world survey, chunk seam, curved mesh, GPU or owner acceptance.
 * Knowledge: consolidated-repair-working.md, recording-audit-register.md.
 * Status: uncommitted candidate; full integration pending.
 */
import assert from 'node:assert/strict';
import {createBuildingCorridorClearance} from '../src/planet/roadBuildingWidthFit.ts';
import {createRoadBoundaryPlan} from '../src/planet/roadBoundaryPlan.ts';
import type {ResolvedRoadCorridor} from '../src/planet/chunkCorridorTypes.ts';
import type {NarcoChunkData,NarcoRoad,NarcoBuilding} from '../src/world/worldRegistryTypes.ts';
const lat=17.5,lon=-88.2,my=110674,mx=106210;
const c=(e:number,s:number):[number,number]=>[lat-s/my,lon+e/mx];
const road:NarcoRoad={id:'fit-road',name:'Fixture',ref:'',highway:'residential',surface:'concrete',width:7,bridge:false,coords:[c(0,0),c(30,0)]};
const building:NarcoBuilding={id:'fit-building',name:'Fixture',kind:'residential',height:6,roofShape:'flat',center:c(15,4),footprint:[c(8,2.5),c(22,2.5),c(22,7),c(8,7),c(8,2.5)]};
const chunk:NarcoChunkData={id:'fixture',row:0,col:0,bounds:{minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01},roads:[road],buildings:[building],waterways:[],naturalAreas:[],pois:[]};
const resolve=(r:NarcoRoad,b=building,others:NarcoRoad[]=[])=>{
 const input={...chunk,roads:[r,...others],buildings:[b]};
 const before=JSON.stringify(input),fit=createBuildingCorridorClearance(input,lat,lon,my,mx),width=fit.roadWidth(r);
 assert.equal(JSON.stringify(input),before,'source coordinates and footprints must remain immutable');
 return {width,decisions:fit.decisions,conflicts:fit.conflicts};
};
/** Evaluate the actual canonical mitered road top, independently of the
 * width-fit rectangle. These straight fixtures need no junction/landing seam. */
function physicalSpans(r:NarcoRoad,width:number){
 const pts=r.coords.map(([a,b])=>({e:(b-lon)*mx,s:(lat-a)*my,y:2,lat:a,lon:b,key:a+':'+b,rawElev:2,curveDrop:0,overCanal:false}));
 const resolved={road:r,pts,width,halfW:width/2,layerY:0} as ResolvedRoadCorridor;
 const plan=createRoadBoundaryPlan(resolved,new Map(),new Map());
 return pts.slice(0,-1).map((_,i)=>{
  const span=plan.span(i);assert.ok(span);return span.quad;
 });
}
const baseline=resolve(road);assert.ok(baseline.width>=4.7&&baseline.width<=4.8);
// Negative control: the original 7m top actually intersects the building ring.
assert.ok(physicalSpans(road,7).some(q=>baseline.conflicts(q.map(p=>({e:p.x,s:p.z})),'')));
const failures:string[]=[];
// Compare the same physical line with intermediate source nodes, and with
// reversed source direction; the final width and diagnostics must agree.
for(const nodes of [[0,15,30],[0,1,8,22,29,30],[30,21,7,0]]){
 try{
  const r={...road,coords:nodes.map(x=>c(x,0))},result=resolve(r);
  assert.equal(result.width,baseline.width,'same physical line '+nodes.join(','));
  assert.equal(result.decisions[0]?.reason,'provisional-clearance-fit');
  // Independent finite rectangular envelope including the existing reserve.
  const h=result.width/2+.1;
  assert.equal(result.conflicts([{e:-.12,s:-h},{e:-.12,s:h},{e:30.12,s:h},{e:30.12,s:-h}],''),false);
  const spans=physicalSpans(r,result.width);
  for(const q of spans){
   assert.ok(Math.abs(Math.hypot(q[1].x-q[0].x,q[1].z-q[0].z)-result.width)<1e-7);
   assert.equal(result.conflicts(q.map(p=>({e:p.x,s:p.z})),''),false,'canonical road top overlap');
  }
  console.log('straight source subdivisions',nodes.join(','),'width',result.width,'clear canonical spans',spans.length);
 }catch(e){failures.push(String(e));}
}
// Only ground geometry with an unmeasured width may be narrowed. Preserve
// explicit widths, known structure/grade, incomplete source, and curves.
for(const [name,r] of Object.entries({
 measured:{...road,widthEvidence:{source:'osm_width' as const,value:'7'}},
 lane:{...road,lanes:2},bridge:{...road,bridge:true},
 tunnel:{...road,sourceTags:{tunnel:'yes'}},layer:{...road,sourceTags:{layer:'1'}},
 covered:{...road,sourceTags:{covered:'yes'}},below:{...road,sourceTags:{layer:'-1'}},
 indoor:{...road,sourceTags:{indoor:'yes'}},underground:{...road,sourceTags:{location:'underground'}},
 incomplete:{...road,sourceGeometryComplete:false},rawWidth:{...road,sourceTags:{width:'7'}},rawLanes:{...road,sourceTags:{lanes:'2'}},
 curve:{...road,coords:[c(0,0),c(15,1),c(30,0)]},
 backtrack:{...road,coords:[c(0,0),c(20,0),c(10,0),c(30,0)]},
 shortChord:{...road,coords:[c(0,0),c(.02,0),c(30,0)]},
 long:{...road,coords:[c(0,0),c(200,0)]},
})){
 try{assert.equal(resolve(r).width,7,name+' protected/ambiguous width');}catch(e){failures.push(String(e));}
}
const r={...road,coords:[c(0,0),c(15,0),c(30,0)]};
try{assert.equal(resolve({...r,sourceTags:{tunnel:'no',bridge:'no',layer:'0'}}).width,baseline.width);}catch(e){failures.push(String(e));}
try{assert.throws(()=>resolve({...r,coords:[c(0,0),[NaN,lon],c(30,0)]}),/Nonfinite road fit source/);}catch(e){failures.push(String(e));}
const blocked={...building,footprint:[c(8,-1),c(22,-1),c(22,1),c(8,1),c(8,-1)]};
try{const b=resolve(r,blocked);assert.equal(b.width,7);assert.equal(b.decisions[0]?.reason,'unresolved-minimum-clearance');}catch(e){failures.push(String(e));}
const protectedNeighbor={...road,id:'bridge-neighbor',bridge:true,coords:[c(15,0),c(15,-10)]};
assert.equal(resolve(r,building,[protectedNeighbor]).width,7,'interior structure node protected');
const disjoint={...building,footprint:[c(8,5),c(22,5),c(22,7),c(8,7),c(8,5)]};
assert.equal(resolve(r,disjoint).width,7,'no narrowing without a finite conflict');
assert.deepEqual(failures,[]);
console.log('Straight source subdivision, evidence/grade protections and finite conflict controls PASS');
