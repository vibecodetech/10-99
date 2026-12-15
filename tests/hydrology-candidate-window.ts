/**
 * File: tests/hydrology-candidate-window.ts — exact broad-phase parity.
 * Isolated seeded fixtures, no IO or live terrain claims. Uses node:assert/strict,
 * src/world/hydrologySegmentMetric.ts and hydrologyCandidateWindow.ts.
 * Consumer scripts/validateGeometry.mjs. WGS84 degrees, metres; failures throw.
 * Tests ordered hit equivalence and invalidation. Implemented R211.
 * See r211-release-audit.md and CHANGELOG.md.
 */
import assert from 'node:assert/strict';
import {HydrologyCandidateWindow} from '../src/world/hydrologyCandidateWindow.ts';
import {CoastlineVertexIndex} from '../src/world/coastlineVertexIndex.ts';
import {HydrologyMetricQuery,hydrologyMetricEndpoints,type HydrologyMetricEndpoints} from '../src/world/hydrologySegmentMetric.ts';

let state=42;
const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
let checks=0,removed=0;
const wrap=(lon:number)=>(lon+540)%360-180;
for(const [lat,lon] of [[17.49,-88.19],[0,179.99999],[89.9999,55],[-89.9999,-60],[-43,0]]){
 // Mix long, nearby, degenerate and far candidates. Longitude wrap must
 // only invalidate cached membership, never change segment selection.
 const segments=Array.from({length:150},(_,i)=>{
  const y=Math.min(90,Math.max(-90,lat+(random()-.5)*.02));
  const x=wrap(lon+(random()-.5)*.02);
  return hydrologyMetricEndpoints(y,x,i%5===0?lat:y,i%7===0?lon:wrap(x+.001));
 });
 const window=new HydrologyCandidateWindow<HydrologyMetricEndpoints>();
 for(const radius of [55,550,0,1000]){
  for(let i=0;i<80;i++){
   const y=lat+(random()-.5)*.00008,x=wrap(lon+(random()-.5)*.00008);
   const frame=new HydrologyMetricQuery(y,x);
   const list=i===40?segments.slice().reverse():segments;
   const candidates=window.select(list,y,x,radius,frame);
   // Compare every eligible segment in original order, not only the nearest.
   const exact=(s:HydrologyMetricEndpoints)=>{
    const hit=frame.distance(s,undefined,radius);
    return hit!==null&&hit.distSq<=radius*radius;
   };
   assert.deepEqual(candidates.filter(exact),list.filter(exact));
   removed+=list.length-candidates.length;checks++;
  }
 }
}
assert.ok(removed>0);
console.log('HYDROLOGY_WINDOW_PASS',JSON.stringify({checks,removed}));

// R213 exact directed corners, source splits, duplicate and retired edges,
// unresolved branch and reversed direction. No real-location survey claim.
const edge=(a:readonly [number,number],b:readonly [number,number])=>({
 lat1:a[0],lon1:a[1],lat2:b[0],lon2:b[1],...hydrologyMetricEndpoints(...a,...b)
});
const before=edge([0,-.001],[0,0]),after=edge([0,0],[.001,0]);
const query=new HydrologyMetricQuery(0,.0001);
assert.equal(query.distance(before)!.t,1);
assert.equal(query.distance(before)!.sign,1,'baseline tangent extension chooses land');
for(const order of [[before,after],[after,before]]){
 const topology=new CoastlineVertexIndex<typeof before>();
 for(const item of order)topology.add(item);
 assert.equal(topology.signAt(before,1,query,()=>true),-1);
 assert.equal(topology.signAt(after,0,query,()=>true),-1);
 topology.add(edge([0,-.001],[0,0]));
 assert.equal(topology.signAt(before,1,query,()=>true),-1,'exact duplicate');
 const branch=edge([0,0],[-.001,0]);topology.add(branch);
 assert.equal(topology.signAt(before,1,query,()=>true),undefined,'unresolved branch');
 assert.equal(topology.signAt(before,1,query,s=>s!==branch),-1,'retired branch');
 assert.equal(topology.signAt(before,.5,query,()=>true),undefined,'interior unchanged');
}
const reverseA=edge([.001,0],[0,0]),reverseB=edge([0,0],[0,-.001]);
const reverse=new CoastlineVertexIndex<typeof before>();
reverse.add(reverseA);reverse.add(reverseB);
assert.equal(reverse.signAt(reverseA,1,query,()=>true),1);
const seamA=edge([0,179.999],[0,180]),seamB=edge([0,-180],[.001,-180]);
const seam=new CoastlineVertexIndex<typeof before>();seam.add(seamA);seam.add(seamB);
assert.equal(seam.signAt(seamA,1,new HydrologyMetricQuery(0,-179.9999),()=>true),-1);
console.log('COAST_VERTEX_TOPOLOGY_PASS');
