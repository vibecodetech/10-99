/** Actual median cells and canonical road geometry; source-only native test.
 * Registered through road-width-defaults.ts. No final renderer/terrain proof. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {deriveRoadEdgeDividers} from '../src/planet/dividerEdgeCells.ts';
import {createRoadBoundaryPlan} from '../src/planet/roadBoundaryPlan.ts';
import {proposeMedianLaneWidths,certifyMedianLanes,reconcileMedianWidthTransitions,medianLaneSeparatorFractions,createMedianLaneObstacleQuery} from '../src/planet/medianLaneReconstruction.ts';
import {roadGradeSubdivisionCount} from '../src/planet/roadGradeSubdivision.ts';
import {inferCarriagewayDimensionContext} from '../src/planet/pairedCarriagewayDimensions.ts';
import {resolveRoadDimensions} from '../src/planet/roadDimensionPolicy.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {ResolvedRoadCorridor,JunctionNodeInfo,CorridorVertex} from '../src/planet/chunkCorridorTypes.ts';
import type {NarcoRoad} from '../src/world/worldRegistryTypes.ts';
const lat=17.5017,lon=-88.2062,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat),metric={lat,lon,my,mx};
const p=(x:number,z:number):[number,number]=>[lat-z/my,lon+x/mx];
const road=(id:string,coords:[number,number][],over:Partial<NarcoRoad>={}):NarcoRoad=>({id,name:'Median fixture',ref:'',highway:'tertiary',width:4,bridge:false,surface:'asphalt',coords,...over});
const vertex=([a,b]:[number,number],key=a+','+b):CorridorVertex=>({lat:a,lon:b,e:(b-lon)*mx,s:(lat-a)*my,y:2,rawElev:2,curveDrop:0,key,overCanal:false});
function resolved(input:NarcoRoad[]){const c=inferCarriagewayDimensionContext(input,lat,lon,my,mx);const nodes=new Map<string,JunctionNodeInfo>();
 const roads=input.map(road=>{const raw=road.coords.map(q=>vertex(q)),pts=[raw[0]];for(let i=1;i<raw.length;i++){const a=raw[i-1],b=raw[i],n=roadGradeSubdivisionCount(Math.hypot(b.e-a.e,b.s-a.s)).count;for(let j=1;j<n;j++)pts.push(vertex([a.lat+(b.lat-a.lat)*j/n,a.lon+(b.lon-a.lon)*j/n],`__sub_${road.id}_${i}_${j}`));pts.push(b);}
 const width=resolveRoadDimensions(road,c.singlePassages.has(road.id),c.legacyPairedWidths.has(road.id)).widthM;
 for(const v of raw){const n=nodes.get(v.key);if(n)n.count++;else nodes.set(v.key,{...v,count:1,maxHalfW:width/2,maxLayer:0,insideRoundabout:false});}
 return {road,pts,width,halfW:width/2,layerY:0,isFootway:false,isMajor:false,isResidential:true,roundabout:null,leftEdgeMode:pts.slice(1).map(()=> 'sidewalk'),rightEdgeMode:pts.slice(1).map(()=> 'sidewalk'),leftSidewalkBreaks:pts.slice(1).map(()=>[]),rightSidewalkBreaks:pts.slice(1).map(()=>[]),segIsCulvert:pts.slice(1).map(()=>false),segInRoundaboutZone:pts.slice(1).map(()=>false),pairedSinglePassage:c.singlePassages.has(road.id),legacyPairedWidthPeers:c.legacyPairedPeers.get(road.id)} as unknown as ResolvedRoadCorridor;});
 return {roads,context:{junctions:nodes,landings:new Map()}};}
function run(input:NarcoRoad[],blocked:Parameters<typeof proposeMedianLaneWidths>[3]=()=>false){const before=JSON.stringify(input),{roads,context}=resolved(input),initial=deriveRoadEdgeDividers(roads,context,[],metric);const widened=proposeMedianLaneWidths(roads,initial,context,blocked),cells=deriveRoadEdgeDividers(roads,context,[],metric),decisions=certifyMedianLanes(roads,cells,context,blocked);assert.equal(JSON.stringify(input),before);return {roads,context,initial,cells,decisions,widened};}
const a=road('a',[p(0,0),p(40,0)]),b=road('b',[p(40,9),p(0,9)]);
const r=run([a,b]);console.log('straight',r.decisions.length,r.decisions.filter(d=>d.certifiedLanes===2).length,r.roads.map(r=>r.medianLaneProfile?.halfWidths));assert.equal(r.widened,true);assert.ok(r.decisions.length>0&&r.decisions.every(d=>d.certifiedLanes===2));assert.deepEqual(medianLaneSeparatorFractions(2),[.5]);assert.deepEqual(medianLaneSeparatorFractions(3),[1/3,2/3]);assert.deepEqual(medianLaneSeparatorFractions(4),[.25,.5,.75]);
const rev=run([b,a]);assert.deepEqual(r.decisions.map(d=>[d.roadId,d.segment,d.certifiedLanes]).sort(),rev.decisions.map(d=>[d.roadId,d.segment,d.certifiedLanes]).sort());
const tight=run([a,road('b',[p(40,5),p(0,5)])]);assert.equal(tight.widened,false);assert.ok(tight.decisions.every(d=>d.certifiedLanes===0));
const blocked=run([a,b],()=>true);assert.equal(blocked.widened,false);assert.ok(blocked.decisions.every(d=>d.certifiedLanes===0));
const explicit=run([{...a,widthEvidence:{source:'osm_width',value:'4'}},b]);assert.equal(explicit.roads[0].medianLaneProfile?.halfWidths.every(w=>w===2),true);assert.ok(explicit.decisions.every(d=>d.certifiedLanes===0));
const ordinary=run([a]);assert.equal(ordinary.decisions.length,0);assert.equal(ordinary.widened,false);
const more=run([road('a',[p(0,0),p(40,0)],{width:10,lanes:3,widthEvidence:{source:'osm_width',value:'10'}}),road('b',[p(40,14),p(0,14)],{width:10,widthEvidence:{source:'osm_width',value:'10'}})]);assert.ok(more.decisions.length>0&&more.decisions.every(d=>d.requiredLanes===3&&d.certifiedLanes===3));
const four=run([road('a',[p(0,0),p(40,0)],{width:13,lanes:4,widthEvidence:{source:'osm_width',value:'13'}}),road('b',[p(40,17),p(0,17)],{width:13,widthEvidence:{source:'osm_width',value:'13'}})]);assert.ok(four.decisions.length>0&&four.decisions.every(d=>d.requiredLanes===4&&d.certifiedLanes===4));
const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r8_c5.json','utf8'));const native=pack.bz_r89_c57.roads.filter((r:NarcoRoad)=>['w_30752684','w_375289104'].includes(r.id)) as NarcoRoad[];assert.equal(native.length,2);const v=run(native);console.log('Western Avenue native source-only:',v.roads.map(r=>({id:r.road.id,base:r.width,sections:r.pts.length,widened:r.medianLaneProfile?.halfWidths.filter(w=>w>r.halfW+1e-6).length,certified:r.medianLaneProfile?.laneCounts.filter(n=>n===2).length,required:r.medianLaneProfile?.requiredLaneCounts.filter(n=>n===2).length})), 'cells',v.initial.length,v.cells.length);assert.ok(v.widened);assert.ok(v.decisions.some(d=>d.certifiedLanes===2));
// Canonical width at every certified section, immutable shared merge, and
// support vertices use the real boundary (not merely a paint or lane flag).
for(const r of v.roads){const b=createRoadBoundaryPlan(r,v.context.junctions,v.context.landings);for(const [i,n] of (r.medianLaneProfile?.laneCounts??[]).entries())if(n===2){assert.ok(Math.min(...[i,i+1].map(j=>Math.hypot(b.sections[j].left.x-b.sections[j].right.x,b.sections[j].left.z-b.sections[j].right.z)))>=6.4-1e-6);}}
console.log('Median lane policy: canonical width, higher lane count, clearance/protected/source controls PASS');

// Owner clarification: a median is not itself proof of two lanes. Preserve
// independently evidenced single/asymmetric counts; do not propagate a turn lane.
const one=(id:string,coords:[number,number][])=>road(id,coords,{width:4,lanes:1,widthEvidence:{source:'osm_width',value:'4'}});
const single=run([one('a',a.coords),one('b',b.coords)]);
assert.equal(single.widened,false);assert.ok(single.decisions.length>0&&single.decisions.every(d=>d.requiredLanes===1&&d.certifiedLanes===1));
assert.deepEqual(medianLaneSeparatorFractions(1),[]);
const asym=run([one('a',a.coords),road('b',b.coords,{width:6.8,lanes:2,widthEvidence:{source:'osm_width',value:'6.8'}})]);
assert.equal(asym.widened,false);assert.ok(asym.decisions.length>0&&asym.decisions.every(d=>d.requiredLanes===(d.roadId==='a'?1:2)&&d.certifiedLanes===d.requiredLanes));
const mixedOne=run([one('a',a.coords),b]);assert.ok(mixedOne.decisions.length>0&&mixedOne.decisions.every(d=>d.requiredLanes===(d.roadId==='a'?1:2)&&d.certifiedLanes===d.requiredLanes));
const asymHigh=run([road('a',a.coords,{width:10,lanes:3,widthEvidence:{source:'osm_width',value:'10'}}),road('b',[p(40,14),p(0,14)],{width:6.8,lanes:2,widthEvidence:{source:'osm_width',value:'6.8'}})]);assert.ok(asymHigh.decisions.length>0&&asymHigh.decisions.every(d=>d.requiredLanes===(d.roadId==='a'?3:2)&&d.certifiedLanes===d.requiredLanes));
console.log('Owner clarification: explicit 1/1, 1/2, 3/2 and 1/unknown default 2 PASS');

const obstacle=createMedianLaneObstacleQuery([[{x:12,z:2.5},{x:15,z:2.5},{x:15,z:3},{x:12,z:3}]]);
const collision=run([a,b],obstacle);assert.ok(collision.decisions.some(d=>d.certifiedLanes===0));
const clearObstacle=createMedianLaneObstacleQuery([[{x:12,z:30},{x:15,z:30},{x:15,z:31},{x:12,z:31}]]);
assert.deepEqual(run([a,b],clearObstacle).decisions,r.decisions);
const already=resolved([road('a',a.coords,{width:6.4}),road('b',b.coords,{width:6.4})]);const c=deriveRoadEdgeDividers(already.roads,already.context,[],metric);proposeMedianLaneWidths(already.roads,c,already.context,()=>false);assert.ok(certifyMedianLanes(already.roads,c,already.context,()=>true).every(d=>d.certifiedLanes===0));
console.log('Exact external convex obstacle veto and final certification obstruction controls PASS');

// Finite lane-count provenance: a short explicit peer cannot certify a higher
// count against an independently unknown peer at unrelated source stations.
const long=road('long',[p(0,0),p(40,0),p(80,0)],{width:10,widthEvidence:{source:'osm_width',value:'10'}});
const high=road('high',[p(40,13),p(0,13)],{width:10,lanes:3,widthEvidence:{source:'osm_width',value:'10'}});
const unknown=road('unknown',[p(80,13),p(40,13)],{width:6.8,widthEvidence:{source:'osm_width',value:'6.8'}});
const localCounts=run([long,high,unknown]);
const localRoad=localCounts.roads.find(r=>r.road.id==='long')!;
const localDecisions=localCounts.decisions.filter(d=>d.roadId==='long');
console.log('local peer lane counts',localDecisions.map(d=>[d.segment,d.requiredLanes,d.certifiedLanes]));
assert.ok(localDecisions.some(d=>localRoad.pts[d.segment+1].e<39.9&&d.requiredLanes===3),'higher lane evidence on covered first part');
assert.ok(localDecisions.filter(d=>localRoad.pts[d.segment].e>40.1).length>0);
assert.ok(localDecisions.filter(d=>localRoad.pts[d.segment].e>40.1).every(d=>d.requiredLanes===2),'short peer must not export higher lane count to unrelated stations');

const localReverse=run([unknown,high,long]);assert.deepEqual(localReverse.decisions.map(d=>[d.roadId,d.segment,d.requiredLanes,d.certifiedLanes]).sort(),localCounts.decisions.map(d=>[d.roadId,d.segment,d.requiredLanes,d.certifiedLanes]).sort());
// Unequal measured peer endpoints remain independently overhung by 12cm.
// The overlapping peer spans must not be certified; all other spans must be.
assert.deepEqual(localDecisions.filter(d=>d.certifiedLanes===0).map(d=>d.segment),[4,5]);
assert.ok(localDecisions.filter(d=>d.segment!==4&&d.segment!==5).every(d=>d.certifiedLanes===d.requiredLanes));
console.log('Station-specific higher lane evidence retained; two competing seam spans unresolved, reversed input parity PASS');

// Raw directional lane counts are authoritative on explicitly one-way source
// ways. Unknown direction or conflicting lane tags must not authorize width
// expansion, even when the other carriageway supplies valid default evidence.
const directionalCases:[string,Partial<NarcoRoad>,number,boolean][]=[
 ['forward one',{oneway:'yes',sourceTags:{'lanes:forward':'1'}},1,true],
 ['raw forward one',{sourceTags:{oneway:'yes','lanes:forward':'1'}},1,true],
 ['reverse one',{oneway:'-1',sourceTags:{'lanes:backward':'1'}},1,true],
 ['consistent total',{oneway:'yes',lanes:1,sourceTags:{'lanes:forward':'1',lanes:'1'}},1,true],
 ['opposite zero',{oneway:'yes',sourceTags:{'lanes:forward':'1','lanes:backward':'0','lanes:both_ways':'0'}},1,true],
 ['three forward',{oneway:'yes',width:10,widthEvidence:{source:'osm_width',value:'10'},sourceTags:{'lanes:forward':'3'}},3,true],
 ['contradictory total',{oneway:'yes',lanes:2,sourceTags:{'lanes:forward':'1'}},2,false],
 ['opposite positive',{oneway:'yes',sourceTags:{'lanes:forward':'1','lanes:backward':'1'}},2,false],
 ['center positive',{oneway:'yes',sourceTags:{'lanes:forward':'1','lanes:both_ways':'1'}},2,false],
 ['missing direction',{sourceTags:{'lanes:forward':'1'}},2,false],
 ['invalid count',{oneway:'yes',sourceTags:{'lanes:forward':'one'}},2,false],
 ['missing active count',{oneway:'yes',sourceTags:{'lanes:backward':'0'}},2,false],
];
let failures:string[]=[];
for(const [name,change,count,valid] of directionalCases){
 const reverse=change.oneway==='-1';
 const first=road('a',reverse?[...a.coords].reverse():a.coords,{width:valid?4:7,widthEvidence:{source:'osm_width',value:valid?'4':'7'},...change});
 const sep=count===3?14:9;
 const second=road('b',[p(40,sep),p(0,sep)],{width:6.8,lanes:2,widthEvidence:{source:'osm_width',value:'6.8'}});
 // Use a two-lane explicitly evidenced peer, so own count can be evaluated
 // independently without a propagated higher unknown-side default.
 for(const roads of [[first,second],[second,first]]){
  const result=run(roads),ds=result.decisions.filter(d=>d.roadId==='a');
  try{assert.ok(ds.length>0,name+' must have finite median evidence');assert.ok(ds.every(d=>d.requiredLanes===count&&d.certifiedLanes===(valid?count:0)),name+' '+JSON.stringify(ds.map(d=>[d.requiredLanes,d.certifiedLanes])));assert.equal(result.widened,false);}catch(e){failures.push(String(e));}
 }
}
assert.deepEqual(failures,[]);
console.log('Directional source lane metadata: 12 cases, both input orders PASS');
// Direct protection of unmeasured directional metadata before width inference.
const rawSingle={...a,oneway:'yes',sourceTags:{'lanes:forward':'1'}};
const provisional=run([rawSingle,b]);
assert.ok(provisional.decisions.length>0&&provisional.decisions.every(d=>d.requiredLanes===(d.roadId==='a'?1:2)&&d.certifiedLanes===d.requiredLanes));
assert.ok(provisional.roads[0].medianLaneProfile?.halfWidths.every(h=>h===2));
assert.ok(provisional.roads[1].medianLaneProfile?.halfWidths.every(h=>h===3.2));
assert.ok(!inferCarriagewayDimensionContext([rawSingle,b],lat,lon,my,mx).singlePassages.has('a'),'raw directional dimensions cannot be provisional narrow-width candidates');
const invalidDirectional={...a,oneway:'yes',sourceTags:{'lanes:forward':'1','lanes:backward':'1'}};
const invalidProvisional=run([invalidDirectional,b]);
assert.equal(invalidProvisional.widened,false);
assert.ok(invalidProvisional.decisions.length>0&&invalidProvisional.decisions.every(d=>d.certifiedLanes===0));
const directionalHigh=road('a',[p(0,0),p(40,0)],{oneway:'yes',width:10,widthEvidence:{source:'osm_width',value:'10'},sourceTags:{'lanes:forward':'3'}});
const unknownHigh=road('b',[p(40,14),p(0,14)],{width:10,widthEvidence:{source:'osm_width',value:'10'}});
const highResult=run([directionalHigh,unknownHigh]);
assert.ok(highResult.decisions.length>0&&highResult.decisions.every(d=>d.certifiedLanes===3&&d.requiredLanes===3));
console.log('Directional raw protection: unknown peer expands only; contradictory data veto; finite higher peer inheritance PASS');

// A protected node must not veto the entire adjacent source span. The actual
// junction cross-section remains fixed; approach capacity can resume at the
// first independently supported station, subject to the canonical veto.
for(const reverse of [false,true]){
 const {roads,context}=resolved(reverse?[b,a]:[a,b]);
 for(const r of roads){const v=r.pts.find(p=>Math.abs(p.e)<1e-7)!;context.junctions.get(v.key)!.count=3;}
 const initial=deriveRoadEdgeDividers(roads,context,[],metric);
 assert.ok(proposeMedianLaneWidths(roads,initial,context,()=>false));
 for(const r of roads){const sections=r.pts.map((p,i)=>[p.e,r.medianLaneProfile!.halfWidths[i]]).sort((a,b)=>a[0]-b[0]);console.log('protected junction',r.road.id,sections);
 assert.equal(sections[0][1],r.halfW,'protected junction station retains width');
 assert.ok(sections[1][1]>=3.2-1e-6,'first clear station retains two-lane capacity');}
 const final=deriveRoadEdgeDividers(roads,context,[],metric),decisions=certifyMedianLanes(roads,final,context);
 assert.equal(decisions.filter(d=>d.certifiedLanes===2).length,8);
}

// Roundabout flags are broad phase only. Require known radial geometry and
// keep the entire buffered disk protected. The near-diagonal corner of the
// old square is not actual circulating pavement. Test both input orders.
for(const reverse of [false,true])for(const mode of ['clear-corner','unknown-ring','actual-overlap'] as const){
 const x=mode==='actual-overlap'?3.5:9.5;
 const ra=road('ra',[p(x,-4),p(x+40,-4)]),rb=road('rb',[p(x+40,5),p(x,5)]);
 const f=resolved(reverse?[rb,ra]:[ra,rb]);
 for(const r of f.roads){const i=r.pts[0].e<r.pts.at(-1)!.e?0:r.pts.length-2;r.segInRoundaboutZone[i]=true;}
 const context={...f.context,...(mode==='unknown-ring'?{}:{roundabouts:[{info:{cx:0,cz:-12},outerRadiusM:8}]})} as Parameters<typeof proposeMedianLaneWidths>[2];
 const initial=deriveRoadEdgeDividers(f.roads,context,[],metric);
 assert.ok(initial.length>0);proposeMedianLaneWidths(f.roads,initial,context,()=>false);
 const end=f.roads.find(r=>r.road.id==='ra')!;
 const w=end.medianLaneProfile!.halfWidths[0];console.log('roundabout clearance',mode,reverse,w);
 if(mode==='clear-corner')assert.ok(w>=3.2-1e-6,'outside radial exclusion must retain two lanes');
 else assert.equal(w,end.halfW,'unknown or intersecting ring stays protected');
 const cells=deriveRoadEdgeDividers(f.roads,context,[],metric),decisions=certifyMedianLanes(f.roads,cells,context);
 const d=decisions.find(d=>d.roadId==='ra'&&d.segment===0)!;
 if(mode==='clear-corner')assert.equal(d.certifiedLanes,2);
 else assert.equal(d.certifiedLanes,0);
}
// Ensure the station relaxation never bypasses structural span protection.
for(const mode of ['culvert','water','landing'] as const){
 const {roads,context}=resolved([a,b]);
 const r=roads[0],i=0;
 if(mode==='culvert')r.segIsCulvert[i]=true;
 if(mode==='water')r.pts[i].overCanal=true;
 if(mode==='landing')context.landings.set(r.pts[i].key,{nx:0,nz:1,scale:1});
 const cells=deriveRoadEdgeDividers(roads,context,[],metric);
 proposeMedianLaneWidths(roads,cells,context,()=>false);
 assert.equal(r.medianLaneProfile!.halfWidths[i],r.halfW,mode);
 assert.equal(r.medianLaneProfile!.halfWidths[i+1],r.halfW,mode);
}
console.log('Structural controls: culvert, water, landing spans remain unchanged PASS');

// Ordinary source-way splits are not physical intersections. A valid shared
// continuation must not pinch either of two adequately separated carriageways.
import {normalizeVehicleJunctions} from '../src/planet/roadContinuationNodes.ts';
for(const reverse of [false,true]){
 const input=[road('a1',[p(0,0),p(40,0)]),road('a2',[p(40,0),p(80,0)]),road('b1',[p(80,9),p(40,9)]),road('b2',[p(40,9),p(0,9)])];
 const {roads,context}=resolved(reverse?input.reverse():input);
 normalizeVehicleJunctions(context.junctions,roads,new Set());
 const seams=[...context.junctions.values()].filter(n=>n.continuation);assert.equal(seams.length,2);
 const cells=deriveRoadEdgeDividers(roads,context,[],metric);
 assert.ok(proposeMedianLaneWidths(roads,cells,context,()=>false));
 const widths=roads.map(r=>{const i=r.pts.findIndex(p=>Math.abs(p.e-40)<1e-6);return r.medianLaneProfile!.halfWidths[i];});
 console.log('ordinary split widths',reverse,widths);
 assert.ok(widths.every(w=>w>=3.2-1e-6),'artificial way seam must not pinch both lanes');
 const final=deriveRoadEdgeDividers(roads,context,[],metric);assert.ok(certifyMedianLanes(roads,final,context).every(d=>d.certifiedLanes===2));
}
// A shared width is physical, not an independent endpoint preference. Verify
// both canonical boundary points after a clearance rollback and reject unsafe
// seam widening even when only one side is blocked. Source maps stay unchanged.
for(const reverse of [false,true])for(const mode of ['blocked','explicit','junction','curved','curved-blocked'] as const){
 const bend=mode.startsWith('curved')?5:0;
 const input=[road('a1',[p(0,0),p(40,0)]),road('a2',[p(40,0),p(80,bend)],mode==='explicit'?{widthEvidence:{source:'osm_width',value:'4'}}:{}),road('b1',[p(80,9+bend),p(40,9)]),road('b2',[p(40,9),p(0,9)])];
 if(mode==='junction')input.push(road('branch',[p(40,0),p(40,-25)],{name:'Side road'}));
 const original=JSON.stringify(input);
 const {roads,context}=resolved(reverse?[...input].reverse():input);
 normalizeVehicleJunctions(context.junctions,roads,new Set());
 const node=[...context.junctions.values()].find(n=>Math.abs(n.e-40)<1e-6&&Math.abs(n.s)<1e-6)!;
 assert.ok(mode==='junction'?node.throughSection:node.continuation,mode+' has actual shared section');
 const snapshot=JSON.stringify([...context.junctions]);
 const obstacle=(mode==='blocked'||mode==='curved-blocked')?createMedianLaneObstacleQuery([[{x:37,z:2.5},{x:39,z:2.5},{x:39,z:3},{x:37,z:3}]]):()=>false;
 const cells=deriveRoadEdgeDividers(roads,context,[],metric);proposeMedianLaneWidths(roads,cells,context,obstacle);
 const a=roads.find(r=>r.road.id==='a1')!,b=roads.find(r=>r.road.id==='a2')!;
 const s=createRoadBoundaryPlan(a,context.junctions,context.landings).sections.at(-1)!,t=createRoadBoundaryPlan(b,context.junctions,context.landings).sections[0];
 assert.ok(Math.hypot(s.left.x-t.left.x,s.left.z-t.left.z)<1e-6,mode+' left seam continuity');
 assert.ok(Math.hypot(s.right.x-t.right.x,s.right.z-t.right.z)<1e-6,mode+' right seam continuity');
 assert.ok(Math.abs(Math.hypot(s.left.x-s.right.x,s.left.z-s.right.z)/s.scale-(mode==='curved'?6.4:4))<1e-6,mode+' expected width');
 assert.equal(JSON.stringify(input),original);assert.equal(JSON.stringify([...context.junctions]),snapshot);
 console.log('shared seam control',mode,reverse,Math.hypot(s.left.x-s.right.x,s.left.z-s.right.z)/s.scale);
}
// Arbitrary source split stations with unequal segmentation on opposing ways.
for(const split of [16,32,56,64])for(const reverse of [false,true]){
 const input=[road('a1',[p(0,0),p(split,0)]),road('a2',[p(split,0),p(80,0)]),road('b',[p(80,9),p(0,9)])];
 const {roads,context}=resolved(reverse?[...input].reverse():input);normalizeVehicleJunctions(context.junctions,roads,new Set());
 const cells=deriveRoadEdgeDividers(roads,context,[],metric);assert.ok(proposeMedianLaneWidths(roads,cells,context,()=>false));
 const final=deriveRoadEdgeDividers(roads,context,[],metric),d=certifyMedianLanes(roads,final,context);
 assert.ok(d.length>0&&d.every(d=>d.certifiedLanes===2),`split ${split}, reverse ${reverse}`);
 console.log('unequal source segmentation',split,reverse,d.length);
}

// A wide median pair is not certified through an unrelated crossing pavement.
for(const reverse of [false,true]){
 const ra=road('wide-a',[p(0,0),p(80,0)],{width:6.8,lanes:2,widthEvidence:{source:'osm_width',value:'6.8'}});
 const rb=road('wide-b',[p(80,12),p(0,12)],{width:6.8,lanes:2,widthEvidence:{source:'osm_width',value:'6.8'}});
 const crossing=road('cross',[p(36,-10),p(36,22)],{name:'Cross street',width:6,widthEvidence:{source:'osm_width',value:'6'},oneway:'no'});
 const input=[ra,rb,crossing],{roads,context}=resolved(reverse?input.reverse():input);
 const cells=deriveRoadEdgeDividers(roads,context,[],metric);proposeMedianLaneWidths(roads,cells,context,()=>false);
 const final=deriveRoadEdgeDividers(roads,context,[],metric),d=certifyMedianLanes(roads,final,context);
 // Independently known intersection envelope x=[33,39], along both straight corridors.
 const affected=d.filter(v=>{const r=roads.find(r=>r.road.id===v.roadId)!;const x=r.pts.slice(v.segment,v.segment+2).map(p=>p.e);return Math.min(...x)<39-1e-5&&Math.max(...x)>33+1e-5;});
 console.log('crossing-pavement certification',reverse,affected.map(v=>[v.roadId,v.segment,v.certifiedLanes]),'clear',d.filter(v=>v.certifiedLanes===2).length);
 assert.ok(affected.length>0&&affected.every(v=>v.certifiedLanes===0),'no lane certification through competing crossing pavement');
 assert.ok(d.some(v=>v.certifiedLanes===2),'unaffected stretches retain certification');
}
// A pre-existing full-width structural span also requires a support-aware
// certification veto; a proposal that did not resize it is not proof of safety.
for(const mode of ['culvert','water','landing','unknown-ring'] as const){
 const {roads,context}=resolved([road('a',a.coords,{width:6.8,lanes:2,widthEvidence:{source:'osm_width',value:'6.8'}}),road('b',b.coords,{width:6.8,lanes:2,widthEvidence:{source:'osm_width',value:'6.8'}})]);
 const r=roads[0];const initial=deriveRoadEdgeDividers(roads,context,[],metric);
 assert.ok(initial.length>0);assert.equal(proposeMedianLaneWidths(roads,initial,context,()=>false),false);
 // Use the initial witness set deliberately: final certificate must independently
 // reject a protected span even if an upstream cell survives unchanged.
 if(mode==='culvert')r.segIsCulvert[0]=true;
 if(mode==='water')r.pts[0].overCanal=true;
 if(mode==='landing')context.landings.set(r.pts[0].key,{nx:0,nz:1,scale:1});
 if(mode==='unknown-ring')r.segInRoundaboutZone[0]=true;
 const d=certifyMedianLanes(roads,initial,context);
 assert.equal(d.find(v=>v.roadId==='a'&&v.segment===0)?.certifiedLanes,0,mode);
 assert.ok(d.some(v=>v.certifiedLanes===2),mode+' unaffected capacity retained');
 assert.ok(r.medianLaneProfile!.halfWidths.every(w=>w===r.halfW),'measured dimensions preserved');
 console.log('final structural certification',mode,'PASS');
}

import {sidewalkOuterPoint} from '../src/planet/roadSidewalkBoundary.ts';
import {signedPolygonArea,subtractConvexPolygon} from '../src/planet/finitePolygonDifference.ts';
// R29: a provisional 4m/7m source split may become a common 6.4m seam
// only after independently rebuilding and certifying actual reciprocal cells.
const transitional=(distance=9,bend=0)=>[
 road('transition-a',[p(0,0),p(40,0)]),
 road('transition-b',[p(40,0),p(80,bend)],{width:7}),
 road('transition-peer',[p(80,distance+bend),p(40,distance),p(0,distance)])
];
function transitionTrial(input:NarcoRoad[],mode:string){
 const original=JSON.stringify(input),{roads,context}=resolved(input);
 normalizeVehicleJunctions(context.junctions,roads,new Set());
 const first=deriveRoadEdgeDividers(roads,context,[],metric);
 proposeMedianLaneWidths(roads,first,context,()=>false);
 const initial=deriveRoadEdgeDividers(roads,context,[],metric),before=certifyMedianLanes(roads,initial,context);
 const snap=JSON.stringify({roads,nodes:[...context.junctions]});
 const key=p(40,0).join(','),node=context.junctions.get(key)!;
 if(mode==='landing')context.landings.set(key,{} as never);
 if(mode==='zone')roads.find(r=>r.road.id==='transition-a')!.segInRoundaboutZone.fill(true);
 if(mode==='third')node.count=3;
 const stable=JSON.stringify({roads,nodes:[...context.junctions]});
 const aa0=roads.find(r=>r.road.id==='transition-a')!,bb0=roads.find(r=>r.road.id==='transition-b')!;
 const cap=(r:ResolvedRoadCorridor,i:number)=>createRoadBoundaryPlan(r,context.junctions,context.landings).span(i)!.quad;
 const overlap=(a:ReturnType<typeof cap>,b:ReturnType<typeof cap>)=>Math.abs(signedPolygonArea(a))-subtractConvexPolygon(a,b).reduce((sum,q)=>sum+Math.abs(signedPolygonArea(q)),0);
 if(mode==='clear'){assert.equal(node.count,2);assert.ok(overlap(cap(aa0,aa0.pts.length-2),cap(bb0,0))>.1,'old competing road endpoints');}
 const accepted=reconcileMedianWidthTransitions(roads,context,before,(r,c)=>deriveRoadEdgeDividers(r,c,[],metric),mode==='blocked'?()=>true:()=>false);
 const should=mode==='clear';assert.equal(accepted,should,mode);
 assert.equal(JSON.stringify(input),original,'source unchanged');
 if(!should){assert.equal(JSON.stringify({roads,nodes:[...context.junctions]}),stable,'rejected trial leaves all state unchanged');return;}
 assert.equal(node.count,1);assert.ok(node.continuation);assert.notEqual(snap,JSON.stringify({roads,nodes:[...context.junctions]}),'accepted trial changes topology');
 const aa=roads.find(r=>r.road.id==='transition-a')!,bb=roads.find(r=>r.road.id==='transition-b')!;
 const a=createRoadBoundaryPlan(aa,context.junctions,context.landings).sections.at(-1)!,b=createRoadBoundaryPlan(bb,context.junctions,context.landings).sections[0];
 for(const side of ['left','right'] as const)assert.ok(Math.hypot(a[side].x-b[side].x,a[side].z-b[side].z)<1e-6,'same seam vertices');
 assert.equal(a.halfW,3.2);assert.equal(b.halfW,3.2);
 assert.ok(Math.abs(overlap(cap(aa,aa.pts.length-2),cap(bb,0)))<1e-7,'no positive-area endpoint overlap');
 for(const left of [true,false]){const u=sidewalkOuterPoint(a,left,1.15),v=sidewalkOuterPoint(b,left,1.15);assert.ok(Math.hypot(u.x-v.x,u.z-v.z)<1e-6,'shared sidewalk outer edge');}
 const after=certifyMedianLanes(roads,deriveRoadEdgeDividers(roads,context,[],metric),context),known=new Map(after.map(d=>[`${d.roadId}:${d.segment}`,d]));
 for(const d of before)if(d.certifiedLanes===d.requiredLanes)assert.equal(known.get(`${d.roadId}:${d.segment}`)?.certifiedLanes,d.certifiedLanes);
 assert.equal(known.get(`${aa.road.id}:${aa.pts.length-2}`)?.certifiedLanes,2);assert.equal(known.get(`${bb.road.id}:0`)?.certifiedLanes,2);
 console.log('R29 transition certified',mode,before.filter(d=>d.certifiedLanes===2).length,after.filter(d=>d.certifiedLanes===2).length);
}
for(const reverse of [false,true]){const input=transitional();transitionTrial(reverse?input.reverse():input,'clear');}
for(const reverse of [false,true]){const input=transitional(9,4);transitionTrial(reverse?input.reverse():input,'clear');}
for(const mode of ['blocked','landing','zone','third'])transitionTrial(transitional(),mode);
transitionTrial(transitional(6),'tight');
const protectedInput=transitional();protectedInput[0]={...protectedInput[0],lanes:1,widthEvidence:{source:'osm_width',value:'4'}};transitionTrial(protectedInput,'measured');
console.log('R29 four straight/curved accepted input-order controls and six transactional negative controls PASS');

// R30: a dense chunk must not suppress every valid transition because an
// unrelated ninth candidate exists. Distinct corridor groups are spatially
// disjoint. Preserve physical caps, rejection state and deterministic budget.
for(const mode of ['clear','blocked','budget'] as const)for(const reverse of [false,true]){
 const count=mode==='budget'?33:9;
 const input=Array.from({length:count},(_,i)=>{
  const x=i*120,name=`Independent divided corridor ${i}`;
  return [road(`dense-${i}-a`,[p(x,0),p(x+40,0)],{name}),road(`dense-${i}-b`,[p(x+40,0),p(x+80,0)],{name,width:7}),road(`dense-${i}-peer`,[p(x+80,9),p(x+40,9),p(x,9)],{name})];
 }).flat();if(reverse)input.reverse();
 const original=JSON.stringify(input),{roads,context}=resolved(input);normalizeVehicleJunctions(context.junctions,roads,new Set());
 const blocked=mode==='blocked'?createMedianLaneObstacleQuery([[{x:518,z:2.5},{x:519,z:2.5},{x:519,z:3},{x:518,z:3}]]):()=>false;
 const initial=deriveRoadEdgeDividers(roads,context,[],metric);proposeMedianLaneWidths(roads,initial,context,blocked);
 const before=certifyMedianLanes(roads,deriveRoadEdgeDividers(roads,context,[],metric),context,blocked);
 const keys=Array.from({length:count},(_,i)=>p(i*120+40,0).join(','));assert.ok(keys.every(k=>context.junctions.get(k)?.count===2));
 const capOverlap=(i:number)=>{
  const a=roads.find(r=>r.road.id===`dense-${i}-a`)!,b=roads.find(r=>r.road.id===`dense-${i}-b`)!;
  const x=createRoadBoundaryPlan(a,context.junctions,context.landings).span(a.pts.length-2)!.quad,y=createRoadBoundaryPlan(b,context.junctions,context.landings).span(0)!.quad;
  return Math.abs(signedPolygonArea(x))-subtractConvexPolygon(x,y).reduce((sum,q)=>sum+Math.abs(signedPolygonArea(q)),0);
 };
 const overlaps=keys.map((_,i)=>capOverlap(i));assert.ok(overlaps.every(v=>v>.1));
 let trials=0;
 const accepted=reconcileMedianWidthTransitions(roads,context,before,(r,c)=>{trials++;return deriveRoadEdgeDividers(r,c,[],metric);},blocked);
 const after=certifyMedianLanes(roads,deriveRoadEdgeDividers(roads,context,[],metric),context,blocked),known=new Map(after.map(d=>[`${d.roadId}:${d.segment}`,d]));
 const limit=Math.min(32,Math.max(1,Math.floor(24000/roads.reduce((sum,r)=>sum+r.pts.length-1,0))));
 const expected=mode==='budget'?keys.slice().sort().slice(0,limit):keys.filter((_,i)=>mode!=='blocked'||i!==4);
 const actual=keys.filter(k=>context.junctions.get(k)?.continuation);
 console.log('R30 dense transition candidates',mode,reverse,'accepted',actual.length,'trials',trials,'limit',limit,'certified before/after',before.filter(d=>d.certifiedLanes===2).length,after.filter(d=>d.certifiedLanes===2).length);
 assert.ok(accepted);assert.deepEqual(actual.slice().sort(),expected.slice().sort());assert.ok(trials<=limit);
 for(let i=0;i<count;i++)assert.ok(Math.abs(capOverlap(i)-(expected.includes(keys[i])?0:overlaps[i]))<1e-6,'physical cap overlap parity '+i);
 for(const d of before)if(d.certifiedLanes===d.requiredLanes)assert.equal(known.get(`${d.roadId}:${d.segment}`)?.certifiedLanes,d.certifiedLanes);
 assert.equal(JSON.stringify(input),original);
}
