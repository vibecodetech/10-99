/**
 * File: src/planet/dividerEdgeCells.ts — production divider footprint inference.
 * L3 pure finite road-edge area construction. Depends on dividerRoadEdges.ts,
 * dividerCellContinuity.ts, finiteBoundsIndex.ts, roundaboutCurvePlan.ts,
 * chunkCorridorTypes.ts, medianRoadFootprint.ts (context), constants.ts.
 * Consumer chunkCorridorTopology.ts. Public deriveRoadEdgeDividers and
 * applyDividerEdgeOwnership. Owns temporary cells; only the second function
 * mutates caller-owned pedestrian/paint intervals. Local metres, WGS84.
 * Opposing, same-identity actual facing miter edges define the whole area
 * between them; v0.1.111 finite pair-local station charts preserve turning legs,
 * with world-space connectivity, no per-strip minimum-width estimate,
 * no rounding, no old widening/partition/cap pipeline. Narrow evidence anchors
 * broad cells; true road/core/water/measured exclusions happen later.
 * Verified Belcan flared approaches may use opposite station directions,
 * guarded source-pair identity and the measured ring's finite diameter;
 * ordinary pairs retain the strict direction and width gates. Dependency:
 * belcanCarriagewayEvidence.ts. 18m width, .35m grade, .75 direction and .05m numerical span are provisional
 * inference limits, not measurements. No arbitrary gap closure or survey.
 * v0.1.107 semantic ownership is restricted to both actual source spans;
 * numerical pavement overhang participates only in physical area. Full-side
 * suppression requires actual full source coverage, not a .995 threshold.
 * Verified terminal wedge only where both actual edge endpoints enter the
 * same owned roundabout core. Unresolved turns/irregular rings remain open.
 * Deterministic. Tests divider-road-edge-reconstruction.ts, civil-corridor-integration.ts.
 * Knowledge core-dependencies.md/recording-audit-register.md; v0.1.102 candidate.
 */
import {dividerRoadGroups,groupAxis,roadBoundaryChords,projectDividerEdge,pairStationAxis,sampleDividerEdge,lateral,type DividerAxis,type DividerEdge,type BoundaryChord} from './dividerRoadEdges.ts';
import {retainAnchoredDividerCells,type DividerEdgeCell} from './dividerCellContinuity.ts';
import {FiniteBoundsIndex} from './finiteBoundsIndex.ts';
import {ownsRoundaboutCore} from './roundaboutCurvePlan.ts';
import {pointToSegmentDist2D,type MedianStripSpec,type ResolvedRoadCorridor,type RoundaboutEnvelope} from './chunkCorridorTypes.ts';
import type {FootprintContext} from './medianRoadFootprint.ts';
import type {RoadSurfacePoint as P} from './roadSurfaceTriangles.ts';
import {WGS84_MEAN_RADIUS} from '../constants.ts';
import {archivedBelcanCarriageway,archivedBelcanOpposingPair} from '../world/belcanCarriagewayEvidence.ts';
const MAX=18,EPS=1e-6;
type Metric={lat:number;lon:number;my:number;mx:number};
type Row=readonly[P,P];

/** Restrict an affine interval to a physical range without snapping or
 * discarding a valid widening tail. */
function restrict(lo:number,hi:number,a:number,b:number,min:number,max:number):[number,number]|null{
 const d=b-a;
 if(Math.abs(d)<EPS)return a>=min&&a<=max?[lo,hi]:null;
 const u=(min-a)/d,v=(max-a)/d;
 const x=Math.max(0,Math.min(u,v)),y=Math.min(1,Math.max(u,v));
 return y-x>EPS?[lo+(hi-lo)*x,lo+(hi-lo)*y]:null;
}
const row=(a:DividerEdge,b:DividerEdge,s:number):Row=>[sampleDividerEdge(a,s),sampleDividerEdge(b,s)];
const width=(r:Row,axis:DividerAxis)=>lateral(r[1],axis)-lateral(r[0],axis);
const grade=(r:Row)=>r[1].y-r[0].y;

/** The existing support/finish metadata record is only an affine chart of
 * a cell bounded by actual road edges, not a legacy inferred strip. */
function cell(a:DividerEdge,b:DividerEdge,axis:DividerAxis,lo:number,hi:number,r0:Row,r1:Row,metric:Metric,terminal=false):DividerEdgeCell|null{
 if(hi-lo<.05)return null;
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
  low1:lateral(r1[0],axis),high1:lateral(r1[1],axis),seed:!terminal&&Math.min(w0,w1)<=6.2,terminal};
}

/** Roundabout zone ownership is based on the same actual core as road
 * emission. Do not invent a divider inside an unresolved ring. */
