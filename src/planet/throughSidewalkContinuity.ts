/**
 * File: src/planet/throughSidewalkContinuity.ts — side-specific junction trim.
 * L3 pure predicate; no mesh, IO, source or state mutation.
 * Depends on chunkCorridorTypes.ts; consumer chunkRoadBuilder.ts.
 * Public uncutThroughSide; local metre vectors and finite normalized cut lists.
 * Contract: only an internal nearly straight through-road vertex, with no
 * pedestrian cuts on either adjacent same-side segment, may preserve pavement
 * across a vehicle junction. Bridge, culvert, roundabout and measured apron
 * exemptions are enforced by caller. No corner return or fabricated crossing.
 * Tests tests/junction-gap-surfaces.ts; world-reconstruction.md; v0.1.66-alpha.
 */
import type {ResolvedRoadCorridor} from './chunkCorridorTypes.ts';
export function uncutThroughSide(rc:ResolvedRoadCorridor,i:number,left:boolean):boolean{
 if(i<=0||i>=rc.pts.length-1||rc.isFootway||rc.roundabout)return false;
 if(rc.segIsCulvert[i-1]||rc.segIsCulvert[i]||rc.segInRoundaboutZone[i-1]||rc.segInRoundaboutZone[i])return false;
 const modes=left?rc.leftEdgeMode:rc.rightEdgeMode,cuts=left?rc.leftSidewalkBreaks:rc.rightSidewalkBreaks;
 if(modes[i-1]!=='sidewalk'||modes[i]!=='sidewalk'||cuts[i-1].length||cuts[i].length)return false;
 const a=rc.pts[i-1],b=rc.pts[i],c=rc.pts[i+1],ux=b.e-a.e,uz=b.s-a.s,vx=c.e-b.e,vz=c.s-b.s;
 const la=Math.hypot(ux,uz),lb=Math.hypot(vx,vz);
 // An exact straight or gently sampled continuation already has a shared
 // within-way miter. Preserve only the side with no actual finite cut.
 return la>.05&&lb>.05&&(ux*vx+uz*vz)/(la*lb)>=Math.cos(10*Math.PI/180);
}
