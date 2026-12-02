/**
 * File: src/planet/dividerRoadEdges.ts — authoritative facing pavement edges.
 * L3 pure geometry. Depends on roadBoundaryPlan.ts, chunkCorridorTypes.ts,
 * medianRoadFootprint.ts (context type), belcanCarriagewayEvidence.ts,
 * roadProvisionalWidthEvidence.ts (broad-peer direction).
 * Consumers dividerEdgeCells.ts and tests/divider-road-edge-reconstruction.ts,
 * tests/broad-divider-side-ownership.ts.
 * Public dividerRoadGroups, dividerRoadKey, mutualLegacyWidthPeers, groupAxis,
 * roadBoundaryChords, projectDividerEdge,
 * pairStationAxis, sampleDividerEdge. Local east/south/up metres.
 * v0.1.112 removes major-road-only admission; all named ground vehicle
 * corridors use identical physical evidence. v0.1.111 removes group-wide edge omission: index unprojected chords first,
 * select a stable local frame per spatial pair, then project.
 * v0.1.109 passes verified bridge landing sections to shared overhang policy.
 * Uses exactly the ordinary road builder's miter cross sections and signed
 * finite terminal overhang (v0.1.106). Retains unextended source stations for
 * paint and sidewalk ownership fractions. Does not
 * infer a median from a minimum centreline gap, round a cap, alter source
 * coordinates, infer a road name alias without evidence, or perform IO.
 * Preserve original name/ref groups; connect groups only by actual reciprocal
 * broad peers. The consumer must still check original key or mutual peer for
 * every pair, so transitive connectivity is not inferred road identity.
 * Explicit two-way roads, bridges, paths and roundabout rings are excluded.
 * Principal direction is only a preferred chart; curved pairs may use a local
 * tangent chart. A folded chord is rejected explicitly. This is not surveyed
 * alignment or a complete curvilinear corridor solver. Deterministic.
 * For admitted broad peers use the same raw/parsed direction as source
 * width evidence; other road directions preserve existing behavior.
 * Tests divider-peer-grouping.ts (mixed identity physical cells).
 * Knowledge core-dependencies.md/recording-audit-register.md; uncommitted M1.
 */
import type {ResolvedRoadCorridor} from './chunkCorridorTypes.ts';
import type {FootprintContext} from './medianRoadFootprint.ts';
import type {RoadSurfacePoint as P} from './roadSurfaceTriangles.ts';
import type {FiniteBounds} from './finiteBoundsIndex.ts';
import {createRoadBoundaryPlan} from './roadBoundaryPlan.ts';
import {broadSourceDirection} from './roadProvisionalWidthEvidence.ts';
import {archivedBelcanCarriageway} from '../world/belcanCarriagewayEvidence.ts';
export type DividerAxis={ux:number;uz:number;nx:number;nz:number};
export type IndexedDividerRoad={r:ResolvedRoadCorridor;order:number};
export type BoundaryChord=FiniteBounds&IndexedDividerRoad&{
 segment:number;side:-1|1;a:P;b:P;sourceA:P;sourceB:P;ux:number;uz:number;tx:number;tz:number;
};
export type DividerEdge=BoundaryChord&{
 kind:'low'|'high';s0:number;s1:number;sourceS0:number;sourceS1:number;
 lo:number;hi:number;terminalLo:boolean;terminalHi:boolean;
};
const norm=(s:string|undefined)=>(s??'').trim().toLowerCase().replace(/\s+/g,' ');
export const station=(p:P,axis:DividerAxis)=>p.x*axis.ux+p.z*axis.uz;
export const lateral=(p:P,axis:DividerAxis)=>p.x*axis.nx+p.z*axis.nz;

/** Original grouping identity. Exact recorded Belcan alias only; no generic
 * Street/Road substitution or name inference from a reference. */
export function dividerRoadKey(r:ResolvedRoadCorridor):string{
 const alias=archivedBelcanCarriageway(r.road)&&r.road.name==='Freetown Street';
 const name=alias?'freetown road':norm(r.road.name),ref=norm(r.road.ref);
 return name?'name:'+name:ref?'ref:'+ref:'';
}
/** Reuse the dimension pass's actual reciprocal edge, not membership in a
 * transitive group or a newly invented alias. */
export function mutualLegacyWidthPeers(a:ResolvedRoadCorridor,b:ResolvedRoadCorridor):boolean{
 return Boolean(a.legacyPairedWidthPeers?.has(b.road.id)&&b.legacyPairedWidthPeers?.has(a.road.id));
}
/** Link base groups only where reciprocal broad evidence crosses their keys.
 * Keep the original key for every candidate pair and its existing preferred
 * station chart. Component membership permits finite land connectivity, not
 * pair inference; the physical builder must independently check each pair. */
