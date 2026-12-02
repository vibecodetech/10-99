/**
 * File: src/planet/throughSidewalkContinuity.ts — side-specific junction trim.
 * L3 pure predicate; no mesh, IO, source or state mutation.
 * Depends on chunkCorridorTypes.ts, sidewalkCornerPlan.ts (types); consumer chunkRoadBuilder.ts.
 * Uncommitted: expose the actual per-side trim selection to numeric mesh regressions.
 * Public uncutThroughSide, uncutSharedEndpointSide, roadSidewalkTrims; local metre vectors and finite normalized cut lists.
 * Contract: only an internal nearly straight through-road vertex, with no
 * pedestrian cuts on either adjacent same-side segment, may preserve pavement
 * across a vehicle junction. v0.1.107 also accepts an exact shared cross-way
 * endpoint section with compatible sidewalk widths and no cuts on either side.
 * Bridge, culvert, roundabout and measured apron
 * exemptions are enforced by caller. No corner return or fabricated crossing.
 * Tests tests/junction-gap-surfaces.ts; world-reconstruction.md; v0.1.66-alpha.
 */
import type {ResolvedRoadCorridor,JunctionNodeInfo,ResolvedChunkCorridor} from './chunkCorridorTypes.ts';
import type {CornerPlans} from './sidewalkCornerPlan.ts';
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

/** A verified multi-leg through section is physically continuous even when
 * source ways end at the junction. Match the other side by way orientation;
 * retain genuine branch-side cuts, bridge and roundabout protections. */
export function uncutSharedEndpointSide(rc:ResolvedRoadCorridor,i:number,left:boolean,
 node:JunctionNodeInfo|undefined,roads:ReadonlyMap<string,ResolvedRoadCorridor>):boolean{
 if(i!==0&&i!==rc.pts.length-1)return false;
 const seam=node?.throughSection;
 if(!seam||!node||rc.isFootway||rc.roundabout||rc.road.bridge)return false;
 const isA=seam.aId===rc.road.id;
 if(!isA&&seam.bId!==rc.road.id)return false;
 const ownEnd=isA?seam.aEnd:seam.bEnd,otherEnd=isA?seam.bEnd:seam.aEnd;
 if(ownEnd!==(i===rc.pts.length-1))return false;
 const other=roads.get(isA?seam.bId:seam.aId);
 if(!other||other.isFootway||other.roundabout||other.road.bridge||other.isMajor!==rc.isMajor)return false;
 const j=otherEnd?other.pts.length-1:0;
 if(other.pts[j]?.key!==node.key)return false;
 const clear=(r:ResolvedRoadCorridor,index:number,side:boolean)=>{
  const k=index===0?0:index-1;
  return !r.segIsCulvert[k]&&!r.segInRoundaboutZone[k]&&
   (side?r.leftEdgeMode:r.rightEdgeMode)[k]==='sidewalk'&&
   !(side?r.leftSidewalkBreaks:r.rightSidewalkBreaks)[k].length;
 };
 return clear(rc,i,left)&&clear(other,j,ownEnd===otherEnd?!left:left);
}

/** One trim policy for the builder and the independent numeric regression.
 * Explicit corner returns and protected bridge/Albert landing decisions
 * retain their precedence; no new continuation is inferred here. */
export function roadSidewalkTrims(rc:ResolvedRoadCorridor,i:number,start:number,end:number,corridor:ResolvedChunkCorridor,roads:ReadonlyMap<string,ResolvedRoadCorridor>,corners:CornerPlans,albertApron:boolean){
 const keep=(idx:number,left:boolean)=>!albertApron&&!corridor.bridgeAbutments.has(rc.pts[idx].key)&&(uncutThroughSide(rc,idx,left)||uncutSharedEndpointSide(rc,idx,left,corridor.junctions.get(rc.pts[idx].key),roads));
 const trim=(atStart:boolean,left:boolean,value:number)=>corners.trim(rc.road.id,i,atStart,left,keep(atStart?i:i+1,left)?0:value);
 return {sideTrimStart:[trim(true,true,start),trim(true,false,start)] as const,sideTrimEnd:[trim(false,true,end),trim(false,false,end)] as const};
}
