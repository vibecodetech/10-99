import assert from 'node:assert/strict';
import {planShortBridgeSupports} from '../src/planet/shortBridgeSupportPlan.ts';
import {localWgs84Metric} from '../src/geodesy/localWgs84Metric.ts';

// Exact archived source coordinates, pack_r8_c5.json, chunk bz_r89_c58.
// The local metric computes plan lengths; these are not surveyed dimensions.
const records = [
  {id:'w_279042011', name:'Orange Street', width:8, coords:[[17.494762,-88.18861],[17.494756,-88.188572]]},
  {id:'w_279041855', name:'Church Street', width:7, coords:[[17.494225,-88.188676],[17.494229,-88.188719]]},
  {id:'w_279042066', name:'Water Lane', width:4, coords:[[17.495401,-88.188402],[17.495406,-88.188423]]},
  {id:'w_947458863', name:'Water Lane', width:4, coords:[[17.495406,-88.188423],[17.495409,-88.188434]]},
];
function check(length:number,width:number) {
  const p = planShortBridgeSupports(length,width,2,false);
  assert.ok(p);
  const [a,b] = p.abutments;
  assert.equal(p.abutments.length,2);
  assert.ok(a.stationM-a.depthM/2 >= -1e-9);
  assert.ok(b.stationM+b.depthM/2 <= length+1e-9);
  assert.ok(a.stationM+a.depthM/2 <= b.stationM-b.depthM/2);
  assert.ok(p.clearOpeningM >= length*.6-1e-9);
  assert.equal(a.widthM,width);assert.equal(b.widthM,width);
  assert.ok(Math.abs(a.stationM+b.stationM-length)<1e-9);
  return p;
}
let legacyOverlaps=0;
for (const r of records) {
  const [a,b]=r.coords;
  const m=localWgs84Metric((a[0]+b[0])/2);
  const length=Math.hypot((b[0]-a[0])*m.metersPerLat,(b[1]-a[1])*m.metersPerLon);
  const p=check(length,r.width);
  // Previous source hard-coded two 2.2m boxes centred 0.5m in from ends,
  // plus a central pair of 0.52m-radius piers on every span in this range.
  const oldA=[-.6,1.6],oldB=[Math.max(.5,length-.5)-1.1,Math.max(.5,length-.5)+1.1];
  const oldPier=[length/2-.52,length/2+.52];
  const overlap=(a:number[],b:number[])=>Math.max(0,Math.min(a[1],b[1])-Math.max(a[0],b[0]));
  assert.ok(oldA[0]<0);
  const oldInternalOverlap=overlap(oldA,oldB)+overlap(oldA,oldPier)+overlap(oldB,oldPier);
  assert.ok(oldB[1]>length);
  if(oldInternalOverlap>1e-9)legacyOverlaps++;
  assert.ok(p.clearOpeningM>Math.max(0,oldB[0]-oldA[1]));
  console.log(`${r.id} ${r.name}: L=${length.toFixed(3)}m legacy interval overlap=${oldInternalOverlap.toFixed(3)}m new clear opening=${p.clearOpeningM.toFixed(3)}m`);
}
assert.equal(legacyOverlaps,3);
for (let i=0;i<=113;i++) {
  const length=.35+(6-.35)*i/113;
  for (const width of [2,4,8,10.45]) check(length,width);
}
for(const length of [.34,6.000001,12,40])assert.equal(planShortBridgeSupports(length,8,2,false),null);
for(const count of [0,1,3,8])assert.equal(planShortBridgeSupports(4,8,count,false),null);
assert.equal(planShortBridgeSupports(4,8,2,true),null);
for(const bad of [NaN,Infinity,-1])assert.throws(()=>planShortBridgeSupports(bad,8,2,false),RangeError);
for(const bad of [NaN,Infinity,0,-1])assert.throws(()=>planShortBridgeSupports(4,bad,2,false),RangeError);
assert.throws(()=>planShortBridgeSupports(4,8,2.5,false),RangeError);
console.log('PASS: 4 archived spans, 456 geometry cases, 9 bypass cases, 8 invalid-input cases');
