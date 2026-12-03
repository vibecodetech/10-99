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

// Edge paint must meet at the actual miter even when both road widths are
// identical. Independent segment normals previously leave separated ends.
import {planRoadContinuationSection} from '../src/planet/roadContinuationSection.ts';
const distance3=(a:{x:number;y:number;z:number},b:{x:number;y:number;z:number})=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
let maximumOldGap=0,controls=0;
for(const deg of [0,10,20,30,40])for(const reversed of [false,true]){
 const angle=deg*Math.PI/180,ux=Math.cos(angle),uz=Math.sin(angle),width=3.2;
 const m=planRoadContinuationSection({id:'in',end:true,dx:-20,dz:0},{id:'out',end:reversed,dx:20*ux,dz:20*uz},width+1.55);assert.ok(m);
 const cross=(x:number,y:number,z:number,nx:number,nz:number,scale:number)=>({left:{x:x-nx*width*scale,y,z:z-nz*width*scale},right:{x:x+nx*width*scale,y,z:z+nz*width*scale}});
 const aa=cross(-20,1,0,0,1,1),ss=cross(0,2,0,m.a.nx,m.a.nz,m.a.scale);
 const tt=cross(0,2,0,m.b.nx,m.b.nz,m.b.scale),bb=cross(20*ux,3,20*uz,reversed?uz:-uz,reversed?-ux:ux,1);
 const left=medianLaneEdgePaintQuads(aa,ss,20,0,20),right=medianLaneEdgePaintQuads(reversed?bb:tt,reversed?tt:bb,20,0,20);
 assert.equal(left.length,2);assert.equal(right.length,2);
 const near=left.flatMap(q=>[q[2],q[3]]),far=right.flatMap(q=>reversed?[q[2],q[3]]:[q[0],q[1]]);
 assert.ok(near.every(p=>far.some(q=>distance3(p,q)<1e-8)),'canonical edge paint meets exact shared miter');
 for(const p of near)assert.ok(Math.abs(p.y-2.018)<1e-8);
 // Independently compute the original segment-normal endpoint centre mismatch.
 const d=width-.36,gap=Math.hypot(d*uz,d*(1-ux));maximumOldGap=Math.max(maximumOldGap,gap);
 if(deg)assert.ok(gap>.49,'old segment-normal offset leaves a nonzero seam gap');else assert.equal(gap,0);
 controls++;
}
console.log('Constant-width edge paint shared miter: '+controls+' controls, legacy endpoint-centre gap up to '+maximumOldGap.toFixed(6)+'m, canonical mismatch <1e-8m PASS');
