/**
 * File: src/planet/medianLaneReconstruction.ts — median lane capacity contract.
 * L3 transient geometry policy, no source writes, IO, terrain or mesh ownership.
 * Consumes finite actual road-edge cells (not a name or one-way flag alone).
 * Consumer chunkCorridorTopology: propose station widths before final cells,
 * then certify each owner against the recomputed reciprocal boundaries.
 * roadBoundaryPlan consumes the same station half-widths for pavement, support,
 * divider edges and sidewalk offsets. Explicit dimensions stay protected.
 * Owner rule: two lanes per direction by default when source evidence is absent;
 * preserve evidenced single-lane and asymmetric layouts. Higher inferred counts
 * require full finite same-count direct-peer coverage on each source span. 3.2 m/lane and 0.5 m residual reservation are provisional
 * engineering floors, not surveyed dimensions. Unfit, ambiguous, protected
 * or junction/structure sections remain unresolved, never receive fake paint.
 * Bounded broad phase; conservative all-grade road and external obstacle veto.
 * Tests median-lane-reconstruction.ts; full integration and native mesh pending.
 */
import {createRoadBoundaryPlan} from './roadBoundaryPlan.ts';
import {permitsGroundCorridorEvidence,permitsProvisionalGroundFit,broadSourceDirection} from './roadProvisionalWidthEvidence.ts';
import {hasRoundaboutIdentity} from './roundaboutCurvePlan.ts';
import {resolveRoadDimensions} from './roadDimensionPolicy.ts';
import {FiniteBoundsIndex,type FiniteBounds} from './finiteBoundsIndex.ts';
import type {DividerEdgeCell} from './dividerCellContinuity.ts';
import type {ResolvedRoadCorridor} from './chunkCorridorTypes.ts';
import type {FootprintContext} from './medianRoadFootprint.ts';
import type {RoadSurfacePoint as P,RoadSurfaceQuad} from './roadSurfaceTriangles.ts';
export const MEDIAN_LANE_WIDTH_M=3.2;
const MIN_MEDIAN_M=.5, EPS=1e-6, MAX_WORK=2_000_000;
export type MedianLaneProfile={halfWidths:number[];requiredLaneCounts:number[];laneCounts:number[];laneIntervals:Span[][]};
export type MedianLaneDecision={roadId:string;segment:number;requiredLanes:number;certifiedLanes:number;minWidthM:number;reason:'compliant'|'unresolved-median-lane-capacity'};
type Span=[number,number];
type Plan=ReturnType<typeof createRoadBoundaryPlan>;
type Entry=FiniteBounds&{r:ResolvedRoadCorridor;i:number;q:RoadSurfaceQuad;changed:boolean};
const spanCount=(r:ResolvedRoadCorridor)=>r.pts.length-1;
const spans=(r:ResolvedRoadCorridor)=>Array.from({length:spanCount(r)},():Span[]=>[]);
const full=(s:Span[])=>{let end=0;for(const [a,b] of [...s].sort((x,y)=>x[0]-y[0])){if(a>end+EPS)return false;end=Math.max(end,b);}return end>=1-EPS;};
const ground=(r:ResolvedRoadCorridor)=>!r.isFootway&&!r.roundabout&&permitsGroundCorridorEvidence(r.road)&&!hasRoundaboutIdentity(r.road)&&r.road.sourceTags?.junction!=='roundabout'&&broadSourceDirection(r.road)!==null;
/** Invalid or contradictory lane metadata is not permission to resize. */
function laneEvidence(r:ResolvedRoadCorridor):{count:number;valid:boolean;explicit:boolean}{
 const p=r.road.lanes,t=r.road.sourceTags?.lanes;
 const raw=t===undefined?undefined:/^\d+$/.test(t.trim())?Number(t):NaN;
 const valid=[p,raw].every(v=>v===undefined||Number.isSafeInteger(v)&&v>=1&&v<=16)&&!(p!==undefined&&raw!==undefined&&p!==raw);
 return {count:valid?(p??raw??2):2,valid,explicit:p!==undefined||raw!==undefined};
}
const canExpand=(r:ResolvedRoadCorridor)=>ground(r)&&permitsProvisionalGroundFit(r.road)&&(!r.road.widthEvidence||r.road.widthEvidence.source==='type_estimate')&&r.road.lanes===undefined&&['legacy-estimate','class-default'].includes(resolveRoadDimensions(r.road).basis);
function actualPair(c:DividerEdgeCell){return !c.terminal&&c.edges[0].r!==c.edges[1].r;}
function opposite(c:DividerEdgeCell){const [a,b]=c.edges,da=broadSourceDirection(a.r.road),db=broadSourceDirection(b.r.road);return da!==null&&db!==null&&da*db*(a.ux*b.ux+a.uz*b.uz)<=-.75;}
/** Both owners must cover the same unextended source stations. */
function commonWindow(c:DividerEdgeCell):Span|null{
 const lo=Math.max(c.lo,...c.edges.map(e=>Math.min(e.sourceS0,e.sourceS1))),hi=Math.min(c.hi,...c.edges.map(e=>Math.max(e.sourceS0,e.sourceS1)));
 return hi-lo>EPS?[lo,hi]:null;
}
function union(s:Span[]):Span[]{const out:Span[]=[];for(const [a,b] of [...s].sort((x,y)=>x[0]-y[0])){const last=out.at(-1);if(last&&a<=last[1]+EPS)last[1]=Math.max(last[1],b);else out.push([a,b]);}return out;}
function cellWindow(c:DividerEdgeCell,e:DividerEdgeCell['edges'][number]):Span|null{
 const d=e.sourceS1-e.sourceS0;if(Math.abs(d)<EPS)return null;
 const window=commonWindow(c);if(!window)return null;
 const a=(window[0]-e.sourceS0)/d,b=(window[1]-e.sourceS0)/d;
 const lo=Math.max(0,Math.min(a,b)),hi=Math.min(1,Math.max(a,b));return hi-lo>EPS?[lo,hi]:null;
}
function bounds(q:readonly P[]):FiniteBounds{return {minX:Math.min(...q.map(p=>p.x)),maxX:Math.max(...q.map(p=>p.x)),minZ:Math.min(...q.map(p=>p.z)),maxZ:Math.max(...q.map(p=>p.z))};}
type Tri=readonly[P,P,P];
const triangles=(q:RoadSurfaceQuad):readonly Tri[]=>[[q[0],q[1],q[2]],[q[0],q[2],q[3]]];
const area=(q:Tri)=>(q[1].x-q[0].x)*(q[2].z-q[0].z)-(q[1].z-q[0].z)*(q[2].x-q[0].x);
/** Strict positive-area triangle overlap. Shared edges alone are not collisions. */
function overlap(a:Tri,b:Tri):boolean{
 if(Math.abs(area(a))<EPS||Math.abs(area(b))<EPS)return false;
 for(const t of [a,b])for(let i=0;i<3;i++){
  const p=t[i],q=t[(i+1)%3],dx=q.x-p.x,dz=q.z-p.z,len=Math.hypot(dx,dz);if(len<EPS)continue;
  const project=(v:P)=>((v.x-p.x)*dz-(v.z-p.z)*dx)/len;
  const u=a.map(project),v=b.map(project);
  if(Math.min(Math.max(...u),Math.max(...v))-Math.max(Math.min(...u),Math.min(...v))<=EPS)return false;
 }
 return true;
}
function quadsOverlap(a:RoadSurfaceQuad,b:RoadSurfaceQuad){return triangles(a).some(t=>triangles(b).some(u=>overlap(t,u)));}
/** Build a bounded exact overlap veto from convex external exclusion rings.
 * Water/bank quads and triangulated building/measured rings use the same local
 * chart; conservative bridge/ring bounding boxes are also permitted inputs.
 */
