/**
 * File: src/planet/ribbonBoundaryJoin.ts — shared finite ribbon cross-section join.
 * L3 pure geometry; no terrain, source mutation, buffers, ownership or IO.
 * Depends on no modules; consumers medianEndCaps.ts, tests/ribbon-boundary-join.ts.
 * Public planRibbonBoundaryJoin, ribbonJoinEdge. Local east/up/south metres.
 * Deterministic. Only coincident, same-grade, gently turning directed ribbons
 * qualify. No miter expansion: use the smaller width and a unit bisector.
 * This may slightly narrow a join; it never invents additional road space.
 * Reject ambiguous, separated, sharp and grade-discontinuous joins; caller
 * must resolve ownership/clearance first. No arbitrary polygon union or survey.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.60-alpha. Candidate.
 */
export type RibbonEnd={x:number;y:number;z:number;ux:number;uz:number;widthM:number};
export type RibbonBoundaryJoin={x:number;y:number;z:number;nx:number;nz:number;widthM:number};
/** Fit one common cross-section without moving a source centerline. */
export function planRibbonBoundaryJoin(a:RibbonEnd,b:RibbonEnd):RibbonBoundaryJoin|null{
 if(![a.x,a.y,a.z,a.ux,a.uz,a.widthM,b.x,b.y,b.z,b.ux,b.uz,b.widthM].every(Number.isFinite)||a.widthM<=0||b.widthM<=0)
  throw RangeError('Invalid ribbon endpoint');
 // Millimetre tolerance is numerical only, not permission to bridge a gap.
 if(Math.hypot(a.x-b.x,a.z-b.z)>.002||Math.abs(a.y-b.y)>.002)return null;
 const la=Math.hypot(a.ux,a.uz),lb=Math.hypot(b.ux,b.uz);
 if(la<1e-8||lb<1e-8)return null;
 const ax=a.ux/la,az=a.uz/la,bx=b.ux/lb,bz=b.uz/lb;
 if(ax*bx+az*bz<Math.cos(Math.PI/4))return null;
 const tx=ax+bx,tz=az+bz,len=Math.hypot(tx,tz);
 return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2,nx:-tz/len,nz:tx/len,widthM:Math.min(a.widthM,b.widthM)};
}
/** The curb and inset layers share the same cross-section and inset distance. */
export function ribbonJoinEdge(j:RibbonBoundaryJoin,side:-1|1,insetM:number,topOffsetM:number){
 if(!Number.isFinite(insetM)||insetM<0||!Number.isFinite(topOffsetM))throw RangeError('Invalid ribbon inset');
 const half=Math.max(0,j.widthM/2-insetM);
 return {x:j.x+j.nx*side*half,y:j.y+topOffsetM,z:j.z+j.nz*side*half};
}
