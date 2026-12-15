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
