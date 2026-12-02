/**
 * File: src/planet/dividerEdgeCells.ts — production divider footprint inference.
 * L3 pure finite road-edge area construction. Depends on dividerRoadEdges.ts,
 * dividerCellContinuity.ts, finiteBoundsIndex.ts, roundaboutCurvePlan.ts,
 * chunkCorridorTypes.ts, medianRoadFootprint.ts (context), constants.ts.
 * Consumer chunkCorridorTopology.ts. Original name/ref keys and mutual
 * broad peers are checked per pair even inside a linked identity component.
 * Original same-key preferred axes remain unchanged. Cross-key peers share
 * finite cell retention across the actual connected reservation.
 * Public deriveRoadEdgeDividers and
 * applyDividerEdgeOwnership (re-export of dividerSideOwnership.ts).
 * Owns temporary cells; semantic side claims are caller-owned optional output. Local metres, WGS84.
 * Opposing, same-identity actual facing miter edges define the whole area
 * between them; v0.1.111 finite pair-local station charts preserve turning legs,
 * with world-space connectivity, no per-strip minimum-width estimate,
 * no rounding, no old widening/partition/cap pipeline. Narrow evidence anchors
 * broad cells; true road/core/water/measured exclusions happen later.
 * Verified Belcan flared approaches may use opposite station directions,
 * guarded source-pair identity and the measured ring's finite diameter;
 * ordinary pairs retain the strict direction and width gates. Dependency:
 * belcanCarriagewayEvidence.ts. 18m width, .35m grade, .75 direction and .05m
 * independent seed span are provisional inference limits, not measurements.
 * Positive sub-5cm overlap cells may connect already anchored reservations;
 * they cannot independently seed a component or admit a terminal wedge.
 * Numerical station tolerance is 1 micrometre. No arbitrary gap closure or survey.
 * v0.1.107 semantic ownership is restricted to both actual source spans;
 * numerical pavement overhang participates only in physical area. Full-side
 * suppression requires actual full source coverage, not a .995 threshold.
 * Verified terminal wedge only where both actual edge endpoints enter the
 * same owned roundabout core. v0.1.112 removes whole approach-zone rejection;
 * actual road/core polygons own physical exclusion, not an inferred zone.
 * Deterministic. Tests divider-road-edge-reconstruction.ts, civil-corridor-integration.ts,
 * divider-short-overlap.ts, divider-peer-grouping.ts. Candidate: integrated/native validation outstanding.
 * Knowledge core-dependencies.md/recording-audit-register.md; v0.1.102 candidate.
 */
import {dividerRoadGroups,dividerRoadKey,mutualLegacyWidthPeers,groupAxis,roadBoundaryChords,projectDividerEdge,pairStationAxis,sampleDividerEdge,lateral,type DividerAxis,type DividerEdge,type BoundaryChord} from './dividerRoadEdges.ts';
import {retainAnchoredDividerCells,type DividerEdgeCell} from './dividerCellContinuity.ts';
import {FiniteBoundsIndex} from './finiteBoundsIndex.ts';
import {ownsRoundaboutCore} from './roundaboutCurvePlan.ts';
import {type MedianStripSpec,type ResolvedRoadCorridor,type RoundaboutEnvelope} from './chunkCorridorTypes.ts';
import type {FootprintContext} from './medianRoadFootprint.ts';
import type {RoadSurfacePoint as P} from './roadSurfaceTriangles.ts';
import {WGS84_MEAN_RADIUS} from '../constants.ts';
import {recordCorroboratedSideClaims,type DividerSideClaim} from './dividerSideOwnership.ts';
export {applyDividerEdgeOwnership} from './dividerSideOwnership.ts';
import {archivedBelcanCarriageway,archivedBelcanOpposingPair} from '../world/belcanCarriagewayEvidence.ts';
const MAX=18,EPS=1e-6,MIN_SEED_SPAN=.05;
type Metric={lat:number;lon:number;my:number;mx:number};
type Row=readonly[P,P];

/** Restrict an affine interval to a physical range without snapping or
 * discarding a valid widening tail. */
function restrict(lo:number,hi:number,a:number,b:number,min:number,max:number):[number,number]|null{
 const d=b-a;
 if(Math.abs(d)<EPS)return a>=min&&a<=max?[lo,hi]:null;
 const u=(min-a)/d,v=(max-a)/d;
 const x=Math.max(0,Math.min(u,v)),y=Math.min(1,Math.max(u,v));
 // Compare the surviving physical length, not a dimensionless fraction.
 return (y-x)*(hi-lo)>EPS?[lo+(hi-lo)*x,lo+(hi-lo)*y]:null;
}
const row=(a:DividerEdge,b:DividerEdge,s:number):Row=>[sampleDividerEdge(a,s),sampleDividerEdge(b,s)];
const width=(r:Row,axis:DividerAxis)=>lateral(r[1],axis)-lateral(r[0],axis);
const grade=(r:Row)=>r[1].y-r[0].y;

