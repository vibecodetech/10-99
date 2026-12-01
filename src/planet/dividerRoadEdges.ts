/**
 * File: src/planet/dividerRoadEdges.ts — authoritative facing pavement edges.
 * L3 pure geometry. Depends on roadMiterSection.ts, chunkCorridorTypes.ts,
 * medianRoadFootprint.ts (context type), belcanCarriagewayEvidence.ts.
 * Consumers dividerEdgeCells.ts and tests/divider-road-edge-reconstruction.ts.
 * Public dividerRoadGroups, groupAxis, facingRoadEdges, sampleDividerEdge.
 * Local east/south/up metres; stations are projections on a single group axis.
 * v0.1.109 passes verified bridge landing sections to shared overhang policy.
 * Uses exactly the ordinary road builder's miter cross sections and signed
 * finite terminal overhang (v0.1.106). Retains unextended source stations for
 * paint and sidewalk ownership fractions. Does not
 * infer a median from a minimum centreline gap, round a cap, alter source
 * coordinates, infer a road name alias without evidence, or perform IO.
 * Explicit two-way roads, bridges, paths and roundabout rings are excluded.
 * Axis is a provisional principal direction, not a surveyed alignment.
 * Degenerate perpendicular chords are omitted; complex turning routes need
 * further boundary tracing. Deterministic, caller owns all transient arrays.
 * Knowledge core-dependencies.md/recording-audit-register.md; v0.1.102 candidate.
 */
import type {ResolvedRoadCorridor} from './chunkCorridorTypes.ts';
import type {FootprintContext} from './medianRoadFootprint.ts';
import type {RoadSurfacePoint as P} from './roadSurfaceTriangles.ts';
import type {FiniteBounds} from './finiteBoundsIndex.ts';
import {roadMiterSection,roadEndpointOverhang} from './roadMiterSection.ts';
import {archivedBelcanCarriageway} from '../world/belcanCarriagewayEvidence.ts';
export type DividerAxis={ux:number;uz:number;nx:number;nz:number};
export type IndexedDividerRoad={r:ResolvedRoadCorridor;order:number};
export type DividerEdge=FiniteBounds&IndexedDividerRoad&{
 segment:number;side:-1|1;kind:'low'|'high';a:P;b:P;s0:number;s1:number;sourceS0:number;sourceS1:number;
 lo:number;hi:number;tx:number;tz:number;terminalLo:boolean;terminalHi:boolean;
};
const norm=(s:string|undefined)=>(s??'').trim().toLowerCase().replace(/\s+/g,' ');
export const station=(p:P,axis:DividerAxis)=>p.x*axis.ux+p.z*axis.uz;
export const lateral=(p:P,axis:DividerAxis)=>p.x*axis.nx+p.z*axis.nz;

/** Exact recorded alias: the two differently named Freetown ways share
 * a verified source endpoint. Do not generalize Street/Road substitutions. */
export function dividerRoadGroups(roads:readonly ResolvedRoadCorridor[]):Map<string,IndexedDividerRoad[]>{
 const groups=new Map<string,IndexedDividerRoad[]>();
 for(const [order,r] of roads.entries()){
  if(!r.isMajor||r.isFootway||r.road.bridge||r.roundabout||
    ['no','false','0'].includes(norm(r.road.oneway)))continue;
  const alias=archivedBelcanCarriageway(r.road)&&r.road.name==='Freetown Street';
  const name=alias?'freetown road':norm(r.road.name),ref=norm(r.road.ref);
  const key=name?'name:'+name:ref?'ref:'+ref:'';
  if(!key)continue;
  const group=groups.get(key)??[];group.push({r,order});groups.set(key,group);
 }
 return groups;
}

/** Use one deterministic station frame for all finite source ways in an
 * identity group. This makes arbitrary source subdivisions share stations. */
