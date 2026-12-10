/**
 * File: src/planet/roadMiterSection.ts — shared horizontal road cross-section.
 * L3 pure metric geometry, no state, mesh, terrain or source mutation.
 * Depends on chunkCorridorTypes.ts and northFrontLanding.ts. Consumers
 * roadBoundaryPlan.ts (shared mesh/footprint/divider consumer), roundaboutApproachSidewalks.ts. Public roadMiterSection, roadSharedSection, roadEndpointOverhang.
 * v0.1.109 removes approach overhang at verified North Front landing.
 * v0.1.106 shared endpoint overhang keeps inferred divider and actual pavement boundaries identical.
 * v0.1.105 selects only the participating owner at a multi-leg junction.
 * Local east/south metres, dimensionless normal and scale. Deterministic.
 * Preserves existing 1.75 miter cap, closed-loop and continuation behavior,
 * and exact North Front bridge section precedence. Optional shared endpoint
 * halfW is independent of normal/scale; landing sections override it. Degenerate adjacent
 * segments retain legacy zero-normal behavior (builder skips short spans).
 * No surveyed curvature or full road polygon union. Tests road-surface-parity.ts,
 * curved-road-continuation.ts, roundabout-approach-sidewalks.ts; CHANGELOG
 * v0.1.71; knowledge core-dependencies.md. Candidate.
 */
import type {CorridorVertex,JunctionNodeInfo} from './chunkCorridorTypes.ts';
import {NORTH_FRONT_BEFORE,NORTH_FRONT_AFTER,type LandingSections} from './northFrontLanding.ts';
/** Resolve a shared section only for the two participating owners.
 * A through section does not change junction count or pedestrian ownership. */
export function roadSharedSection(node:JunctionNodeInfo|undefined,roadId:string):{nx:number;nz:number;scale:number;halfW?:number}|undefined{
 const seam=node?.continuation??node?.throughSection;
 return seam?.aId===roadId?seam.a:seam?.bId===roadId?seam.b:undefined;
}
/** The live pavement's 12cm finite terminal overhang is applied only at
 * unjoined endpoints. All physical edge consumers use the same signed metres. */
export function roadEndpointOverhang(pts:readonly CorridorVertex[],i:number,roadId:string,
 junctions:ReadonlyMap<string,JunctionNodeInfo>,closed:boolean,landings?:LandingSections):number{
 // A verified bridge landing already shares its physical cross-section.
 const landing=(roadId===NORTH_FRONT_BEFORE&&i===pts.length-1||roadId===NORTH_FRONT_AFTER&&i===0)&&landings?.has(pts[i].key);
 if(closed||landing||roadSharedSection(junctions.get(pts[i].key),roadId))return 0;
 return i===0?-.12:i===pts.length-1?.12:0;
}
export function roadMiterSection(pts:readonly CorridorVertex[],i:number,roadId:string,
 junctions:ReadonlyMap<string,JunctionNodeInfo>,landingSections:LandingSections):{nx:number;nz:number;scale:number;halfW?:number}{
 const p=pts[i],nPts=pts.length;
 const closed=nPts>=4&&Math.hypot(pts[0].e-pts[nPts-1].e,pts[0].s-pts[nPts-1].s)<2.2;
 const prev=i>0?i-1:closed?nPts-2:-1,next=i<nPts-1?i+1:closed?1:-1;
 // Incoming and outgoing unit normals share one bounded section.
 const normal=(a:CorridorVertex,b:CorridorVertex)=>{
  const dx=b.e-a.e,dz=b.s-a.s,l=Math.hypot(dx,dz);
  return l>.05?{nx:-dz/l,nz:dx/l}:null;
 };
 const n1=prev>=0?normal(pts[prev],p):null,n2=next>=0?normal(p,pts[next]):null;
 let nx=n2?.nx??n1?.nx??0,nz=n2?.nz??n1?.nz??0,scale=1;
 if(n1&&n2){
  nx=n1.nx+n2.nx;nz=n1.nz+n2.nz;
  const len=Math.hypot(nx,nz);
  if(len<.15){nx=n2.nx;nz=n2.nz;}
  else{nx/=len;nz/=len;scale=Math.min(1.75,1/Math.max(.48,nx*n2.nx+nz*n2.nz));}
 }
 // Verified shared way and bridge seams override the independent miter.
 const common=(i===0||i===nPts-1)?roadSharedSection(junctions.get(p.key),roadId):undefined;
 if(common)({nx,nz,scale}=common);
 const landing=(roadId===NORTH_FRONT_BEFORE&&i===nPts-1||roadId===NORTH_FRONT_AFTER&&i===0)?landingSections.get(p.key):undefined;
 if(landing)({nx,nz,scale}=landing);
 return {nx,nz,scale,...(!landing&&common?.halfW!==undefined?{halfW:common.halfW}:{})};
}
