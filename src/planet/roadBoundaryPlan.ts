/**
 * File: src/planet/roadBoundaryPlan.ts — canonical ordinary pavement interfaces.
 * L3 pure finite geometry. Owns transient sections and segment quads only.
 * Depends on roadMiterSection.ts, chunkCorridorTypes.ts, northFrontLanding.ts,
 * roadSurfaceTriangles.ts (types). Consumers chunkRoadBuilder.ts,
 * dividerRoadEdges.ts, medianRoadFootprint.ts.
 * Public createRoadBoundaryPlan; east/up/south metres and dimensionless tangent.
 * The road renderer, its physical exclusion footprint and median boundary
 * tracing consume the same left/right points and finite endpoint extensions.
 * Unextended sections remain available for sidewalk and marking station ownership.
 * A shared endpoint half-width creates one finite taper in the actual common
 * pavement/sidewalk/exclusion chart; the miter scale itself remains unchanged.
 * Median lane capacity profiles supply finite provisional section widths;
 * existing shared junction and landing sections retain precedence.
 * Deterministic, no IO, source edits, survey, grade fitting or ring/bridge mesh.
 * Degenerate sub-5cm spans return null; nonfinite inputs fail explicitly.
 * Tests road-width-defaults.ts, road-surface-parity.ts,
 * divider-road-edge-reconstruction.ts; knowledge core-dependencies.md;
 * CHANGELOG v0.1.110 candidate. Does not yet solve shared curved alignment.
 */
import {roadMiterSection,roadEndpointOverhang} from './roadMiterSection.ts';
import type {ResolvedRoadCorridor,JunctionNodeInfo} from './chunkCorridorTypes.ts';
import type {LandingSections} from './northFrontLanding.ts';
import type {RoadSurfacePoint as P,RoadSurfaceQuad} from './roadSurfaceTriangles.ts';
/** Construct once per consumer from the same immutable resolved corridor. */
export function createRoadBoundaryPlan(r:ResolvedRoadCorridor,junctions:ReadonlyMap<string,JunctionNodeInfo>,landings:LandingSections){
 const pts=r.pts,n=pts.length,closed=n>=4&&Math.hypot(pts[0].e-pts[n-1].e,pts[0].s-pts[n-1].s)<2.2;
 if(!Number.isFinite(r.halfW)||r.halfW<=0)throw Error('Invalid road boundary width '+r.road.id);
 const sections=pts.map((p,i)=>{
  const m=roadMiterSection(pts,i,r.road.id,junctions,landings);
  const profile=r.medianLaneProfile?.halfWidths[i],halfW=m.halfW??profile??r.halfW,w=halfW*m.scale,y=p.y+r.layerY;
  if(!Number.isFinite(halfW)||halfW<=0)throw Error('Invalid median lane section width '+r.road.id);
  const left={x:p.e-m.nx*w,y,z:p.s-m.nz*w},right={x:p.e+m.nx*w,y,z:p.s+m.nz*w};
  if(![left.x,left.y,left.z,right.x,right.y,right.z].every(Number.isFinite))throw Error('Nonfinite road boundary '+r.road.id);
  return {...m,...(profile!==undefined&&profile!==r.halfW&&m.halfW===undefined?{halfW}:{}),left,right};
 });
 /** One canonical quad, with the renderer's existing exact endpoint policy. */
 const span=(i:number):{quad:RoadSurfaceQuad;len:number;ux:number;uz:number}|null=>{
  if(!Number.isInteger(i)||i<0||i>=n-1)throw RangeError('Invalid road span '+i);
  const a=pts[i],b=pts[i+1],dx=b.e-a.e,dz=b.s-a.s,len=Math.hypot(dx,dz);
  if(len<.05)return null;
  const ux=dx/len,uz=dz/len;
  const start=roadEndpointOverhang(pts,i,r.road.id,junctions,closed,landings);
  const end=roadEndpointOverhang(pts,i+1,r.road.id,junctions,closed,landings);
  const shift=(p:P,m:number):P=>({x:p.x+ux*m,y:p.y,z:p.z+uz*m});
  const u=sections[i],v=sections[i+1];
  return {quad:[shift(u.left,start),shift(u.right,start),shift(v.right,end),shift(v.left,end)],len,ux,uz};
 };
 return {sections,span};
}