export function groupAxis(group:readonly IndexedDividerRoad[]):DividerAxis{
 let xx=0,xz=0,zz=0;
 for(const {r} of group)for(let i=0;i+1<r.pts.length;i++){
  const dx=r.pts[i+1].e-r.pts[i].e,dz=r.pts[i+1].s-r.pts[i].s,len=Math.hypot(dx,dz);
  if(len<.05)continue;
  xx+=dx*dx/len;xz+=dx*dz/len;zz+=dz*dz/len;
 }
 const theta=.5*Math.atan2(2*xz,xx-zz),ux=Math.cos(theta),uz=Math.sin(theta);
 return {ux,uz,nx:-uz,nz:ux};
}

/** Construct each actual miter edge chord, preserving source segment and
 * travel direction. The low/high labels refer to the common lateral axis,
 * not to the source's coordinate ordering. */
export function facingRoadEdges(group:readonly IndexedDividerRoad[],axis:DividerAxis,context:FootprintContext):DividerEdge[]{
 const out:DividerEdge[]=[];
 for(const item of group){
  const {r}=item,sections=r.pts.map((p,i)=>{
   const m=roadMiterSection(r.pts,i,r.road.id,context.junctions,context.landings);
   const edge=(side:number):P=>({x:p.e+side*m.nx*m.scale*r.halfW,z:p.s+side*m.nz*m.scale*r.halfW,y:p.y+r.layerY});
   return [edge(-1),edge(1)] as const;
  });
  const closed=r.pts.length>=4&&Math.hypot(r.pts[0].e-r.pts[r.pts.length-1].e,r.pts[0].s-r.pts[r.pts.length-1].s)<2.2;
  for(let i=0;i+1<r.pts.length;i++){
   const p=r.pts[i],q=r.pts[i+1],dx=q.e-p.e,dz=q.s-p.s,len=Math.hypot(dx,dz);
   if(len<.05)continue;
   const along=(dx*axis.ux+dz*axis.uz)/len;
   if(Math.abs(along)<.2)continue;
   const direction=r.road.oneway==='-1'?-1:1;
   for(const side of [-1,1] as const){
    const k=side<0?0:1,baseA=sections[i][k],baseB=sections[i+1][k];
    // Match the emitted pavement rather than its unextended source chord.
    // Preserve original stations separately so overhang is not assigned to
    // a fictitious source sidewalk or lane-marking segment.
    const sourceS0=station(baseA,axis),sourceS1=station(baseB,axis);
    if(Math.abs(sourceS1-sourceS0)<.05)continue;
    const shift=(v:P,m:number):P=>({x:v.x+dx/len*m,z:v.z+dz/len*m,y:v.y});
    const a=shift(baseA,roadEndpointOverhang(r.pts,i,r.road.id,context.junctions,closed,context.landings));
    const b=shift(baseB,roadEndpointOverhang(r.pts,i+1,r.road.id,context.junctions,closed,context.landings));
    const s0=station(a,axis),s1=station(b,axis);
    if(Math.abs(s1-s0)<.05)continue;
    // Reject a folded edge rather than matching the wrong facing side.
    if((s1-s0)*along<=0)continue;
    const forward=s1>s0;
    out.push({...item,segment:i,side,kind:side*along>0?'high':'low',a,b,s0,s1,sourceS0,sourceS1,
     lo:Math.min(s0,s1),hi:Math.max(s0,s1),tx:direction*dx/len,tz:direction*dz/len,
     terminalLo:forward?i===0:i===r.pts.length-2,terminalHi:forward?i===r.pts.length-2:i===0,
     minX:Math.min(a.x,b.x),maxX:Math.max(a.x,b.x),minZ:Math.min(a.z,b.z),maxZ:Math.max(a.z,b.z)});
   }
  }
 }
 return out;
}
/** Station interpolation never extrapolates an archived edge chord. */
export function sampleDividerEdge(edge:DividerEdge,s:number):P{
 const t=Math.max(0,Math.min(1,(s-edge.s0)/(edge.s1-edge.s0)));
 return {x:edge.a.x+(edge.b.x-edge.a.x)*t,z:edge.a.z+(edge.b.z-edge.a.z)*t,y:edge.a.y+(edge.b.y-edge.a.y)*t};
}