/** The existing support/finish metadata record is only an affine chart of
 * a cell bounded by actual road edges, not a legacy inferred strip. */
function cell(a:DividerEdge,b:DividerEdge,axis:DividerAxis,lo:number,hi:number,r0:Row,r1:Row,metric:Metric,terminal=false):DividerEdgeCell|null{
 // A positive shared station fragment can be part of a larger reservation.
 // Keep the existing terminal-wedge admission threshold.
 if(hi-lo<=EPS||(terminal&&hi-lo<MIN_SEED_SPAN))return null;
 const w0=Math.max(0,width(r0,axis)),w1=Math.max(0,width(r1,axis));
 if(Math.max(w0,w1)<.05)return null;
 const owner=a.order<=b.order?a:b;
 const center=(r:Row)=>{
  const x=(r[0].x+r[1].x)/2,z=(r[0].z+r[1].z)/2,y=(r[0].y+r[1].y)/2+.12;
  return {x,z,y,lat:metric.lat-z/metric.my,lon:metric.lon+x/metric.mx,asl:y+(x*x+z*z)/(2*WGS84_MEAN_RADIUS)};
 };
 const p=center(r0),q=center(r1);
 const source:MedianStripSpec={roadId:owner.r.road.id,roadName:(owner.r.road.name||'Boulevard')+' Median',
  dividerBoundaryOwners:[a.r.road.id,b.r.road.id],ax:p.x,az:p.z,bx:q.x,bz:q.z,
  lat1:p.lat,lon1:p.lon,lat2:q.lat,lon2:q.lon,yStart:p.y,yEnd:q.y,aslStart:p.asl,aslEnd:q.asl,
  widthM:Math.max(w0,w1),taper:{startWidthM:w0,endWidthM:w1,nx:axis.nx,nz:axis.nz}};
 return {source,edges:[a,b],lo,hi,low0:lateral(r0[0],axis),high0:lateral(r0[1],axis),
  low1:lateral(r1[0],axis),high1:lateral(r1[1],axis),seed:!terminal&&hi-lo>=MIN_SEED_SPAN&&Math.min(w0,w1)<=6.2,terminal};
}

/** Close only the verified wedge between two finite terminal edge chords.
 * Both actual terminal vertices must lie in the same convex circulating
 * exclusion disk, so the connecting chord cannot invent land outside it. */
function terminalCell(a:DividerEdge,b:DividerEdge,axis:DividerAxis,s:number,end:'lo'|'hi',metric:Metric,roundabouts:readonly RoundaboutEnvelope[]):DividerEdgeCell|null{
 const sa=a[end],sb=b[end],ta=end==='hi'?a.terminalHi:a.terminalLo,tb=end==='hi'?b.terminalHi:b.terminalLo;
 if(!ta||!tb||Math.abs(sa-sb)<.05||Math.abs(sa-sb)>MAX)return null;
 const pa=sampleDividerEdge(a,sa),pb=sampleDividerEdge(b,sb);
 if(Math.abs(pa.y-pb.y)>.35)return null;
 const same=roundabouts.some(rb=>ownsRoundaboutCore(rb.curve)&&[pa,pb].every(p=>
  Math.hypot(p.x-rb.info.cx,p.z-rb.info.cz)<=rb.outerRadiusM+.06&&Math.abs(p.y-rb.ringLocalY)<=.35));
 if(!same)return null;
 const far=end==='hi'?Math.max(sa,sb):Math.min(sa,sb),p=far===sa?pa:pb;
 const outer:Row=[p,p],inner=row(a,b,s);
 if(width(inner,axis)<=0||width(inner,axis)>MAX)return null;
 return end==='hi'?cell(a,b,axis,s,far,inner,outer,metric,true):cell(a,b,axis,far,s,outer,inner,metric,true);
}

/** Construct the complete finite area between actual facing boundary
 * segments in stable pair-local frames. Subdivisions are never finished islands. */
