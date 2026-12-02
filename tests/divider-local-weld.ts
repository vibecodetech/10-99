/**
 * File: tests/divider-local-weld.ts — local shared-height regression.
 * L3 deterministic numeric fixtures, local east/up/south metres. Owns test
 * faces only; no rendering, source survey, persistence or browser claims.
 * Depends on dividerGradeWeld.ts, dividerAreaComponents.ts, medianPolygonBudget.ts,
 * finitePolygonDifference.ts, dividerAreaPlan.ts and chunkCorridorTypes.ts (types),
 * node:assert/strict.
 * Consumer: divider-area-reconstruction.ts (geometry validation runner).
 * Verify local contacts within a globally connected reservation chain, real
 * T-junction welds, reversed order, grade conflict and outside-face controls.
 * Knowledge: core-dependencies.md, recording-audit-register.md; v0.1.117 candidate.
 */
import assert from 'node:assert/strict';
import {compatibleReservationGrade,weldDividerFaces,faceHeightAt} from '../src/planet/dividerGradeWeld.ts';
import {dividerAreaComponents} from '../src/planet/dividerAreaComponents.ts';
import {MedianPolygonBudget} from '../src/planet/medianPolygonBudget.ts';
import {signedPolygonArea} from '../src/planet/finitePolygonDifference.ts';
import type {DividerFace} from '../src/planet/dividerAreaPlan.ts';
import type {MedianStripSpec} from '../src/planet/chunkCorridorTypes.ts';
const height=(f:DividerFace)=>f.source.yStart;
function square(id:string,x:number,z:number,y:number,owners:readonly [string,string]=['shared','other'],w=1,h=1):DividerFace{
 const source:MedianStripSpec={roadId:id,roadName:'fixture',ax:x,az:z,bx:x+w,bz:z,lat1:0,lon1:0,lat2:0,lon2:0,widthM:h,yStart:y,yEnd:y,aslStart:y,aslEnd:y,dividerBoundaryOwners:owners};
 return {source,index:0,minX:x,maxX:x+w,minZ:z,maxZ:z+h,ring:[{x,z,y},{x,z:z+h,y},{x:x+w,z:z+h,y},{x:x+w,z,y}]};
}
const at=(f:DividerFace,x:number,z:number)=>faceHeightAt(f,{x,z});
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
const weld=(faces:DividerFace[])=>weldDividerFaces(faces,height,new MedianPolygonBudget());
// Seven edge-connected cells form a U-shaped route. The start and end
// meet only at (1,1), with 60cm grade separation; the adjacent seams are 10cm.
const chain=[square('a',0,0,0),square('b',-1,0,.1),square('c',-1,1,.2),square('d',-1,2,.3),square('e',0,2,.4),square('f',1,2,.5),square('g',1,1,.6)];
const groups=dividerAreaComponents(chain,new MedianPolygonBudget(),height,(a,b,p)=>compatibleReservationGrade(a,b,p,height));
assert.equal(groups.length,1);
const out=weld(groups[0]);
close(at(out[0],1,1),0);close(at(out[6],1,1),.6);
// Preserve source identity and horizontal area; no relocation or new fill.
for(let i=0;i<out.length;i++){
 assert.equal(out[i].source,chain[i].source);
 close(signedPolygonArea(out[i].ring),signedPolygonArea(chain[i].ring));
}
// Even nearly coplanar point-only contact cannot become an artificial weld.
const lowChain=chain.map(f=>({...f,source:{...f.source,yStart:f.source.yStart/30}}));
const lowOut=weld(lowChain);close(at(lowOut[0],1,1),0);close(at(lowOut[6],1,1),.02);
// Real positive-length contacts still have identical support heights.
for(const [i,j,x,z] of [[0,1,0,.5],[1,2,-.5,1],[2,3,-.5,2],[3,4,0,2.5],[4,5,1,2.5],[5,6,1.5,2]]){
 close(at(out[i],x,z),at(out[j],x,z));
}
const reverse=weld([...chain].reverse()).reverse();
for(let i=0;i<out.length;i++)for(const p of out[i].ring)close(at(reverse[i],p.x,p.z),p.y);
// A shared long edge with two short neighbors keeps the actual subdivision
// and agrees at the three-face T-junction.
const tee=weld([square('long',0,0,1,['shared','other'],2),square('short-a',0,1,1.1),square('short-b',1,1,1.2)]);
assert.ok(tee[0].ring.some(p=>p.x===1&&p.z===1));
for(const f of tee)close(at(f,1,1),1.1);
// A genuinely conflicting multi-height local junction remains an explicit error.
assert.throws(()=>weld([square('low',0,0,0),square('middle',0,1,.2),square('high',1,1,.4)]),/Conflicting shared divider grades/);
// Separate owner tolerance is 3cm, not the shared-owner 35cm.
const separate=weld([square('low',0,0,0,['a','a2']),square('high',1,0,.2,['b','b2'])]);
close(at(separate[0],1,.5),0);close(at(separate[1],1,.5),.2);
assert.throws(()=>at(out[0],1.01,.5),/outside finite face/);
console.log('Local divider weld: connected U, point-only near-grade control, unchanged XY area, six shared edges, reverse order, T-junction, grade conflict, separate owners and outside query PASS');