export function createMedianLaneObstacleQuery(rings:readonly (readonly {x:number;z:number}[])[]){
 const entries:(FiniteBounds&{tri:Tri})[]=[];
 for(const ring of rings){
  if(ring.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.z)))throw Error('Nonfinite median lane exclusion');
  const p=ring.map(v=>({...v,y:0}));
  for(let i=1;i+1<p.length;i++){const tri:Tri=[p[0],p[i],p[i+1]];if(Math.abs(area(tri))>=EPS)entries.push({tri,...bounds(tri)});}
 }
 const index=new FiniteBoundsIndex(entries);let work=0;
 return (ring:readonly P[]):boolean=>{
  if(ring.length!==4||ring.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.z)))throw Error('Invalid median lane query ring');
  const q:RoadSurfaceQuad=[ring[0],ring[1],ring[2],ring[3]],near=index.query(bounds(q));
  work+=near.length;if(work>MAX_WORK)throw Error('Median lane obstacle budget exceeded');
  return triangles(q).some(t=>near.some(e=>overlap(t,e.tri)));
 };
}
function nominal(r:ResolvedRoadCorridor,i:number){return r.medianLaneProfile?.halfWidths[i]??r.halfW;}
function spanWidth(r:ResolvedRoadCorridor,p:Plan,i:number){
 const span=p.span(i);if(!span)return 0;
 // A miter's diagonal length alone is not usable lateral lane capacity.
 return Math.min(...[i,i+1].map(j=>{const s=p.sections[j];return Math.min(2*(s.halfW??r.halfW),Math.abs((s.right.x-s.left.x)*-span.uz+(s.right.z-s.left.z)*span.ux));}));
}
/** Resolve lane counts per finite source span. Directly evidenced counts
 * above two are inherited only when the SAME count covers that entire span;
 * a short turn-lane peer must not widen unrelated stations of a longer road.
 * Explicit counts on the owner itself remain authoritative. */