function validApproach(e:BoundaryChord,roundabouts:readonly RoundaboutEnvelope[]):boolean{
 if(!e.r.segInRoundaboutZone[e.segment])return true;
 const near=roundabouts.filter(rb=>pointToSegmentDist2D(rb.info.cx,rb.info.cz,e.a.x,e.a.z,e.b.x,e.b.z).dist<=rb.exclusionRadiusM+e.r.halfW);
 return near.length>0&&near.every(rb=>ownsRoundaboutCore(rb.curve));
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
export function deriveRoadEdgeDividers(roads:readonly ResolvedRoadCorridor[],context:FootprintContext,roundabouts:readonly RoundaboutEnvelope[],metric:Metric):DividerEdgeCell[]{
 const result:DividerEdgeCell[]=[];
 for(const group of dividerRoadGroups(roads).values()){
  if(group.length<2)continue;
  const preferred=groupAxis(group),edges=roadBoundaryChords(group,context).map((edge,ordinal)=>({...edge,ordinal})),index=new FiniteBoundsIndex(edges);
  // A documented flared approach has two finite facing edges that diverge
  // before joining the same measured ring. Do not apply a parallel-chord
  // assumption or an arbitrary 18m cutoff to that exact archived pair.
  const ring=roundabouts.find(rb=>rb.roadId==='w_25976873'&&rb.curve?.measured&&ownsRoundaboutCore(rb.curve));
  const queryPad=ring&&group.some(({r})=>archivedBelcanCarriageway(r.road))?Math.max(MAX,2*ring.outerRadiusM):MAX;
  const cells:DividerEdgeCell[]=[];
  let work=0;
  for(const first of edges){
   if(!validApproach(first,roundabouts))continue;
   const near=index.query({minX:first.minX-queryPad,maxX:first.maxX+queryPad,minZ:first.minZ-queryPad,maxZ:first.maxZ+queryPad});
   work+=near.length;if(work>4_000_000)throw Error('Divider edge pair budget exceeded');
   for(const second of near){
    // Each actual unordered edge pair is considered once, regardless of chart.
    if(second.ordinal<=first.ordinal||first.r===second.r||!validApproach(second,roundabouts))continue;
    const knownPair=Boolean(ring&&archivedBelcanOpposingPair(first.r.road,second.r.road));
    if(!knownPair&&first.tx*second.tx+first.tz*second.tz>-.75)continue;
    // A reviewed flared ring pair may need the historical common approach
    // direction. This is evidence of geometry, not a new renderer fallback.
    const axis=knownPair?preferred:pairStationAxis(first,second,preferred);
    const u=projectDividerEdge(first,axis),v=projectDividerEdge(second,axis);
    if(!u||!v||u.kind===v.kind)continue;
    const [a,b]=u.kind==='high'?[u,v]:[v,u];
    const opposite=(a.tx*axis.ux+a.tz*axis.uz)*(b.tx*axis.ux+b.tz*axis.uz)<0;
    const verified=Boolean(knownPair&&opposite);
    if(!verified&&a.tx*b.tx+a.tz*b.tz>-.75)continue;
    const limit=verified&&ring?Math.max(MAX,2*ring.outerRadiusM):MAX;
    const lo=Math.max(a.lo,b.lo),hi=Math.min(a.hi,b.hi);
    if(hi-lo<.05)continue;
    // Restrict only actual positive lateral separation and compatible grade.
    let range=restrict(lo,hi,width(row(a,b,lo),axis),width(row(a,b,hi),axis),0,limit);
    if(!range)continue;
    range=restrict(range[0],range[1],grade(row(a,b,range[0])),grade(row(a,b,range[1])),-.35,.35);
    if(!range||range[1]-range[0]<.05)continue;
    const c=cell(a,b,axis,range[0],range[1],row(a,b,range[0]),row(a,b,range[1]),metric);
    if(!c)continue;
    // Exact archive identity corroborates the opposing approach even when
    // the finite local width never narrows to the ordinary 6.2m seed.
    cells.push(verified?{...c,seed:true}:c);
    if(Math.abs(range[0]-lo)<=EPS){const t=terminalCell(a,b,axis,lo,'lo',metric,roundabouts);if(t)cells.push(t);}
    if(Math.abs(range[1]-hi)<=EPS){const t=terminalCell(a,b,axis,hi,'hi',metric,roundabouts);if(t)cells.push(t);}
   }
  }
  result.push(...retainAnchoredDividerCells(cells));
 }
 return result;
}

/** Apply the same finite area ownership to both facing pedestrian sides.
 * This operates on actual cell stations, not on legacy capped medians. */
export function applyDividerEdgeOwnership(roads:readonly ResolvedRoadCorridor[],cells:readonly DividerEdgeCell[]):void{
 for(const r of roads)if(r.isMajor&&!r.roundabout&&!r.isFootway)
  r.pairedCarriagewayIntervals=Array.from({length:r.pts.length-1},()=>[]);
 for(const c of cells)for(const e of c.edges){
  const fraction=(s:number)=>Math.max(0,Math.min(1,(s-e.sourceS0)/(e.sourceS1-e.sourceS0)));
  // Rendering seam slack is not mapped paired-carriageway evidence. Both
  // source intervals must own this station before suppressing paint or sidewalk.
  const s0=Math.max(c.lo,...c.edges.map(q=>Math.min(q.sourceS0,q.sourceS1)));
  const s1=Math.min(c.hi,...c.edges.map(q=>Math.max(q.sourceS0,q.sourceS1)));
  if(s1-s0<=EPS)continue;
  const x=fraction(s0),y=fraction(s1),lo=Math.min(x,y),hi=Math.max(x,y);
  if(hi-lo<=EPS)continue;
  e.r.pairedCarriagewayIntervals?.[e.segment].push([lo,hi]);
  const mode=e.side<0?e.r.leftEdgeMode:e.r.rightEdgeMode,breaks=e.side<0?e.r.leftSidewalkBreaks:e.r.rightSidewalkBreaks;
  if(!e.r.segInRoundaboutZone[e.segment]&&lo<=EPS&&hi>=1-EPS)mode[e.segment]='median';
  else breaks[e.segment].push([lo,hi]);
 }
}
