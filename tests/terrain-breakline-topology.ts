/**
 * tests/terrain-breakline-topology.ts — finite edge partition and manifold checks.
 * Depends on node:assert/strict, terrainBreaklineStations.ts,
 * terrainBreaklineTopology.ts. Consumer scripts/validateGeometry.mjs.
 * Synthetic chart metres, no GPU/physics/real-world measurement. Deterministic.
 * Tests multiple crossings, collinear finite overlaps, narrow enclosed features,
 * winding, area and shared-edge incidence; failures abort hosted validation.
 * R248 candidate; artifacts/r248-breakline-audit.md.
 */
import assert from 'node:assert/strict';
import {finiteBreaklineStations,type BreaklinePoint,type BreaklineRing} from '../src/planet/terrainBreaklineStations.ts';
import {partitionTerrainBreaklines} from '../src/planet/terrainBreaklineTopology.ts';
const rect=(x:number,z:number,w:number,h:number):BreaklineRing=>[[x,z],[x+w,z],[x+w,z+h],[x,z+h]];
assert.deepEqual(finiteBreaklineStations([0,0],[10,0],[rect(2,-1,1,2),rect(5,-1,.1,2)]),[.2,.3,.5,.51]);
assert.deepEqual(finiteBreaklineStations([0,0],[10,0],[rect(2,0,3,1)]),[.2,.5]);
assert.deepEqual(finiteBreaklineStations([0,0],[10,0],[rect(12,-1,1,2)]),[]);
assert.throws(()=>finiteBreaklineStations([0,0],[0,0],[]));
let cases=0,faces=0;
for(const angle of [0,17,43,79,91,147,179])for(const cx of [2,5,8])for(const width of [.02,.3,1.2]){
 const u=Math.cos(angle*Math.PI/180),v=Math.sin(angle*Math.PI/180),p=(a:number,b:number):BreaklinePoint=>[cx+a*u-b*v,4+a*v+b*u];
 const rings=[ [p(-1.4,-width/2),p(1.4,-width/2),p(1.4,width/2),p(-1.4,width/2)] ];
 const vertices:BreaklinePoint[]=[[0,0],[10,0],[0,10],[10,10]],input=[0,1,2,1,3,2];
 const out=Array.from(partitionTerrainBreaklines(input,i=>vertices[i],()=>rings,p=>vertices.push(p)-1));
 assert.ok(out.length>6);let area=0;const edges=new Map<string,number>();
 // Independently calculate signed area and incidence for the output.
 for(let i=0;i<out.length;i+=3){
  const ids=out.slice(i,i+3),[a,b,c]=ids.map(j=>vertices[j]);
  const twice=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  assert.ok(twice>0,JSON.stringify({angle,cx,width,ids,twice}));area+=twice/2;faces++;
  for(let k=0;k<3;k++){const key=[ids[k],ids[(k+1)%3]].sort((x,y)=>x-y).join(',');edges.set(key,(edges.get(key)??0)+1);}
 }
 assert.ok(Math.abs(area-100)<1e-8);
 for(const [k,n] of edges){
  const [a,b]=k.split(',').map(i=>vertices[i]);const outer=[0,10].some(v=>(a[0]===v&&b[0]===v)||(a[1]===v&&b[1]===v));assert.equal(n,outer?1:2);
 }
 cases++;
}
// A neighbour that did not discover a ring must still receive shared cuts.
const vertices:BreaklinePoint[]=[[0,0],[10,0],[0,10],[10,10]];
const input=[0,1,2,1,3,2];
const shared=Array.from(partitionTerrainBreaklines(input,i=>vertices[i],t=>t.some(p=>p[0]===0&&p[1]===0)?[rect(4.9,4.9,.2,.2)]:[],p=>vertices.push(p)-1));
const sharedEdges=new Map<string,number>();
for(let i=0;i<shared.length;i+=3)for(let j=0;j<3;j++){
 const a=shared[i+j],b=shared[i+(j+1)%3],p=vertices[a],q=vertices[b];
 if(Math.abs(p[0]+p[1]-10)<1e-6&&Math.abs(q[0]+q[1]-10)<1e-6){
  const k=[a,b].sort((x,y)=>x-y).join(',');sharedEdges.set(k,(sharedEdges.get(k)??0)+1);
 }
}
assert.ok(sharedEdges.size>1);assert.ok([...sharedEdges.values()].every(n=>n===2));
assert.equal(partitionTerrainBreaklines(input,i=>vertices[i],()=>[],()=>{throw Error('Remote feature sampled');}),input);
console.log('R248 BREAKLINE TOPOLOGY PASS',JSON.stringify({cases,faces,sharedEdges:sharedEdges.size}));