export function dividerRoadGroups(roads:readonly ResolvedRoadCorridor[]):Map<string,IndexedDividerRoad[]>{
 const original=new Map<string,IndexedDividerRoad[]>(),byId=new Map<string,{r:ResolvedRoadCorridor;key:string}>();
 for(const [order,r] of roads.entries()){
  // A central reservation is a physical relationship, not a highway class.
  if(r.isFootway||r.road.bridge||r.roundabout||
    ['no','false','0'].includes(norm(r.road.oneway)))continue;
  const key=dividerRoadKey(r);if(!key)continue;
  const group=original.get(key)??[];group.push({r,order});original.set(key,group);
  byId.set(r.road.id,{r,key});
 }
 // Without cross-key evidence retain the original grouping and insertion
 // order. Union by size bounds path depth; peer traversal is explicitly bounded.
 const parent=new Map([...original.keys()].map(k=>[k,k])),sizes=new Map([...original.keys()].map(k=>[k,1]));
 const root=(key:string):string=>{
  let x=key;
  while(parent.get(x)!==x){const next=parent.get(parent.get(x)!)!;parent.set(x,next);x=next;}
  return x;
 };
 let work=0,merged=false;
 for(const {r,key} of byId.values())for(const id of r.legacyPairedWidthPeers??[]){
  if(++work>2_000_000)throw Error('Divider peer grouping budget exceeded');
  const peer=byId.get(id);if(!peer||peer.key===key||!mutualLegacyWidthPeers(r,peer.r))continue;
  let a=root(key),b=root(peer.key);if(a===b)continue;
  if(sizes.get(a)!<sizes.get(b)!)[a,b]=[b,a];
  parent.set(b,a);sizes.set(a,sizes.get(a)!+sizes.get(b)!);merged=true;
 }
 if(!merged)return original;
 const groups=new Map<string,IndexedDividerRoad[]>();
 // Preserve input ordering for ownership and equal-cost candidate choices.
 for(const [key,members] of original){
  const k=root(key),group=groups.get(k)??[];
  for(const member of members)group.push(member);
  groups.set(k,group);
 }
 for(const group of groups.values())group.sort((a,b)=>a.order-b.order);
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

/** Preserve all actual finite pavement edges before choosing a projection.
 * A long route's dominant bearing is not permission to drop its curved legs. */
export function roadBoundaryChords(group:readonly IndexedDividerRoad[],context:FootprintContext):BoundaryChord[]{
 const out:BoundaryChord[]=[];
 for(const item of group){
  const {r}=item,boundary=createRoadBoundaryPlan(r,context.junctions,context.landings);
  for(let i=0;i+1<r.pts.length;i++){
   const span=boundary.span(i);if(!span)continue;
   // Broad peer admission already validated the raw and parsed direction.
   // Do not lose reversed raw-only travel orientation at the edge consumer.
   const direction=r.legacyPairedWidthPeers?.size?broadSourceDirection(r.road):r.road.oneway==='-1'?-1:1;
   if(direction===null)throw Error('Contradictory broad peer direction '+r.road.id);
   const {ux,uz,quad}=span;
   for(const side of [-1,1] as const){
    const k=side<0?'left':'right',sourceA=boundary.sections[i][k],sourceB=boundary.sections[i+1][k];
    const a=quad[side<0?0:1],b=quad[side<0?3:2];
    out.push({...item,segment:i,side,a,b,sourceA,sourceB,ux,uz,tx:direction*ux,tz:direction*uz,
     minX:Math.min(a.x,b.x),maxX:Math.max(a.x,b.x),minZ:Math.min(a.z,b.z),maxZ:Math.max(a.z,b.z)});
   }
  }
 }
 return out;
}
/** Use a stable chart for each finite pair. The preferred chart preserves
 * comparable stations on ordinary parallel runs. On a turning leg choose
 * the bisector of the two local (unoriented) tangents instead. */
export function pairStationAxis(a:BoundaryChord,b:BoundaryChord,preferred:DividerAxis):DividerAxis{
 const dot=(c:BoundaryChord)=>Math.abs(c.ux*preferred.ux+c.uz*preferred.uz);
 if(dot(a)>=.75&&dot(b)>=.75)return preferred;
 const sign=a.ux*b.ux+a.uz*b.uz<0?-1:1;
 let ux=a.ux+sign*b.ux,uz=a.uz+sign*b.uz;
 const len=Math.hypot(ux,uz);
 if(len<1e-8)throw Error('Degenerate paired road station frame');
 ux/=len;uz/=len;
 // Canonical sign independent of which chord is visited first.
 if(ux< -1e-8||Math.abs(ux)<=1e-8&&uz<0){ux=-ux;uz=-uz;}
 return {ux,uz,nx:-uz,nz:ux};
}
/** Retain actual unextended source stations separately from seam slack. */
export function projectDividerEdge(e:BoundaryChord,axis:DividerAxis):DividerEdge|null{
 const along=e.ux*axis.ux+e.uz*axis.uz;
 if(Math.abs(along)<.2)return null;
 const sourceS0=station(e.sourceA,axis),sourceS1=station(e.sourceB,axis),s0=station(e.a,axis),s1=station(e.b,axis);
 if(Math.abs(sourceS1-sourceS0)<.05||Math.abs(s1-s0)<.05||(s1-s0)*along<=0)return null;
 const forward=s1>s0;
 return {...e,kind:e.side*along>0?'high':'low',s0,s1,sourceS0,sourceS1,lo:Math.min(s0,s1),hi:Math.max(s0,s1),
  terminalLo:forward?e.segment===0:e.segment===e.r.pts.length-2,
  terminalHi:forward?e.segment===e.r.pts.length-2:e.segment===0};
}
/** Station interpolation never extrapolates an archived edge chord. */
export function sampleDividerEdge(edge:DividerEdge,s:number):P{
 const t=Math.max(0,Math.min(1,(s-edge.s0)/(edge.s1-edge.s0)));
 return {x:edge.a.x+(edge.b.x-edge.a.x)*t,z:edge.a.z+(edge.b.z-edge.a.z)*t,y:edge.a.y+(edge.b.y-edge.a.y)*t};
}
