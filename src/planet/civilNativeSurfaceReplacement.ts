/**
 * File: src/planet/civilNativeSurfaceReplacement.ts — finite legacy-top replacement.
 * L3 pure horizontal/vertical topology; owns residual triangle geometry only.
 * Depends on civilFootprintGeometry.ts, finitePolygonDifference.ts and
 * civilPhysicalMesh.ts (type). Consumer pending coordinated road/sidewalk/
 * median replacement adapter. Public replaceCivilLegacyTop, CivilReplacement.
 * East/up/south metres. Replace only ground triangles within an explicitly
 * supplied native footprint and compatible ground datum. Native top height
 * may differ from datum (e.g. raised median). Retain existing triangle plane
 * outside footprint. No changes to source, elevated decks, mesh buffers,
 * barriers, paint, or IO. Caller must rebuild corresponding sidewalls and
 * support together; not safe to enable in only one consumer. Deterministic.
 * Work bounded, grade conflict blocks replacement; no partial output on error.
 * Tests civil-physical-surfaces.ts; knowledge notes/continuation.md. Staged.
 */
import {civilArea,intersectCivilConvex,type CivilXZ} from './civilFootprintGeometry.ts';
import {subtractConvexPolygon} from './finitePolygonDifference.ts';
import type {CivilMeshTriangle,CivilVertex} from './civilPhysicalMesh.ts';
export type CivilReplacement={sourceId:string;ring:readonly CivilXZ[];groundAt:(p:CivilXZ)=>number;maxGradeDeltaM:number};
const EPS=1e-9;
const cross=(a:CivilXZ,b:CivilXZ,p:CivilXZ)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
/** Clip existing triangles, not centerlines, retaining their exact original
 * planes. A separated or elevated surface cannot be inferred from a map
 * overlap; caller explicitly supplies the ground/elevated classification. */
export function replaceCivilLegacyTop(input:readonly CivilMeshTriangle[],native:readonly CivilReplacement[],elevated:boolean):CivilMeshTriangle[]{
 if(elevated)return [...input];
 const out:CivilMeshTriangle[]=[];let work=0;
 for(const t of input){
  const [a,b,c]=t,det=cross(a,b,c);
  if(!t.every(p=>[p.x,p.y,p.z].every(Number.isFinite))||det>=-EPS)throw Error('Invalid legacy civil top triangle');
  const at=(p:CivilXZ):CivilVertex=>({...p,y:a.y+cross(a,p,c)/det*(b.y-a.y)+cross(a,b,p)/det*(c.y-a.y)});
  let residual:CivilXZ[][]=[[...t]];
  for(const m of native){
   if(!Number.isFinite(m.maxGradeDeltaM)||m.maxGradeDeltaM<0)throw Error('Invalid native replacement grade tolerance');
   const next:CivilXZ[][]=[];
   for(const r of residual){
    work+=r.length*m.ring.length;if(work>4_000_000)throw Error('Civil replacement work budget exceeded');
    const overlap=intersectCivilConvex(r,m.ring);
    if(!overlap.length){next.push(r);continue;}
    // Compare datum, not the native raised top. Never erase another level
    // or extrapolate a centreline height into an unrelated physical area.
    for(const p of overlap){const ground=m.groundAt(p);if(!Number.isFinite(ground)||Math.abs(at(p).y-ground)>m.maxGradeDeltaM)
     throw Error('Conflicting ground grade for native replacement '+m.sourceId);}
    next.push(...subtractConvexPolygon(r,m.ring));
   }
   if(next.length>2048)throw Error('Civil replacement face budget exceeded');
   residual=next;if(!residual.length)break;
  }
  // The original top survives exactly outside the finite removed footprint.
  for(const r of residual){
   if(civilArea(r)>0)r.reverse();
   for(let i=1;i+1<r.length;i++){
    const q=[at(r[0]),at(r[i]),at(r[i+1])] as const;
    if(civilArea(q)<-EPS)out.push(q);
   }
  }
 }
 return out;
}