function targets(roads:readonly ResolvedRoadCorridor[],cells:readonly DividerEdgeCell[]){
 type Witness={count:number;span:Span};
 const evidence=new Map<ResolvedRoadCorridor,Witness[][]>();
 for(const c of cells)if(actualPair(c)&&commonWindow(c)){
  const [a,b]=c.edges;
  for(const [e,peer] of [[a,b],[b,a]] as const){
   const window=cellWindow(c,e);if(!window)continue;
   let rows=evidence.get(e.r);if(!rows){rows=Array.from({length:spanCount(e.r)},()=>[]);evidence.set(e.r,rows);}
   const other=laneEvidence(peer.r);
   const count=opposite(c)&&ground(e.r)&&ground(peer.r)&&other.explicit&&other.valid?Math.max(2,other.count):2;
   rows[e.segment].push({count,span:window});
  }
 }
 return new Map(roads.filter(r=>evidence.has(r)).map(r=>{
  const own=laneEvidence(r),rows=evidence.get(r)!;
  return [r,rows.map(w=>{
   if(!w.length)return 0;
   if(own.explicit)return own.count;
   const counts=new Set(w.map(e=>e.count));
   return counts.size===1&&full(w.map(e=>e.span))?w[0].count:2;
  })] as const;
 }));
}
const fitsLaneMetadata=(r:ResolvedRoadCorridor,n:number)=>{const e=laneEvidence(r);return e.valid&&(!e.explicit||e.count===n);};
function safeSegment(r:ResolvedRoadCorridor,i:number,context:FootprintContext){
 const [a,b]=r.pts.slice(i,i+2);if(!a||!b||r.segIsCulvert?.[i]||r.segInRoundaboutZone?.[i]||a.overCanal||b.overCanal)return false;
 return [a,b].every(p=>{if(context.landings.has(p.key))return false;const n=context.junctions.get(p.key);return !n||n.count<=1&&!n.continuation&&!n.throughSection&&!n.insideRoundabout;});
}
/** Widths are nested in the same canonical chart. Clamp tapers to 1:4 per
 * lateral edge while retaining the original widths at protected stations. */
function taper(r:ResolvedRoadCorridor){const h=r.medianLaneProfile!.halfWidths;
 for(let i=1;i<h.length;i++){const a=r.pts[i-1],b=r.pts[i];h[i]=Math.min(h[i],h[i-1]+.25*Math.hypot(a.e-b.e,a.s-b.s));}
 for(let i=h.length-2;i>=0;i--){const a=r.pts[i],b=r.pts[i+1];h[i]=Math.min(h[i],h[i+1]+.25*Math.hypot(a.e-b.e,a.s-b.s));}
}
/** Caller supplies fixed building/water/bridge/measured-pavement exclusions.
 * No paint is certified until the actual divider cells are reconstructed. */
