/**
 * File: src/planet/civilRelationAreaPlan.ts — metric multipolygon admission.
 * L3 pure topology, owns temporary triangles. Depends on civilSourceEvidence.ts,
 * civilFootprintGeometry.ts, civilPolygonHoles.ts. Consumer civilConstructionPlan.ts.
 * Public triangulateCivilRelation. Local metre chart supplied by caller.
 * Assign each explicit inner ring to a unique containing outer; validate
 * actual area and boundary contact using existing hole triangulation. No
 * nested islands, overlapping outer rings, inferred roles or source mutation.
 * Unsupported topology fails explicitly; caller retains diagnostic evidence.
 * Tests civil-relation-planning.ts; notes/continuation.md. Staged.
 */
import type {CivilRelationGeometry,CivilSourceCoordinate} from '../world/civilSourceEvidence.ts';
import {civilArea,intersectCivilConvex,triangulateCivilRing,type CivilTriangle,type CivilXZ} from './civilFootprintGeometry.ts';
import {triangulateCivilPolygonWithHoles} from './civilPolygonHoles.ts';
const EPS=1e-9;
const area=(tris:readonly CivilTriangle[])=>tris.reduce((sum,t)=>sum+Math.abs(civilArea(t)),0);
export function triangulateCivilRelation(rel:CivilRelationGeometry,project:(p:CivilSourceCoordinate)=>CivilXZ):CivilTriangle[]{
 if(rel.issue!==null)throw Error('Unresolved civil relation: '+rel.issue);
 if(rel.rings.length>512)throw Error('Civil relation ring budget exceeded');
 const entries=rel.rings.map(r=>{const ring=r.coordinates.map(project);return {role:r.role,ring,tris:triangulateCivilRing(ring)};});
 const outer=entries.filter(r=>r.role==='outer'),inner=entries.filter(r=>r.role==='inner');
 if(!outer.length)throw Error('Civil relation has no outer area');
 let work=0;
 const overlap=(a:readonly CivilTriangle[],b:readonly CivilTriangle[])=>{
  let n=0;for(const t of a)for(const q of b){work++;if(work>1_000_000)throw Error('Civil relation overlap budget exceeded');n+=Math.abs(civilArea(intersectCivilConvex(t,q)));}return n;
 };
 // Nested outer rings and touching/overlapping holes are not silently merged.
 for(let i=0;i<outer.length;i++)for(let j=0;j<i;j++)if(overlap(outer[i].tris,outer[j].tris)>EPS)throw Error('Overlapping or nested outer rings require review');
 const assigned=outer.map(()=>[] as CivilXZ[][]);
 for(const h of inner){
  const expected=area(h.tris),candidates=outer.map((o,i)=>({i,overlap:overlap(o.tris,h.tris)})).filter(v=>v.overlap>EPS);
  if(candidates.length!==1||Math.abs(candidates[0].overlap-expected)>Math.max(EPS,expected*1e-10))throw Error('Inner ring lacks unique containing outer');
  assigned[candidates[0].i].push(h.ring);
 }
 // Hole triangulator rejects boundary touches and mutual hole overlap.
 const result=outer.flatMap((o,i)=>triangulateCivilPolygonWithHoles(o.ring,assigned[i]));
 const expected=outer.reduce((s,o)=>s+area(o.tris),0)-inner.reduce((s,h)=>s+area(h.tris),0);
 if(expected<=EPS||Math.abs(area(result)-expected)>Math.max(EPS,expected*1e-9))throw Error('Civil relation area conservation failure');
 return result;
}
