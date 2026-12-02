/**
 * File: tests/resident-civil-crossings.ts — active evidence and paint wiring.
 * Engineering fixture, Node assert; depends on residentCivilEvidence.ts,
 * civilCrossingMesh.ts and civilSourceEvidence.ts. Consumer geometry runner.
 * WGS84/ASL projection with controlled local metre geometry. Tests owner
 * handoff, duplicate consistency, actual pavement-only paint, grade failure,
 * no support mutation and no paint in the median or on elevated decks.
 * Not real Belize geometry, browser, or integrated manager verification.
 * Status staged, uncommitted.
 */
import assert from 'node:assert/strict';
import {mergeResidentCivilEvidence} from '../src/planet/residentCivilEvidence.ts';
import {emitCivilCrossingPaint} from '../src/planet/civilCrossingMesh.ts';
import type {CivilSourceEvidence} from '../src/world/civilSourceEvidence.ts';
const chart={lat:17.5,lon:-88.2,my:110700,mx:106200,radiusM:6371000};
const coord=(x:number,z:number)=>[chart.lat-z/chart.my,chart.lon+x/chart.mx] as const;
const point=(x:number,z:number,y:number)=>[...coord(x,z),y+(x*x+z*z)/(2*chart.radiusM)] as const;
const rect=(a:number,b:number,y:number)=>{
 const p=point(a,-3,y),q=point(a,3,y),r=point(b,3,y),s=point(b,-3,y);
 return [[p,q,r],[p,r,s]] as const;
};
const crossing:CivilSourceEvidence={id:'w_1',sourceType:'way',sourceId:'1',roles:['crossing'],geometryKind:'line',nodeRefs:['1','2'],coordinates:[coord(0,0),coord(12,0)],tags:{footway:'crossing','crossing:markings':'zebra',width:'2'},marking:'marked'};
const resident=mergeResidentCivilEvidence([{id:'owner'},{id:'evidence',civilFeatures:[crossing]},{id:'duplicate',civilFeatures:[crossing]}]);
assert.equal(resident.length,1);assert.equal(resident[0],crossing);
assert.throws(()=>mergeResidentCivilEvidence([{id:'a',civilFeatures:[crossing]},{id:'b',civilFeatures:[{...crossing,marking:'unmarked'}]}]),/Conflicting/);
const strips=[{kind:'road',triangles:rect(0,4,1.14)},{kind:'road',triangles:rect(8,12,1.14)},
 {kind:'median',triangles:rect(4,8,1.36)},{kind:'road',isElevated:true,triangles:rect(4,8,4)},
 {kind:'road',excludeFromSpawn:true,triangles:rect(4,8,1.14)}];
const before=JSON.stringify(strips),buf={pos:[] as number[],norm:[] as number[],uv:[] as number[]};
const audit=emitCivilCrossingPaint(buf,resident,strips,chart,()=>1);
assert.ok(audit.paintTriangles>0);assert.deepEqual(audit.paintedSourceIds,['w_1']);
assert.equal(buf.pos.length,audit.paintTriangles*9);assert.equal(buf.norm.length,buf.pos.length);
assert.equal(buf.uv.length,buf.pos.length/3*2);assert.equal(JSON.stringify(strips),before);
let area=0;
for(let i=0;i<buf.pos.length;i+=9){
 const a=buf.pos.slice(i,i+3),b=buf.pos.slice(i+3,i+6),c=buf.pos.slice(i+6,i+9);
 assert.ok([a,b,c].every(p=>p[0]<=4.00001||p[0]>=7.99999));
 assert.ok([a,b,c].every(p=>Math.abs(p[1]-1.142)<1e-5));
 assert.ok(buf.norm[i+1]>.999);
 area+=Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))/2;
}
assert.ok(Math.abs(area-8)<1e-5,`Expected 8m² paint, got ${area}`);
const empty={pos:[] as number[],norm:[] as number[],uv:[] as number[]};
assert.equal(emitCivilCrossingPaint(empty,resident,strips,chart,()=>5).paintTriangles,0);
assert.equal(empty.pos.length,0);
assert.throws(()=>emitCivilCrossingPaint(empty,resident,strips,chart,()=>NaN),/Nonfinite/);
assert.equal(empty.pos.length,0);
const unresolved=emitCivilCrossingPaint(empty,[{...crossing,tags:{footway:'crossing'}}],strips,chart,()=>1);
assert.equal(unresolved.paintTriangles,0);assert.ok(unresolved.issues.some(q=>q.reason==='path width unknown'));
console.log('Resident civil crossings PASS: cross-chunk evidence, 8m² actual pavement paint, no median/bridge/interior support, grade/unknown negatives');