export function proposeMedianLaneWidths(roads:readonly ResolvedRoadCorridor[],cells:readonly DividerEdgeCell[],context:FootprintContext,blocked:(ring:readonly P[])=>boolean):boolean{
 if(roads.some(r=>r.medianLaneProfile!==undefined))throw Error('Median lane planning requires fresh topology');
 const need=targets(roads,cells);if(!need.size)return false;
 const plans=new Map([...need.keys()].map(r=>[r,createRoadBoundaryPlan(r,context.junctions,context.landings)]));
 const support=new Map([...need.keys()].map(r=>[r,spans(r)]));
 for(const [r,n] of need){r.medianLaneProfile={halfWidths:r.pts.map(()=>r.halfW),requiredLaneCounts:r.pts.slice(1).map(()=>0),laneCounts:r.pts.slice(1).map(()=>0),laneIntervals:spans(r)};}
 for(const c of cells){if(!actualPair(c))continue;const [a,b]=c.edges; if(!need.has(a.r)||!need.has(b.r))continue;
  const n=(e:typeof a)=>need.get(e.r)![e.segment];
  for(const e of [a,b])if(cellWindow(c,e))e.r.medianLaneProfile!.requiredLaneCounts[e.segment]=n(e);
  if(!opposite(c)||![a,b].every(e=>n(e)>0&&ground(e.r)&&fitsLaneMetadata(e.r,n(e))&&safeSegment(e.r,e.segment,context)))continue;
  const extra=[a,b].map(e=>Math.max(0,n(e)*MEDIAN_LANE_WIDTH_M/2-e.r.halfW));
  if([a,b].some((e,i)=>extra[i]>EPS&&!canExpand(e.r)))continue;
  const growth=[a,b].reduce((sum,e,i)=>sum+extra[i]*Math.max(plans.get(e.r)!.sections[e.segment].scale,plans.get(e.r)!.sections[e.segment+1].scale),0);
  if(Math.min(c.high0-c.low0,c.high1-c.low1)<growth+MIN_MEDIAN_M)continue;
  for(const e of [a,b]){const s=cellWindow(c,e);if(s)support.get(e.r)![e.segment].push(s);}
 }
 for(const [r,counts] of need){if(!canExpand(r))continue;const covered=support.get(r)!.map(full),h=r.medianLaneProfile!.halfWidths;
  // A vertex may widen only when all adjacent finite spans have supported
  // capacity. Tapers at junctions or unsupported ends retain original width.
  for(let i=0;i<h.length;i++)if((i===0||covered[i-1])&&(i===h.length-1||covered[i])&&h.length>1){
   const n=Math.min(counts[i-1]??Infinity,counts[i]??Infinity);
   h[i]=Math.max(h[i],n*MEDIAN_LANE_WIDTH_M/2);
  }
  taper(r);
 }
 const changed=(r:ResolvedRoadCorridor,i:number)=>nominal(r,i)>r.halfW+EPS||nominal(r,i+1)>r.halfW+EPS;
 // Exact canonical triangle comparisons against all proposed roads; reject
 // any new/changed span with any overlap (including other grade, conservative).
 // A changed span touching an existing intersection is not certified here.
 const verify=()=>{
  const entries:Entry[]=[];
  for(const r of roads){const p=createRoadBoundaryPlan(r,context.junctions,context.landings);for(let i=0;i<spanCount(r);i++){const s=p.span(i);if(s)entries.push({r,i,q:s.quad,changed:changed(r,i),...bounds(s.quad)});}}
  const index=new FiniteBoundsIndex(entries),bad:Entry[]=[];let work=0;
  for(const e of entries)if(e.changed){const old=plans.get(e.r)!.span(e.i)!;
   const ts=triangles(e.q),prior=triangles(old.quad);
   if(ts.some((t,i)=>Math.abs(area(t))<EPS||area(t)*area(prior[i])<=0)||blocked(e.q)){bad.push(e);continue;}
   const near=index.query(e);work+=near.length;if(work>MAX_WORK)throw Error('Median lane clearance budget exceeded');
   if(near.some(f=>f!==e&&quadsOverlap(e.q,f.q)))bad.push(e);
  }
  return bad;
 };
 if(!roads.some(r=>r.pts.slice(1).some((_,i)=>changed(r,i))))return false;
 // Reset both vertices of any conflicting finite span, then reapply the
 // taper constraint. A second failure reverts the entire expansion, never
 // publishes partially unchecked geometry.
 const bad=verify();for(const e of bad){const h=e.r.medianLaneProfile!.halfWidths;h[e.i]=h[e.i+1]=e.r.halfW;}
 for(const r of need.keys())taper(r);
 if(bad.length&&verify().length){for(const r of need.keys())r.medianLaneProfile!.halfWidths.fill(r.halfW);return false;}
 return roads.some(r=>r.pts.slice(1).some((_,i)=>changed(r,i)));
}
/** Re-certify only finite common coverage where both owners actually have
 * sufficient width. Marking offsets are downstream, never width evidence. */
