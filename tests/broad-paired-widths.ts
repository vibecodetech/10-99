/**
 * File: tests/broad-paired-widths.ts — paired legacy width reconstruction.
 * Engineering regression; owns fixture-local inputs and metrics. Depends on
 * pairedCarriagewayDimensions.ts, roadBuildingWidthFit.ts, roadDimensionPolicy.ts,
 * roadBoundaryPlan.ts, localWgs84Metric.ts, worldRegistryTypes.ts, node assert/fs.
 * Consumer tests/road-width-defaults.ts -> scripts/validateGeometry.mjs.
 * WGS84 degrees/local metres, deterministic, read-only packaged source.
 * Verify source width preservation, not single-lane inference, reciprocal
 * evidence, source splits, exact independent boundary overlap and controls.
 * Native source uses archived road vertices without runtime fillet/densification,
 * terrain, junction, landing or mesh/collision claims. No survey or owner acceptance.
 * Knowledge consolidated-repair-working.md/core-dependencies.md; CHANGELOG.
 * Status: uncommitted; full suite/renderer/native traversal validation pending.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {inferCarriagewayDimensionContext,inferNarrowCarriageways} from '../src/planet/pairedCarriagewayDimensions.ts';
import {resolveRoadDimensions} from '../src/planet/roadDimensionPolicy.ts';
import {createBuildingCorridorClearance} from '../src/planet/roadBuildingWidthFit.ts';
import {createRoadBoundaryPlan} from '../src/planet/roadBoundaryPlan.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {ResolvedRoadCorridor} from '../src/planet/chunkCorridorTypes.ts';
import type {NarcoRoad,NarcoChunkData} from '../src/world/worldRegistryTypes.ts';
const lat=17.51,lon=-88.2,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
const coord=(x:number,z:number):[number,number]=>[lat-z/my,lon+x/mx];
const a:NarcoRoad={id:'broad-a',name:'Fixture divided route',ref:'F1',highway:'primary',width:7,bridge:false,surface:'concrete',coords:[coord(0,0),coord(60,0)]};
const b:NarcoRoad={...a,id:'broad-b',coords:[coord(60,7.8),coord(0,7.8)]};
const context=(roads:readonly NarcoRoad[])=>inferCarriagewayDimensionContext(roads,lat,lon,my,mx);
const sorted=(s:ReadonlySet<string>)=>[...s].sort();
/** Invoke the real topology width consumer before constructing actual shared
 * source-boundary quads. No building inference or runtime topology substitutes
 * in the test source; full native topology tested by the parent suite. */
function widthFor(roads:NarcoRoad[]){
 const c=context(roads);
 const chunk={roads,buildings:[]} as unknown as NarcoChunkData;
 const fit=createBuildingCorridorClearance(chunk,lat,lon,my,mx,c.singlePassages,c.legacyPairedWidths);
 return {c,width:(r:NarcoRoad)=>fit.roadWidth(r)};
}
/** Independent finite 2D triangle intersection. Do not use divider clipping
 * or the inference station chart to measure its own result. */
