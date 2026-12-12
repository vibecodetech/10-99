/**
 * File: tests/hydrology-metric-bounds.ts — finite-chord conservative rejection.
 * Purpose: compare bounded and unbounded production distance with the frozen R190 projection.
 * Engineering CPU fixture; owns deterministic coordinates and ranking controls.
 * Depends on ../src/world/hydrologySegmentMetric.ts, ../src/geodesy/wgs84.ts, node:assert/strict.
 * Consumer scripts/validateGeometry.mjs. WGS84 degrees, ENU metres, m².
 * Tests both directions, degenerate and far-side segments, polar/dateline
 * charts, zero/near-edge/large radii and width-aware ranking. No timing gate,
 * persisted assets, physical survey, browser, or network calls.
 * R193: independent frozen projection detects drift shared by both production modes.
 * Knowledge r192-hydrology-query-audit.md, r193-release-audit.md; CHANGELOG v0.1.146-alpha.
 * Status: staged candidate; full archived-index integration pending.
 */
import assert from 'node:assert/strict';
import {HydrologyMetricQuery,hydrologyMetricEndpoints,type HydrologyMetricEndpoints} from '../src/world/hydrologySegmentMetric.ts';
import {geodeticToEcef,getEnuBasis} from '../src/geodesy/wgs84.ts';

/** Frozen R190 finite-chord reference (Git blob 0fa3ec2b14ca08f34e97e09c693c932a967d9679).
 * Retain the original arithmetic and rejection order; do not call the revised metric. */
function originalProjection(lat:number,lon:number){
 const o=geodeticToEcef(lat,lon,0),{east,north,up}=getEnuBasis(lat,lon);
 return ({a,b}:HydrologyMetricEndpoints)=>{
  const ax0=a.x-o.x,ay0=a.y-o.y,az0=a.z-o.z;
  const bx0=b.x-o.x,by0=b.y-o.y,bz0=b.z-o.z;
  // Keep the pre-R192 far-side rejection before the tangent projection.
  if(ax0*up.x+ay0*up.y+az0*up.z< -6000000||bx0*up.x+by0*up.y+bz0*up.z< -6000000)return null;
  const ax=ax0*east.x+ay0*east.y+az0*east.z;
  const ay=ax0*north.x+ay0*north.y+az0*north.z;
  const bx=bx0*east.x+by0*east.y+bz0*east.z;
  const by=bx0*north.x+by0*north.y+bz0*north.z;
  const dx=bx-ax,dy=by-ay,lenSq=dx*dx+dy*dy;
  if(lenSq<.01)return null;
  // The frozen finite-segment clamp and directed side calculation are exact.
  const t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/lenSq));
  const px=ax+t*dx,py=ay+t*dy;
  return {distSq:px*px+py*py,sign:dy*ax-dx*ay>=0?1:-1,t};
 };
}
let original:ReturnType<typeof originalProjection>;
let seed=0x524192,checks=0,rejected=0,eligible=0;
const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const lon=(x:number)=>((x+180)%360+360)%360-180;
const lat=(x:number)=>Math.max(-90,Math.min(90,x));
const scratch={distSq:0,sign:0,t:0};
/** Compare complete result for every admitted segment, including direction/t. */
function check(q:HydrologyMetricQuery,s:HydrologyMetricEndpoints,r:number){
 const full=original(s);assert.deepEqual(q.distance(s),full);const bounded=q.distance(s,scratch,r);
 if(full&&full.distSq<=r*r){assert.deepEqual(bounded,full);eligible++;}
 if(bounded){assert.deepEqual(bounded,full);}
 else if(full){assert.ok(full.distSq>r*r,'Conservative rejection removed an eligible chord');rejected++;}
 checks++;
}
for(const [a,b] of [[0,0],[17.4954,-88.187],[45,179.9999],[-45,-179.9999],[89.8,45],[-89.8,-45],[90,180],[-90,-180]]){
 const q=new HydrologyMetricQuery(a,b);original=originalProjection(a,b);
 for(let i=0;i<4000;i++){
  const scale=i%4===0?180:i%4===1?.1:.01;
  const p=[lat(a+(rand()-.5)*scale),lon(b+(rand()-.5)*scale)] as const;
  const z=[lat(a+(rand()-.5)*scale),lon(b+(rand()-.5)*scale)] as const;
  const s=hydrologyMetricEndpoints(...p,...z);
  const full=original(s);const radii=[0,1,55,550,5000,1e8,Infinity];
  if(full){const d=Math.sqrt(full.distSq);radii.push(d,d+1e-6,Math.max(0,d-1e-6));}
  for(const r of radii){check(q,s,r);check(q,{a:s.b,b:s.a},r);}
 }
 // Zero-length chords, near-center crossing and antipodal endpoint.
 for(const s of [hydrologyMetricEndpoints(a,b,a,b),hydrologyMetricEndpoints(lat(a-.001),lon(b-.001),lat(a+.001),lon(b+.001)),hydrologyMetricEndpoints(-a,lon(b+180),a,b)])for(const r of [0,55,550,Infinity])check(q,s,r);
}
assert.throws(()=>new HydrologyMetricQuery(0,0).distance(hydrologyMetricEndpoints(0,0,0,1),scratch,NaN),RangeError);
assert.throws(()=>new HydrologyMetricQuery(0,0).distance(hydrologyMetricEndpoints(0,0,0,1),scratch,-1),RangeError);
/** Independently preserve the existing width-aware ranking, including strict
 * first-winner ties and wide segments beyond the default search radius. */
const q=new HydrologyMetricQuery(0,0);
const channels=[{s:hydrologyMetricEndpoints(-.001,.0009,.001,.0009),width:150},{s:hydrologyMetricEndpoints(-.001,.0003,.001,.0003),width:5},{s:hydrologyMetricEndpoints(-.001,.0009,.001,.0009),width:150}];
function rank(bounded:boolean){let best=Infinity,selected=-1,t=0,distSq=0;for(const [i,c] of channels.entries()){
 const r=Math.max(55,c.width),hit=q.distance(c.s,scratch,bounded?r:Infinity);
 if(!hit||hit.distSq>Math.max(55*55,c.width*c.width))continue;
 const score=Math.sqrt(hit.distSq)-c.width;
 if(score<best){best=score;selected=i;t=hit.t;distSq=hit.distSq;}
 }return {selected,t,distSq,best};}
assert.deepEqual(rank(true),rank(false));assert.equal(rank(true).selected,0);
assert.ok(rejected>0&&eligible>0);console.log(JSON.stringify({status:'PASS',checks,rejected,eligible,rankingControls:2,invalidControls:2}));