export function certifyMedianLanes(roads:readonly ResolvedRoadCorridor[],cells:readonly DividerEdgeCell[],context:FootprintContext,blocked:(ring:readonly P[])=>boolean=()=>false):MedianLaneDecision[]{
 const need=targets(roads,cells),coverage=new Map([...need.keys()].map(r=>[r,spans(r)])),plans=new Map([...need.keys()].map(r=>[r,createRoadBoundaryPlan(r,context.junctions,context.landings)]));
 for(const [r,n] of need){r.medianLaneProfile??={halfWidths:r.pts.map(()=>r.halfW),requiredLaneCounts:r.pts.slice(1).map(()=>0),laneCounts:r.pts.slice(1).map(()=>0),laneIntervals:spans(r)};}
 const clearance=new Map<ResolvedRoadCorridor,Map<number,boolean>>();
 const clear=(e:DividerEdgeCell['edges'][number])=>{let cache=clearance.get(e.r);if(!cache){cache=new Map();clearance.set(e.r,cache);}if(!cache.has(e.segment)){const q=plans.get(e.r)!.span(e.segment)?.quad;cache.set(e.segment,!!q&&!blocked(q));}return cache.get(e.segment)!;};
 for(const c of cells){if(!actualPair(c))continue;const [a,b]=c.edges; if(!need.has(a.r)||!need.has(b.r))continue;
  const n=(e:typeof a)=>need.get(e.r)![e.segment];
  for(const e of [a,b])if(cellWindow(c,e))e.r.medianLaneProfile!.requiredLaneCounts[e.segment]=Math.max(n(e),e.r.medianLaneProfile!.requiredLaneCounts[e.segment]);
  if([a,b].some(e=>e.r.medianLaneProfile!.requiredLaneCounts[e.segment]!==n(e)))continue;
  if(!opposite(c)||Math.min(c.high0-c.low0,c.high1-c.low1)<=EPS||![a,b].every(e=>ground(e.r)&&fitsLaneMetadata(e.r,n(e))&&clear(e)&&spanWidth(e.r,plans.get(e.r)!,e.segment)>=n(e)*MEDIAN_LANE_WIDTH_M-EPS))continue;
  for(const e of [a,b]){const s=cellWindow(c,e);if(s&&e.r.medianLaneProfile!.requiredLaneCounts[e.segment]===n(e))coverage.get(e.r)![e.segment].push(s);}
 }
 const decisions:MedianLaneDecision[]=[];
 for(const r of roads){const p=r.medianLaneProfile;if(!p)continue;const plan=plans.get(r)??createRoadBoundaryPlan(r,context.junctions,context.landings);
  for(let i=0;i<p.requiredLaneCounts.length;i++){const n=p.requiredLaneCounts[i];p.laneIntervals[i]=n>0&&need.get(r)?.[i]===n?union(coverage.get(r)?.[i]??[]):[];p.laneCounts[i]=n>0&&full(p.laneIntervals[i])?n:0;if(!n)continue;
   decisions.push({roadId:r.road.id,segment:i,requiredLanes:n,certifiedLanes:p.laneCounts[i],minWidthM:spanWidth(r,plan,i),reason:p.laneCounts[i]===n?'compliant':'unresolved-median-lane-capacity'});
  }
 }
 return decisions;
}
/** Fractions of the actual canonical cross-section for all N-1 separators. */
export function medianLaneSeparatorFractions(count:number):number[]{
 if(!Number.isSafeInteger(count)||count<1||count>16)throw RangeError('Invalid median lane count');
 return Array.from({length:count-1},(_,i)=>(i+1)/count);
}
