/** Numeric canonical lane paint regression; no renderer or terrain. */
import assert from 'node:assert/strict';
import {medianLanePaintQuads,medianLaneEdgePaintQuads,allowsCertifiedApproachSeparators} from '../src/planet/medianLanePaint.ts';
const a={left:{x:0,y:2,z:-3.2},right:{x:0,y:2,z:3.2}},b={left:{x:40,y:3,z:-3.2},right:{x:40,y:3,z:3.2}};
const q=medianLanePaintQuads(a,b,40,2,[[.25,.75]],0,40,0);
assert.ok(q.length>0);for(const p of q.flat()){assert.ok(p.x>=10&&p.x<=30);assert.ok(Math.abs(Math.abs(p.z)-.11)<1e-8);assert.ok(Math.abs(p.y-(2+p.x/40+.018))<1e-8);}
for(const n of [1,2,3,4]){const w=n*3.2,aa={left:{x:0,y:2,z:-w/2},right:{x:0,y:2,z:w/2}},bb={left:{x:40,y:2,z:-w/2},right:{x:40,y:2,z:w/2}};const lines=medianLanePaintQuads(aa,bb,40,n,[[0,1]],0,3,0);assert.equal(lines.length,n-1);for(const [i,line] of lines.entries())assert.ok(Math.abs((line[0].z+line[1].z)/2-(-w/2+(i+1)*3.2))<1e-8);}
assert.deepEqual(medianLanePaintQuads(a,b,40,2,[],0,40,0),[]);assert.deepEqual(medianLanePaintQuads(a,b,40,2,[[0,1],[.1,.7]],0,40,0),medianLanePaintQuads(a,b,40,2,[[0,1]],0,40,0));
assert.throws(()=>medianLanePaintQuads(a,b,40,2,[[.7,.1]],0,40,0));
console.log('Canonical lane paint: 1–4 lanes, exact lateral positions, grade, finite intervals, duplicate and invalid controls PASS');
const wide={left:{x:40,y:3,z:-4},right:{x:40,y:3,z:4}};
const edges=medianLaneEdgePaintQuads(a,wide,40,0,40);assert.equal(edges.length,2);
for(const [i,q] of edges.entries()){
 const offset=i===0?-.36:.36,sign=i===0?-1:1;
 assert.ok(Math.abs((q[0].z+q[1].z)/2-(sign*3.2-offset))<1e-8);
 assert.ok(Math.abs((q[2].z+q[3].z)/2-(sign*4-offset))<1e-8);
 assert.ok(Math.abs(q[0].y-2.018)<1e-8&&Math.abs(q[2].y-3.018)<1e-8);
}
console.log('Variable-width continuous edge paint: both real pavement offsets and grade PASS');

// All broad-zone / ring / actual core clipping combinations, and exact lane
// interval gating. The bypass never enables legacy junction markings.
let gateCases=0;for(const zone of [false,true])for(const ring of [false,true])for(const clip of [false,true])for(const count of [0,1,2,3,16,17])for(const intervals of [[],[[.25,.75]]] as [number,number][][]){
 assert.equal(allowsCertifiedApproachSeparators(zone,ring,clip,count,intervals),zone&&!ring&&!clip&&count>=2&&count<=16&&intervals.length>0);gateCases++;
}console.log('Certified approach separator gate:',gateCases,'cases PASS');
