/**
 * File: src/planet/curbEdgePaint.ts
 * Purpose: apply narrow road-facing curb color to an existing sidewalk.
 * Responsibilities: top lip and vertical road-facing riser only; skip lowered crossings.
 * Non-responsibilities: sidewalk width, collision, parking regulations, paint surveys.
 * Layer L3 visual overlay; caller owns buffer; no IO or state.
 * Depends on: chunkGeometryUtils.ts, roadSurfaceTriangles.ts.
 * Consumer: roadSidewalkSpans.ts. Public: emitCurbEdgePaint; CURB_LIP_M.
 * Units: construction metres; paint lift 0.002 m; deterministic.
 * Invariants: no added walkable surface or building-facing paint; 0.12 m maximum top lip.
 * Limits: provisional color on explicitly selected Albert frontage; no surveyed paint intervals.
 * Tests: tests/urban-detail-repair.ts; knowledge recording-audit-register.md; CHANGELOG.md.
 * Status: implemented, visual acceptance pending.
 */
import {pushQuadUV,type PosNormUvBuf} from './chunkGeometryUtils.ts';
import type {RoadSurfacePoint as P} from './roadSurfaceTriangles.ts';
export const CURB_LIP_M=.12;
const LIFT=.002;
/** Offset along the actual mitered cross section, never a second sidewalk. */
function lip(a:P,b:P):P{
 const d=Math.hypot(b.x-a.x,b.z-a.z),t=Math.min(1,CURB_LIP_M/Math.max(d,1e-9));
 return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t+LIFT,z:a.z+(b.z-a.z)*t};
}
export function emitCurbEdgePaint(buf:PosNormUvBuf,inA:P,inB:P,outA:P,outB:P,stepA:number,stepB:number,isLeft:boolean):void{
 // A fully lowered crossing is not a painted curb.
 if(Math.max(stepA,stepB)<.01)return;
 const a={...inA,y:inA.y+stepA},b={...inB,y:inB.y+stepB},c=lip(b,outB),d=lip(a,outA);
 const p={...a,y:a.y+LIFT},q={...b,y:b.y+LIFT};
 const quad=(v:P,w:P,x:P,y:P)=>pushQuadUV(buf,v.x,v.y,v.z,w.x,w.y,w.z,x.x,x.y,x.z,y.x,y.y,y.z,0,0,1,1);
 // Top lip winding matches the existing sidewalk. At miters its measured
 // cross-section width stays 12 cm, even when the pavement itself widens.
 if(isLeft)quad(d,p,q,c);else quad(p,d,c,q);
 // Project the riser paint slightly toward the road to avoid z-fighting.
 const roadward=(v:P,o:P)=>{const dx=v.x-o.x,dz=v.z-o.z,n=Math.hypot(dx,dz)||1;return {x:v.x+dx/n*LIFT,y:v.y,z:v.z+dz/n*LIFT};};
 const fa=roadward(a,outA),fb=roadward(b,outB),ba={...fa,y:inA.y},bb={...fb,y:inB.y};
 if(isLeft)quad(bb,fb,fa,ba);else quad(ba,fa,fb,bb);
}
