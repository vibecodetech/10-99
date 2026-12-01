/**
 * File: src/planet/dividerCoreExclusion.ts — exact local-grade core obstacle.
 * L3 pure convex clipping, no mesh, IO, source mutation or state.
 * Depends on finitePolygonDifference.ts (XZ type). Consumer dividerAreaPlan.ts.
 * Public clipDividerCoreGrade. East/south metres and affine local grade delta.
 * Intersect convex ring with the same +/-0.35m grade band used by divider
 * road overlap. A distant endpoint cannot invalidate the local intersection.
 * Separate levels remain separate; no survey or new roundabout inference.
 * Deterministic. Tests divider-area-reconstruction.ts.
 * Knowledge core-dependencies.md, recording-audit-register.md; v0.1.112.
 */
import type {XZ} from './finitePolygonDifference.ts';
/** Each half-plane preserves convexity and the actual finite core chord. */
export function clipDividerCoreGrade(ring:readonly XZ[],delta:(p:XZ)=>number):XZ[]{
 const clip=(input:readonly XZ[],sign:number):XZ[]=>{
  const out:XZ[]=[];if(!input.length)return out;
  let a=input[input.length-1],da=.35+sign*delta(a);
  if(!Number.isFinite(da))throw Error('Invalid divider core grade');
  for(const b of input){
   const db=.35+sign*delta(b);
   if(!Number.isFinite(db))throw Error('Invalid divider core grade');
   if((da>=0)!==(db>=0)){const t=da/(da-db);out.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});}
   if(db>=0)out.push(b);a=b;da=db;
  }
  return out;
 };
 return clip(clip(ring,1),-1);
}