export function deriveRoadEdgeDividers(roads:readonly ResolvedRoadCorridor[],context:FootprintContext,roundabouts:readonly RoundaboutEnvelope[],metric:Metric,sideClaims:DividerSideClaim[]=[]):DividerEdgeCell[]{
 const result:DividerEdgeCell[]=[];
 for(const group of dividerRoadGroups(roads).values()){
  if(group.length<2)continue;
  const preferred=groupAxis(group),edges=roadBoundaryChords(group,context).map((edge,ordinal)=>({...edge,ordinal})),index=new FiniteBoundsIndex(edges);
  // Linked identity components retain each original group's chart. A newly
  // admitted cross-key pair uses the component chart, but no existing
  // same-key pair changes its preferred direction solely due to grouping.
  const keys=new Map(group.map(item=>[item.r,dividerRoadKey(item.r)]));
  const bases=new Map<string,typeof group>();
  for(const item of group){const k=keys.get(item.r)!,base=bases.get(k)??[];base.push(item);bases.set(k,base);}
  const axes=new Map([...bases].map(([k,base])=>[k,bases.size===1?preferred:groupAxis(base)]));
  // A documented flared approach has two finite facing edges that diverge
  // before joining the same measured ring. Do not apply a parallel-chord
  // assumption or an arbitrary 18m cutoff to that exact archived pair.
  const ring=roundabouts.find(rb=>rb.roadId==='w_25976873'&&rb.curve?.measured&&ownsRoundaboutCore(rb.curve));
  const queryPad=ring&&group.some(({r})=>archivedBelcanCarriageway(r.road))?Math.max(MAX,2*ring.outerRadiusM):MAX;
  const cells:DividerEdgeCell[]=[];
  let work=0;
  for(const first of edges){
   const near=index.query({minX:first.minX-queryPad,maxX:first.maxX+queryPad,minZ:first.minZ-queryPad,maxZ:first.maxZ+queryPad});
   work+=near.length;if(work>4_000_000)throw Error('Divider edge pair budget exceeded');
   for(const second of near){
    // Each actual unordered edge pair is considered once, regardless of chart.
    if(second.ordinal<=first.ordinal||first.r===second.r)continue;
    // Transitive group connectivity is not evidence that arbitrary roads
    // form a pair. Preserve every original same-key pair and add only the
    // exact reciprocal cross-key relationship admitted upstream.
    const key=keys.get(first.r)!,sameKey=key===keys.get(second.r);
    if(!sameKey&&!mutualLegacyWidthPeers(first.r,second.r))continue;
    const pairPreferred=sameKey?axes.get(key)!:preferred;
    const knownPair=Boolean(ring&&archivedBelcanOpposingPair(first.r.road,second.r.road));
    if(!knownPair&&first.tx*second.tx+first.tz*second.tz>-.75)continue;
    // A reviewed flared ring pair may need the historical common approach
    // direction. This is evidence of geometry, not a new renderer fallback.
    const axis=knownPair?pairPreferred:pairStationAxis(first,second,pairPreferred);
    const u=projectDividerEdge(first,axis),v=projectDividerEdge(second,axis);
    if(!u||!v||u.kind===v.kind)continue;
    const [a,b]=u.kind==='high'?[u,v]:[v,u];
    const opposite=(a.tx*axis.ux+a.tz*axis.uz)*(b.tx*axis.ux+b.tz*axis.uz)<0;
    const verified=Boolean(knownPair&&opposite);
    if(!verified&&a.tx*b.tx+a.tz*b.tz>-.75)continue;
    const limit=verified&&ring?Math.max(MAX,2*ring.outerRadiusM):MAX;
    const lo=Math.max(a.lo,b.lo),hi=Math.min(a.hi,b.hi);
    // Independently subdivided full-size source chords can intersect for
    // less than 5cm. Connectivity, not that arbitrary overlap length, owns
    // their physical continuity.
    if(hi-lo<=EPS)continue;
    // A corroborated paired road cannot acquire an inner sidewalk merely
    // because its current pavement widths touch or overlap. Semantic claims
    // use the actual centerline order, finite source intervals and grade.
    recordCorroboratedSideClaims(a,b,axis,sideClaims);
    // Restrict only actual positive lateral separation and compatible grade.
    let range=restrict(lo,hi,width(row(a,b,lo),axis),width(row(a,b,hi),axis),0,limit);
    if(!range)continue;
    range=restrict(range[0],range[1],grade(row(a,b,range[0])),grade(row(a,b,range[1])),-.35,.35);
    if(!range||range[1]-range[0]<=EPS)continue;
    const c=cell(a,b,axis,range[0],range[1],row(a,b,range[0]),row(a,b,range[1]),metric);
    if(!c)continue;
    // Exact archive identity corroborates the opposing approach even when
    // the finite local width never narrows to the ordinary 6.2m seed.
    const independent=range[1]-range[0]>=MIN_SEED_SPAN;
    cells.push(verified&&independent?{...c,seed:true}:c);
    // Short connecting fragments must not create newly inferred terminal land.
    if(independent){
     if(Math.abs(range[0]-lo)<=EPS){const t=terminalCell(a,b,axis,lo,'lo',metric,roundabouts);if(t)cells.push(t);}
     if(Math.abs(range[1]-hi)<=EPS){const t=terminalCell(a,b,axis,hi,'hi',metric,roundabouts);if(t)cells.push(t);}
    }
   }
  }
  result.push(...retainAnchoredDividerCells(cells));
 }
 return result;
}

