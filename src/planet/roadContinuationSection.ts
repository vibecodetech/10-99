/**
 * File: src/planet/roadContinuationSection.ts — bounded common road cross-section.
 * L3 pure geometry; no source mutation, collision registration or IO.
 * Depends on no modules. Consumers roadContinuationNodes.ts and
 * chunkRoadBuilder.ts (via JunctionNodeInfo), chunkCorridorTopology.ts.
 * Public planRoadContinuationSection, RoadContinuationSection. Metres and unit
 * direction vectors in east/south coordinates. Deterministic.
 * Contract: same geographic station, caller-verified road identity/width/grade,
 * two outward directions, at most 40 degrees of deflection, bounded offset
 * miter relative to available finite legs. Both owners receive identical
 * physical cross-sections with orientation matching their own way direction.
 * Optional halfW binds a caller-verified common physical endpoint width;
 * the normal/scale remain geometric, so sidewalk offsets are not rescaled.
 * No full junction corner fillet, polygon union, source movement or survey.
 * Tests tests/curved-road-continuation.ts; knowledge world-reconstruction.md;
 * CHANGELOG v0.1.65-alpha. Candidate.
 */
export type RoadContinuationSection={nx:number;nz:number;scale:number;halfW?:number};
export type RoadContinuation={aId:string;bId:string;aEnd:boolean;bEnd:boolean;a:RoadContinuationSection;b:RoadContinuationSection};
type Leg={id:string;end:boolean;dx:number;dz:number};
export function planRoadContinuationSection(a:Leg,b:Leg,outerWidth:number):RoadContinuation|null{
 const la=Math.hypot(a.dx,a.dz),lb=Math.hypot(b.dx,b.dz);
 if(!Number.isFinite(outerWidth)||outerWidth<=0||la<.05||lb<.05)return null;
 const ax=a.dx/la,az=a.dz/la,bx=b.dx/lb,bz=b.dz/lb;
 // Outward rays point in opposite directions on a through street.
 if(ax*bx+az*bz>-Math.cos(40*Math.PI/180))return null;
 // A's forward direction at its endpoint determines its positive normal.
 const sign=a.end?-1:1,ux=(ax-bx)*sign,uz=(az-bz)*sign,len=Math.hypot(ux,uz);
 const nx=-uz/len,nz=ux/len,scale=1/(nx*(-az*sign)+nz*(ax*sign));
 // Avoid folding a short offset ribbon through its adjacent cross-section.
 if(outerWidth*Math.sqrt(Math.max(0,scale*scale-1))>=.4*Math.min(la,lb))return null;
 const orientation=a.end===b.end?-1:1;
 return {aId:a.id,bId:b.id,aEnd:a.end,bEnd:b.end,a:{nx,nz,scale},b:{nx:nx*orientation,nz:nz*orientation,scale}};
}
