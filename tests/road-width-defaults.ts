/**
 * File: tests/road-width-defaults.ts — real-world reference width policy regression.
 * Engineering layer; deterministic synthetic WGS84 and metre inputs, no survey/IO.
 * Depends on node assert, roadWidthDefaults.mjs, roadDimensionPolicy.ts,
 * chunkRoadBuilder.ts, localWgs84Metric.ts, worldRegistryTypes.ts.
 * Consumer validateGeometry.mjs. Preserve explicit widths and legacy estimates,
 * verify actual emitted top vertices against the new provisional fallback.
 * v0.1.121 checks normalized short-way split width, measured controls and both source orders.
 * v0.1.120 separates measured one-lane and default two-lane physical widths;
 * preserves original explicit narrow probes, tests new pavement edges and lane paint.
 * v0.1.112 tests tertiary source subdivision and non-pedestrian reservation.
 * v0.1.111 tests short connected source subdivision width and mesh/support parity.
 * v0.1.110 paired width inference with arbitrary identity, actual emitted mesh/support,
 * negative source controls and exact archived witnesses. Knowledge world-reconstruction.md; CHANGELOG v0.1.50. Candidate.
 * Imports broad-paired-widths.ts for separate broad width context and native boundaries;
 * reciprocal-width-coverage.ts, reciprocal-segment-coverage.ts and
 * reciprocal-station-coverage.ts reject unilateral or non-shared station
 * evidence before admission. narrow-mutual-stations.ts checks the same
 * finite geometry in the legacy narrow-width path and archived source group.
 * integrated-carriageway-reconciliation.ts covers combined physical fits and source protections.
 */