type P={x:number;z:number};
type Tri=readonly[P,P,P];
const cross=(a:P,b:P,p:P)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
const area=(p:readonly P[])=>Math.abs(p.reduce((s,a,i)=>s+a.x*p[(i+1)%p.length].z-p[(i+1)%p.length].x*a.z,0)/2);
function intersectionArea(a:Tri,b:Tri):number{
 let poly:P[]=[...a];const sign=Math.sign(cross(...b));
 if(sign===0)return 0;
 for(let i=0;i<3;i++){
  if(!poly.length)return 0;
  const u=b[i],v=b[(i+1)%3],out:P[]=[];
  let p=poly.at(-1)!,dp=sign*cross(u,v,p);
  for(const q of poly){const dq=sign*cross(u,v,q);
   if((dp>=0)!==(dq>=0)){const t=dp/(dp-dq);out.push({x:p.x+t*(q.x-p.x),z:p.z+t*(q.z-p.z)});}
   if(dq>=0)out.push(q);p=q;dp=dq;
  }poly=out;
 }
 return poly.length>=3?area(poly):0;
}
function triangles(r:NarcoRoad,width:number):Tri[]{
 const pts=r.coords.map(([la,lo])=>({e:(lo-lon)*mx,s:(lat-la)*my,y:2,lat:la,lon:lo,key:la+':'+lo,rawElev:2,curveDrop:0,overCanal:false}));
 const rc={road:r,pts,width,halfW:width/2,layerY:0} as ResolvedRoadCorridor;
 const plan=createRoadBoundaryPlan(rc,new Map(),new Map()),out:Tri[]=[];
 for(let i=0;i+1<pts.length;i++){const s=plan.span(i);if(s){const [a,b,c,d]=s.quad;out.push([a,b,c],[a,c,d]);}}
 return out;
}
function overlap(a:NarcoRoad,b:NarcoRoad,aw:number,bw:number){
 const x=triangles(a,aw),y=triangles(b,bw);
 return x.reduce((sum,t)=>sum+y.reduce((s,u)=>s+intersectionArea(t,u),0),0);
}
const start=JSON.stringify([a,b]),pair=widthFor([a,b]);
assert.equal(pair.width(a),7);assert.equal(pair.width(b),7);
assert.deepEqual(sorted(pair.c.legacyPairedWidths),['broad-a','broad-b']);
assert.equal(pair.c.singlePassages.size,0,'broad width must not become narrow passage semantics');
assert.equal(resolveRoadDimensions(a).widthM,8.4,'unpaired legacy policy unchanged');
assert.ok(overlap(a,b,8.4,8.4)>36);assert.ok(overlap(a,b,7,7)<1e-7);
assert.equal(JSON.stringify([a,b]),start);
console.log('Broad fixture: 8.4 -> 7m per ribbon; canonical source-boundary overlap',overlap(a,b,8.4,8.4).toFixed(6),'->',overlap(a,b,7,7).toFixed(6),'m2');
// Preserve explicit and raw dimensions, grade/structure and unknown/ambiguous
// direction. A single rejected opposite side cannot narrow its neighbor.
for(const [name,other] of Object.entries({
 explicit:{...b,widthEvidence:{source:'osm_width' as const,value:'7'}},
 lanes:{...b,lanes:2},rawWidth:{...b,sourceTags:{width:'7'}},rawLanes:{...b,sourceTags:{lanes:'2'}},
 twoWay:{...b,oneway:'no'},rawTwoWay:{...b,sourceTags:{oneway:'no'}},
 contradictory:{...b,oneway:'-1',sourceTags:{oneway:'yes'}},reversible:{...b,oneway:'reversible'},
 bridge:{...b,bridge:true},tunnel:{...b,sourceTags:{tunnel:'yes'}},layer:{...b,sourceTags:{layer:'1'}},
 roundabout:{...b,junction:'roundabout'},incomplete:{...b,sourceGeometryComplete:false},
 otherName:{...b,name:'Other road'},differentRef:{...b,ref:'F2'},differentWidth:{...b,width:6},
 sameDirection:{...b,coords:[...b.coords].reverse()},coincident:{...b,coords:[...a.coords].reverse()},
 crossing:{...b,coords:[coord(30,-10),coord(30,10)]},far:{...b,coords:[coord(60,30),coord(0,30)]},
 partial:{...b,coords:[coord(15,7.8),coord(0,7.8)]},
}))assert.equal(context([a,other]).legacyPairedWidths.size,0,name);
assert.equal(resolveRoadDimensions({...a,width:6,widthEvidence:{source:'osm_width',value:'6'}},false,true).widthM,6);
assert.equal(resolveRoadDimensions({...a,width:6,widthEvidence:{source:'osm_lanes_estimate',value:'2'}},false,true).widthM,6);
assert.equal(resolveRoadDimensions({...a,lanes:2},false,true).widthM,8.4);
assert.equal(resolveRoadDimensions({...a,sourceTags:{layer:'1'}},false,true).widthM,8.4);
const third={...b,id:'broad-c',coords:[coord(60,-7.8),coord(0,-7.8)]};
assert.equal(context([a,b,third]).legacyPairedWidths.size,0,'ambiguous two-sided opponent');
// A known local width overlay remains authoritative but cannot provide
// evidence that the opposite member should bypass its historical fallback.
const reviewed={...b,id:'w_25977641',highway:'secondary'},unreviewed={...a,highway:'secondary'};
assert.equal(resolveRoadDimensions(reviewed).basis,'local-reconstruction');
assert.equal(context([unreviewed,reviewed]).legacyPairedWidths.size,0,'reviewed overlay is not generic inflation');
// Opposite digitization and reversed-oneway tags are handled without shifting
// source coordinates. Same-width 3m split pieces inherit genuine chain evidence.
const reversed={...b,oneway:'-1',coords:[...b.coords].reverse()};
assert.deepEqual(sorted(context([a,reversed]).legacyPairedWidths),['broad-a','broad-b']);
const sa={...a,id:'sa',coords:[coord(0,0),coord(3,0)]},la={...a,id:'la',coords:[coord(3,0),coord(60,0)]};
const sb={...b,id:'sb',coords:[coord(3,7.8),coord(0,7.8)]},lb={...b,id:'lb',coords:[coord(60,7.8),coord(3,7.8)]};
assert.equal(context([sa,sb]).legacyPairedWidths.size,0);
for(const roads of [[sa,la,sb,lb],[lb,sb,la,sa]])assert.deepEqual(sorted(context(roads).legacyPairedWidths),['la','lb','sa','sb']);
// Narrow legacy inference remains separate and the original public wrapper
// still emits the same set. Neither context imposes an invented minimum gap.
const narrow=[{...a,width:4},{...b,width:4}];
assert.deepEqual(sorted(context(narrow).singlePassages),sorted(inferNarrowCarriageways(narrow,lat,lon,my,mx)));
assert.equal(context(narrow).singlePassages.size,2);assert.equal(context(narrow).legacyPairedWidths.size,0);
const impossible=[a,{...b,coords:[coord(60,6),coord(0,6)]}];
const imp=widthFor(impossible);assert.equal(imp.width(impossible[1]),7);
assert.ok(overlap(impossible[0],impossible[1],7,7)>59,'do not invent a narrower fit for conflicting source estimates');
// Read actual archived primary corridor records, never a hard-coded geometry
// in the production rule. Full suite reads original 634-road chunk; isolated
// evidence subset retains every same-identity primary record (16).
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json','utf8')) as Record<string,NarcoChunkData>;
const native=pack.bz_r90_c57.roads,nativeBefore=JSON.stringify(native),fit=widthFor(native);
const ids=['w_25879646','w_25976860','w_25976881','w_544269680','w_1157114445','w_1157114446','w_25981960','w_25981991','w_553386732','w_962912484'];
for(const id of ids){const r=native.find(r=>r.id===id);assert.ok(r,id);assert.equal(r.width,7);assert.ok(fit.c.legacyPairedWidths.has(id),id);assert.equal(fit.width(r),7,id);assert.equal(fit.c.singlePassages.has(id),false);}
const byId=(id:string)=>{const r=native.find(r=>r.id===id);assert.ok(r,id);return r;};
for(const [aid,bid] of [['w_25879646','w_25976860'],['w_25976881','w_544269680'],['w_1157114445','w_1157114446'],['w_25981960','w_25981991'],['w_553386732','w_962912484']]){
 const a=byId(aid),b=byId(bid),before=overlap(a,b,resolveRoadDimensions(a).widthM,resolveRoadDimensions(b).widthM),after=overlap(a,b,fit.width(a),fit.width(b));
 assert.ok(before>0&&after<before,'native source-boundary overlap must reduce '+aid);
 console.log('Archived source-only canonical boundary pair',aid,bid,'overlap m2',before.toFixed(6),'->',after.toFixed(6));
}
assert.equal(JSON.stringify(native),nativeBefore);
console.log('Broad paired widths: source priority, reciprocal coverage, source-split/reversal, controls and archived dimension preservation PASS');
