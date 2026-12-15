/**
 * File: tests/ocean-patch-topology.ts — CPU regression for actual polar indices.
 * Depends on node:assert/strict and src/planet/oceanPatchTopology.ts.
 * Consumer package.json test:unit; no graphics, geography, IO or mutations.
 * Coordinates east/up/south metres; verifies index bounds, winding and center
 * degeneracy at production dimensions and alternate sizes. KB r224-video-audit.md.
 * Status: R224 scoped CPU acceptance; not a GPU shader test.
 */
import assert from 'node:assert/strict';
import {buildOceanIndices} from '../src/planet/oceanPatchTopology.ts';
// Reproduce the R223 production order a,c,b and b,c,d on a polar cell.
// The old first face points downward, and the ring-zero first face collapses.
const oldArea=(a:number[],b:number[],c:number[])=>
  (b[1]-a[1])*(c[0]-a[0])-(b[0]-a[0])*(c[1]-a[1]);
assert.ok(oldArea([1,0],[2,0],[0,1])<0);
assert.equal(oldArea([0,0],[1,0],[0,0]),0);
let triangles=0;
for(const [rings,sectors] of [[76,104],[1,3],[2,4],[5,19]]){
  const stride=sectors+1;
  // Independent polar vertex positions, matching the production coordinate convention.
  const vertex=(i:number)=>{
    const r=Math.floor(i/stride),a=(i%stride)/sectors*Math.PI*2;
    return [r*Math.cos(a),r*Math.sin(a)];
  };
  const indices=buildOceanIndices(rings,sectors);
  assert.equal(indices.length,sectors*(2*rings-1)*3);
  for(let i=0;i<indices.length;i+=3){
    const [a,b,c]=[indices[i],indices[i+1],indices[i+2]];
    assert.ok(Math.max(a,b,c)<stride*(rings+1));
    const [x,z]=vertex(a),[bx,bz]=vertex(b),[cx,cz]=vertex(c);
    // Positive Y cross product; legacy order a,c,b produces a negative value.
    assert.ok((bz-z)*(cx-x)-(bx-x)*(cz-z)>0,`triangle ${i/3} not upward`);
    triangles++;
  }
}
for(const [rings,sectors] of [[0,4],[1,2],[1.5,3],[100000,100000],[NaN,3]]){
  assert.throws(()=>buildOceanIndices(rings,sectors),RangeError);
}
console.log(`PASS ${triangles} nondegenerate upward triangles; 5 rejected dimensions`);