import './broad-paired-widths.ts';
import './reciprocal-width-coverage.ts';
import './reciprocal-segment-coverage.ts';
import './reciprocal-station-coverage.ts';
import './narrow-mutual-stations.ts';
import './integrated-carriageway-reconciliation.ts';
import './median-lane-reconstruction.ts';
import './median-lane-paint.ts';
import './parked-vehicle-lane-slots.ts';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {inferNarrowCarriageways} from '../src/planet/pairedCarriagewayDimensions.ts';
import {deckTriangleElevation} from '../src/planet/pedestrianDeckSupport.ts';
import {shouldDrawOpposingCenterline} from '../src/planet/roadMarkingPolicy.ts';
import {fallbackRoadWidthM,fallbackLaneWidthM} from '../src/world/roadWidthDefaults.mjs';
import {resolveRoadDimensions} from '../src/planet/roadDimensionPolicy.ts';
import {buildChunkRoadsGeometry} from '../src/planet/chunkRoadBuilder.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';
import type {NarcoChunkData,NarcoRoad} from '../src/world/worldRegistryTypes.ts';
const ft=.3048,lat=17.5,lon=-88.2,{metersPerLat:my,metersPerLon:mx}=localWgs84Metric(lat);
const source:NarcoRoad={id:'fixture',name:'Fixture',ref:'',highway:'primary',bridge:false,width:0,surface:'concrete',coords:[[lat,lon],[lat-.0002,lon]]};
const chunk:NarcoChunkData={id:'fixture',row:0,col:0,bounds:{minLat:lat-.01,maxLat:lat+.01,minLon:lon-.01,maxLon:lon+.01},roads:[],buildings:[],waterways:[],naturalAreas:[],pois:[]};
assert.equal(fallbackRoadWidthM('primary'),7.2);
assert.equal(fallbackRoadWidthM('secondary'),22*ft);
assert.equal(fallbackRoadWidthM('residential'),18*ft);
assert.equal(fallbackRoadWidthM('living_street'),14*ft);
assert.equal(fallbackRoadWidthM('service','alley'),10*ft);
assert.equal(fallbackRoadWidthM('service','driveway'),10*ft);
assert.equal(fallbackRoadWidthM('primary','','yes'),3.6);
assert.equal(fallbackLaneWidthM('primary'),3.6);
assert.equal(fallbackLaneWidthM('residential'),10*ft);
assert.equal(resolveRoadDimensions({...source,width:4,widthEvidence:{source:'osm_width',value:'4'}}).widthM,4);
assert.equal(resolveRoadDimensions({...source,width:7,widthEvidence:{source:'osm_lanes_estimate',value:'2'}}).widthM,7);
assert.equal(resolveRoadDimensions({...source,width:5}).widthM,8.4,'unclassified historical estimate retained');
for(const [road,expected] of [
 [source,7.2],
 [{...source,highway:'residential',width:6,widthEvidence:{source:'type_estimate',value:'6'} as const},18*ft],
 [{...source,highway:'service',service:'alley',width:4.2},10*ft]
] as const){
 const d=resolveRoadDimensions(road);assert.equal(d.basis,'class-default');assert.equal(d.widthM,expected);
 const built=buildChunkRoadsGeometry({...chunk,roads:[road]},lat,lon,my,mx,{sampleElevation:()=>2});
 assert.ok(built.concreteRoad);
 const pos=built.concreteRoad.getAttribute('position');
 const measured=Math.hypot(pos.getX(1)-pos.getX(0),pos.getZ(1)-pos.getZ(0));
 assert.ok(Math.abs(measured-expected)<.003,'physical top width '+measured+' expected '+expected);
 assert.ok(built.strips.some(s=>s.kind==='road'&&s.roadWidthM===expected&&s.triangles?.length===2));
 built.concreteRoad.dispose();
}
console.log('Reference-based provisional carriageway widths, source priority and physical mesh width PASS');

 // Same global algorithm for arbitrary synthetic identities and actual Belize
 // archive. The old standalone road-class control above remains unchanged.
 const coord=(x:number,z:number):[number,number]=>[lat-z/my,lon+x/mx];
 const a:NarcoRoad={...source,id:'pair-a',name:'Any divided road',highway:'secondary',width:4,coords:[coord(0,0),coord(60,0)]};
 const b:NarcoRoad={...a,id:'pair-b',coords:[coord(60,8.2),coord(25,8.2),coord(0,8.2)]};
 const input={...chunk,roads:[a,b]};
 const paired=inferNarrowCarriageways(input.roads,lat,lon,my,mx);
 assert.deepEqual([...paired].sort(),['pair-a','pair-b']);
 assert.equal(resolveRoadDimensions(a).widthM,7.4);
 assert.equal(resolveRoadDimensions(a,true).widthM,4);
 assert.equal(resolveRoadDimensions({...a,width:7,widthEvidence:{source:'osm_width',value:'7'}},true).widthM,7);
 for(const other of [{...b,oneway:'no'},{...b,name:'Other street'},{...b,coords:[coord(0,8.2),coord(60,8.2)]},{...b,coords:[coord(30,-20),coord(30,20)]},{...b,coords:[coord(60,0),coord(0,0)]}])
  assert.equal(inferNarrowCarriageways([a,other],lat,lon,my,mx).has(a.id),false);
 // The owner's revised rule supersedes the unknown-width four-metre
 // rendered expectation, not the measured single-lane protection.
 // Exercise both with the same geography and independent physical ray probes.
 const measuredSingle=(r:NarcoRoad):NarcoRoad=>({...r,lanes:1,widthEvidence:{source:'osm_width',value:'4'}});
 for(const measured of [false,true]){
 const rendered=buildChunkRoadsGeometry(measured?{...input,roads:input.roads.map(measuredSingle)}:input,lat,lon,my,mx,{sampleElevation:()=>2});
 assert.ok(rendered.concreteRoad&&rendered.turf);
 assert.ok(rendered.corridor.roads.every(r=>r.width===4),'source estimate stays unchanged');
 assert.ok(rendered.corridor.roads.every(r=>r.medianLaneProfile&&r.medianLaneProfile.laneCounts.every(n=>n===(measured?1:2))));
 const material=new T.MeshBasicMaterial({side:T.DoubleSide});
 const roadMesh=new T.Mesh(rendered.concreteRoad,material),grassMesh=new T.Mesh(rendered.turf,material);
 const h=measured?2:3.2;
 for(const x of [5,24.99,25.01,40,55])for(const [z,roadExpected] of [[0,true],[1.9,true],[2.1,!measured],[4.1,false],[6.1,!measured],[6.3,true],[8.2,true],[-h-.1,false],[-h+.1,true],[h-.1,true],[h+.1,false],[8.2-h-.1,false],[8.2-h+.1,true],[8.2+h-.1,true],[8.2+h+.1,false]] as const){
  const ray=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0));
  const hit=ray.intersectObject(roadMesh).find(h=>h.face&&h.face.normal.y>.5);
  const [la,lo]=coord(x,z);
  const support=rendered.strips.some(s=>s.kind==='road'&&deckTriangleElevation(s.triangles??[],la,lo)!==null);
  assert.equal(Boolean(hit),roadExpected,'paired road mesh '+measured+' '+x+','+z);assert.equal(support,roadExpected,'paired road support');
  if(z===4.1)assert.ok(ray.intersectObject(grassMesh).some(h=>h.face&&h.face.normal.y>.5),'full seam turf');
 }
 assert.equal(rendered.laneYellow,null,'paired roads must not acquire opposing paint');
 if(!measured)assert.ok(rendered.laneWhite,'two-lane separators must be emitted');
 if(rendered.laneWhite){
  const paint=new T.Mesh(rendered.laneWhite,material);
  for(const z of [0,8.2])assert.equal(new T.Raycaster(new T.Vector3(30,10,z),new T.Vector3(0,-1,0)).intersectObject(paint).length>0,!measured,'lane separator at centre of carriageway');
 }
 for(const v of Object.values(rendered))if(v instanceof T.BufferGeometry)v.dispose();material.dispose();
 }
 const pack=JSON.parse(fs.readFileSync('public/narco-world/regions/belize/chunk_packs/pack_r8_c5.json','utf8')) as Record<string,NarcoChunkData>;
 const actual=Object.values(pack).find(c=>['w_979913182','w_30753322'].every(id=>c.roads.some(r=>r.id===id)));
 assert.ok(actual,'recording corridor source chunk');
 const evidence=inferNarrowCarriageways(actual.roads,lat,lon,my,mx);
 for(const id of ['w_979913182','w_30753322']){
  const r=actual.roads.find(r=>r.id===id)!;
  assert.equal(r.width,4);assert.ok(evidence.has(id),'actual source corroboration '+id);
  assert.equal(resolveRoadDimensions(r,evidence.has(id)).widthM,4);
 }
 console.log('Global paired carriageway source evidence, actual pavement gap, mesh/support and archive controls PASS');

 // Source subdivision invariance: short directly corroborated links inherit
 // the evidence length of their connected same-width corridor, not a new
 // class-wide width at each archive split. Negative short isolated control.
 const shortA={...a,id:'short-a',coords:[coord(0,0),coord(3,0)]};
 const longA={...a,id:'long-a',coords:[coord(3,0),coord(60,0)]};
 const shortB={...b,id:'short-b',coords:[coord(3,8.2),coord(0,8.2)]};
 const longB={...b,id:'long-b',coords:[coord(60,8.2),coord(3,8.2)]};
 const split=[shortA,longA,shortB,longB];
 assert.equal(inferNarrowCarriageways([shortA,shortB],lat,lon,my,mx).size,0);
 assert.equal(inferNarrowCarriageways(split,lat,lon,my,mx).size,4);
 // A normalized ordinary continuation is not a junction. Unknown divided
 // ways retain the full 6.4m cross-section across the short link; independently
 // measured 4m single-lane ways remain unchanged. Probe the same positions
 // in both source orders, and check actual rendered and physical road edges.
 for(const reverse of [false,true])for(const measured of [false,true]){
 const roads=measured?split.map(measuredSingle):[...split];
 const splitMesh=buildChunkRoadsGeometry({...chunk,roads:reverse?roads.reverse():roads},lat,lon,my,mx,{sampleElevation:()=>2});
 assert.ok(splitMesh.concreteRoad,'split pavement mesh');
 // pairedSinglePassage is the unsourced-width inference flag, not a
 // physical median membership flag. Explicit dimensions bypass inference.
 assert.ok(splitMesh.corridor.roads.every(r=>r.width===4&&r.pairedSinglePassage===!measured),'split source width/inference: '+JSON.stringify({measured,reverse,roads:splitMesh.corridor.roads.map(r=>({id:r.road.id,width:r.width,inferred:r.pairedSinglePassage,lanes:r.medianLaneProfile?.laneCounts}))}));
 assert.ok(splitMesh.corridor.roads.every(r=>r.medianLaneProfile?.laneCounts.every(n=>n===(measured?1:2))),'split lane capacity');
 const splitMat=new T.MeshBasicMaterial({side:T.DoubleSide}),splitRoad=new T.Mesh(splitMesh.concreteRoad,splitMat);
 const h=measured?2:3.2;
 for(const x of [1,2.99,3,3.01,8,40,55])for(const [z,expected] of [[1.9,true],[2.1,!measured],[4.1,false],[6.1,!measured],[6.3,true],[-h-.1,false],[-h+.1,true],[h-.1,true],[h+.1,false],[8.2-h-.1,false],[8.2-h+.1,true],[8.2+h-.1,true],[8.2+h+.1,false]] as const){
  const hit=new T.Raycaster(new T.Vector3(x,10,z),new T.Vector3(0,-1,0)).intersectObject(splitRoad).find(h=>h.face&&h.face.normal.y>.5);
  assert.equal(Boolean(hit),expected,'width discontinuity at split '+measured+','+reverse+' '+x+','+z);
  const [la,lo]=coord(x,z);
  assert.equal(splitMesh.strips.some(s=>s.kind==='road'&&deckTriangleElevation(s.triangles??[],la,lo)!==null),expected,'split physical support');
 }
 assert.equal(splitMesh.laneYellow,null);
 for(const v of Object.values(splitMesh))if(v instanceof T.BufferGeometry)v.dispose();splitMat.dispose();
 }
 assert.equal(resolveRoadDimensions({...a,oneway:'yes'}).widthM,4);
 assert.equal(resolveRoadDimensions({...a,lanes:1}).widthM,4);
 assert.equal(resolveRoadDimensions({...a,lanes:2,oneway:'yes'}).widthM,7.4);
 assert.equal(shouldDrawOpposingCenterline({...a,id:'unseen-world-road'}),false);
 assert.equal(shouldDrawOpposingCenterline({...a,oneway:'no'}),true);
 console.log('Global short-way subdivision invariance, one-lane widths and paint evidence PASS');

 // Source class is not pedestrian semantics. Different subdivisions of the
 // opposite tertiary road cannot leave synthetic inner sidewalks.
 const ta={...a,id:'tertiary-a',highway:'tertiary' as const},tb={...b,id:'tertiary-b',highway:'tertiary' as const};
 for(const measured of [false,true]){
 const tertiary=buildChunkRoadsGeometry({...chunk,roads:measured?[ta,tb].map(measuredSingle):[ta,tb]},lat,lon,my,mx,{sampleElevation:()=>2});
 assert.ok(tertiary.corridor.roads.every(r=>r.medianLaneProfile?.laneCounts.every(n=>n===(measured?1:2))));
 assert.ok(tertiary.turf&&tertiary.concreteRoad);
 const tm=new T.MeshBasicMaterial({side:T.DoubleSide}),grass=new T.Mesh(tertiary.turf,tm);
 for(const x of [5,24.99,25.01,55]){
  for(const z of measured?[2.2,4.1,6]:[3.4,4.1,4.8]){
   const [la,lo]=coord(x,z);
   assert.ok(tertiary.strips.some(s=>s.kind==='median'&&deckTriangleElevation(s.triangles??[],la,lo)!==null),'tertiary median support');
   assert.ok(!tertiary.strips.some(s=>s.kind==='sidewalk'&&deckTriangleElevation(s.triangles??[],la,lo)!==null),'inner tertiary sidewalk');
  }
  assert.ok(new T.Raycaster(new T.Vector3(x,10,4.1),new T.Vector3(0,-1,0)).intersectObject(grass).length);
  for(const z of measured?[-2.6,10.8]:[-3.8,12]){
   const [la,lo]=coord(x,z);
   assert.ok(tertiary.strips.some(s=>s.kind==='sidewalk'&&deckTriangleElevation(s.triangles??[],la,lo)!==null),'outer pedestrian route preserved');
  }
 }
 assert.ok(tertiary.corridor.roads.every(r=>r.leftEdgeMode.includes('median')||r.rightEdgeMode.includes('median')),'tertiary side classification');
 for(const g of Object.values(tertiary))if(g instanceof T.BufferGeometry)g.dispose();tm.dispose();
 }
