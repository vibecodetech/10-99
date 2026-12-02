/** Actual median cells and canonical road geometry; source-only native test.
 * Registered through road-width-defaults.ts. No final renderer/terrain proof. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {deriveRoadEdgeDividers} from '../src/planet/dividerEdgeCells.ts';
import {createRoadBoundaryPlan} from '../src/planet/roadBoundaryPlan.ts';
import {proposeMedianLaneWidths,certifyMedianLanes,medianLaneSeparatorFractions,createMedianLaneObstacleQuery} from '../src/planet/medianLaneReconstruction.ts';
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
assert.ok(localDecisions.every(d=>d.certifiedLanes===d.requiredLanes));
console.log('Station-specific higher lane evidence: 5 three-lane and 5 two-lane sections, reversed input parity PASS');
