/**
 * File: src/planet/medianLaneReconstruction.ts — median lane capacity contract.
 * L3 transient geometry policy, no source writes, IO, terrain or mesh ownership.
 * Consumes finite actual road-edge cells (not a name or one-way flag alone).
 * Consumer chunkCorridorTopology: propose station widths before final cells,
 * then certify each owner against the recomputed reciprocal boundaries.
 * roadBoundaryPlan consumes the same station half-widths for pavement, support,
 * divider edges and sidewalk offsets. Explicit dimensions stay protected.
 * Owner rule: two lanes per direction by default when source evidence is absent;
 * preserve evidenced single-lane and asymmetric layouts, including raw directional
 * counts on explicitly one-way sources. Ambiguous directional evidence is unresolved. Higher inferred counts
 * require full finite same-count direct-peer coverage on each source span. 3.2 m/lane and 0.5 m residual reservation are provisional
 * engineering floors, not surveyed dimensions. Unfit, ambiguous, protected
 * or junction/structure sections remain unresolved, never receive fake paint.
 * Protected junction stations do not veto the next clear cross-section;
 * structure spans and actual physical conflicts remain hard vetoes. Ordinary
 * bounded normalized source-way seams can widen only as a shared pair;
 * equal endpoint widths and tapers are synchronized after every veto. Coarse
 * roundabout flags defer to a conservative radial footprint only when resolved
 * roundabout geometry is available; absent geometry remains a hard veto.
 * Bounded broad phase; conservative all-grade road and external obstacle veto
 * for both changed geometry and final lane certification. No claim of native
 * junction ownership; competing pavement is unresolved, not silently certified.
 * R29: transactional narrow/wide shared transitions after reciprocal certification.
 * R30: bounded ordered transition admission replaces global eight-candidate veto.
 * Tests median-lane-reconstruction.ts; full integration and native mesh pending.
 */
import {createRoadBoundaryPlan} from './roadBoundaryPlan.ts';
import {planRoadContinuationSection} from './roadContinuationSection.ts';
import {roadSurfaceFinish} from './roadSurfaceAppearance.ts';
import {permitsGroundCorridorEvidence,permitsProvisionalGroundFit,broadSourceDirection,hasRawDirectionalLaneEvidence} from './roadProvisionalWidthEvidence.ts';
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
/** Resolve scalar and raw directional counts without inventing direction.
 * Forward/backward are relative to source digitization, not compass direction.
 * A one-way road cannot also have positive opposite/shared centre lanes;
 * conflicting, malformed or direction-ambiguous metadata remains unresolved. */
function laneEvidence(r:ResolvedRoadCorridor):{count:number;valid:boolean;explicit:boolean}{
 const road=r.road,tags=road.sourceTags,p=road.lanes;
 const parse=(v:string|undefined)=>v===undefined?undefined:/^\d+$/.test(v.trim())?Number(v):NaN;
 const raw=parse(tags?.lanes),directional=hasRawDirectionalLaneEvidence(road);
 const f=parse(tags?.['lanes:forward']),b=parse(tags?.['lanes:backward']),c=parse(tags?.['lanes:both_ways']);
 const explicit=p!==undefined||raw!==undefined||directional;
 const validCount=(v:number|undefined,min:number)=>v===undefined||Number.isSafeInteger(v)&&v>=min&&v<=16;
 const invalid={count:2,valid:false,explicit};
 if(![p,raw].every(v=>validCount(v,1))||p!==undefined&&raw!==undefined&&p!==raw)return invalid;
 if(!directional)return {count:p??raw??2,valid:true,explicit};
 // broadSourceDirection permits a provisional default when both tags are
 // absent. That is NOT explicit direction evidence for directional counts.
 const dir=broadSourceDirection(road);
 if(dir===null||(road.oneway===undefined&&tags?.oneway===undefined)||![f,b,c].every(v=>validCount(v,0)))return invalid;
 const active=dir===1?f:b,opposed=dir===1?b:f;
 if((opposed??0)!==0||(c??0)!==0||active===0)return invalid;
 const total=p??raw;
 if(active!==undefined&&total!==undefined&&active!==total)return invalid;
 const count=active??total;
 return count===undefined?invalid:{count,valid:true,explicit:true};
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
/** A circumscribed polygon, not an inscribed approximation: every point of
 * the outer circulating disk plus the existing 2m reserve remains excluded.
 * The finite polygon replaces its overly broad axis-aligned square. Unknown
 * roundabout geometry never relaxes a flagged span. Local metres only. */
export function roundaboutLaneObstacleRings(context:FootprintContext){
 const sides=32;
 return (context.roundabouts??[]).map(rb=>{
  const x=rb.info.cx,z=rb.info.cz,r=rb.outerRadiusM;
  if(![x,z,r].every(Number.isFinite)||r<=0)throw RangeError('Invalid roundabout lane exclusion');
  const reach=(r+2)/Math.cos(Math.PI/sides);
  return Array.from({length:sides},(_,i)=>{const a=(2*i+1)*Math.PI/sides;return {x:x+reach*Math.cos(a),z:z+reach*Math.sin(a)};});
 });
}
function withRoundaboutClearance(context:FootprintContext,blocked:(ring:readonly P[])=>boolean){
 const rings=roundaboutLaneObstacleRings(context);
 if(!rings.length)return blocked;
 const hit=createMedianLaneObstacleQuery(rings);
 return (ring:readonly P[])=>hit(ring)||blocked(ring);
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
/** A structural span is immutable. Ordinary junction protection belongs to
 * its actual station rather than both adjacent spans. This avoids extending
 * an artificial narrow section a full extra grade sample away from a node. */
function safeSegment(r:ResolvedRoadCorridor,i:number,context:FootprintContext){
 const [a,b]=r.pts.slice(i,i+2);
 return !!a&&!!b&&!r.segIsCulvert?.[i]&&(!r.segInRoundaboutZone?.[i]||!!context.roundabouts?.length)&&!a.overCanal&&!b.overCanal&&!context.landings.has(a.key)&&!context.landings.has(b.key);
}
function safeStation(r:ResolvedRoadCorridor,i:number,context:FootprintContext,shared:ReadonlyMap<ResolvedRoadCorridor,ReadonlySet<number>>){
 const p=r.pts[i];if(context.landings.has(p.key))return false;
 const n=context.junctions.get(p.key);
 return !n||n.count<=1&&!n.throughSection&&!n.insideRoundabout&&(!n.continuation||!!shared.get(r)?.has(i));
}
/** Widths are nested in the same canonical chart. Clamp tapers to 1:4 per
 * lateral edge while retaining the original widths at protected stations. */
function taper(r:ResolvedRoadCorridor){const h=r.medianLaneProfile!.halfWidths;
 for(let i=1;i<h.length;i++){const a=r.pts[i-1],b=r.pts[i];h[i]=Math.min(h[i],h[i-1]+.25*Math.hypot(a.e-b.e,a.s-b.s));}
 for(let i=h.length-2;i>=0;i--){const a=r.pts[i],b=r.pts[i+1];h[i]=Math.min(h[i],h[i+1]+.25*Math.hypot(a.e-b.e,a.s-b.s));}
}
/** Only an ordinary, bounded, equal-base-width continuation may share a
 * provisional widening. A true multi-leg junction, unsafe miter, explicit
 * shared width, landing or ineligible peer retains the old protection.
 * Source nodes and their shared normals remain immutable. */
function provisionalSeams(need:ReadonlyMap<ResolvedRoadCorridor,number[]>,context:FootprintContext){
 type End={r:ResolvedRoadCorridor;i:number};
 const byId=new Map<string,ResolvedRoadCorridor>();
 for(const r of need.keys())if(canExpand(r))byId.set(r.road.id,r);
 const seams:[End,End][]=[],shared=new Map<ResolvedRoadCorridor,Set<number>>();
 for(const [key,node] of context.junctions){
  const c=node.continuation;
  if(!c||node.count!==1||node.throughSection||node.insideRoundabout||context.landings.has(key)||
   c.a.halfW!==undefined||c.b.halfW!==undefined)continue;
  // A normalized bend already owns a shared cross-section. Require matching
  // finite geometry in both directions; a source-way split is not a junction.
  const orientation=c.aEnd===c.bEnd?-1:1;
  if(![c.a.scale,c.b.scale,c.a.nx,c.a.nz,c.b.nx,c.b.nz].every(Number.isFinite)||
   c.a.scale<1-EPS||c.a.scale>1/Math.cos(20*Math.PI/180)+EPS||Math.abs(c.a.scale-c.b.scale)>EPS||
   Math.abs(Math.hypot(c.a.nx,c.a.nz)-1)>EPS||Math.abs(Math.hypot(c.b.nx,c.b.nz)-1)>EPS||
   Math.hypot(c.a.nx-orientation*c.b.nx,c.a.nz-orientation*c.b.nz)>EPS)continue;
  const a=byId.get(c.aId),b=byId.get(c.bId);
  if(!a||!b||a===b||a.halfW!==b.halfW)continue;
  const ai=c.aEnd?a.pts.length-1:0,bi=c.bEnd?b.pts.length-1:0;
  if(a.pts[ai].key!==key||b.pts[bi].key!==key)continue;
  const ap=a.pts[ai],bp=b.pts[bi];
  if(Math.hypot(ap.e-bp.e,ap.s-bp.s)>EPS||Math.abs(ap.y+a.layerY-bp.y-b.layerY)>EPS)continue;
  // Recheck the original continuation miter envelope at the proposed
  // maximum width, not merely at the old provisional width. Curved
  // seams and unusually short source legs must remain physically bounded.
  const an=a.pts[ai===0?1:ai-1],bn=b.pts[bi===0?1:bi-1];
  if(!an||!bn)continue;
  const length=Math.min(Math.hypot(ap.e-an.e,ap.s-an.s),Math.hypot(bp.e-bn.e,bp.s-bn.s));
  const width=Math.max(a.halfW,need.get(a)![ai===0?0:ai-1]*MEDIAN_LANE_WIDTH_M/2,need.get(b)![bi===0?0:bi-1]*MEDIAN_LANE_WIDTH_M/2);
  if(length<.05||(width+1.55)*Math.sqrt(Math.max(0,c.a.scale*c.a.scale-1))>=.4*length)continue;
  seams.push([{r:a,i:ai},{r:b,i:bi}]);
  for(const [r,i] of [[a,ai],[b,bi]] as const){let set=shared.get(r);if(!set){set=new Set();shared.set(r,set);}set.add(i);}
 }
 return {seams,shared};
}
/** Monotone shared-width relaxation. The narrower feasible endpoint owns the
 * seam; a clearance rollback on either side propagates across it and through
 * the 1:4 taper. No wider peer can resurrect a rejected endpoint. */
function synchronizeSeams(seams:ReturnType<typeof provisionalSeams>['seams']){
 let work=0,changed=true;
 while(changed){
  changed=false;
  for(const [a,b] of seams){
   if(++work>MAX_WORK)throw Error('Median lane seam relaxation budget exceeded');
   const x=a.r.medianLaneProfile!.halfWidths,y=b.r.medianLaneProfile!.halfWidths,w=Math.min(x[a.i],y[b.i]);
   for(const [e,h] of [[a,x],[b,y]] as const)if(h[e.i]>w){
    h[e.i]=w;work+=h.length;if(work>MAX_WORK)throw Error('Median lane seam relaxation budget exceeded');
    taper(e.r);changed=true;
   }
  }
 }
}
/** Caller supplies fixed building/water/bridge/measured-pavement exclusions.
 * No paint is certified until the actual divider cells are reconstructed. */
export function proposeMedianLaneWidths(roads:readonly ResolvedRoadCorridor[],cells:readonly DividerEdgeCell[],context:FootprintContext,blocked:(ring:readonly P[])=>boolean):boolean{
 if(roads.some(r=>r.medianLaneProfile!==undefined))throw Error('Median lane planning requires fresh topology');
 const blockedPhysical=withRoundaboutClearance(context,blocked);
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
 const {seams,shared}=provisionalSeams(need,context);
 for(const [r,counts] of need){if(!canExpand(r))continue;const covered=support.get(r)!.map(full),h=r.medianLaneProfile!.halfWidths;
  // A vertex may widen only when all adjacent finite spans have supported
  // capacity. Tapers at junctions or unsupported ends retain original width.
  for(let i=0;i<h.length;i++)if(safeStation(r,i,context,shared)&&(i===0||covered[i-1])&&(i===h.length-1||covered[i])&&h.length>1){
   const n=Math.min(counts[i-1]??Infinity,counts[i]??Infinity);
   h[i]=Math.max(h[i],n*MEDIAN_LANE_WIDTH_M/2);
  }
  taper(r);
 }
 synchronizeSeams(seams);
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
   if(ts.some((t,i)=>Math.abs(area(t))<EPS||area(t)*area(prior[i])<=0)||blockedPhysical(e.q)){bad.push(e);continue;}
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
 synchronizeSeams(seams);
 if(bad.length&&verify().length){for(const r of need.keys())r.medianLaneProfile!.halfWidths.fill(r.halfW);return false;}
 return roads.some(r=>r.pts.slice(1).some((_,i)=>changed(r,i)));
}
/** Re-certify only finite common coverage where both owners actually have
 * sufficient width. Marking offsets are downstream, never width evidence. */
export function certifyMedianLanes(roads:readonly ResolvedRoadCorridor[],cells:readonly DividerEdgeCell[],context:FootprintContext,blocked:(ring:readonly P[])=>boolean=()=>false):MedianLaneDecision[]{
 const blockedPhysical=withRoundaboutClearance(context,blocked);
 const need=targets(roads,cells),coverage=new Map([...need.keys()].map(r=>[r,spans(r)])),plans=new Map([...need.keys()].map(r=>[r,createRoadBoundaryPlan(r,context.junctions,context.landings)]));
 for(const [r,n] of need){r.medianLaneProfile??={halfWidths:r.pts.map(()=>r.halfW),requiredLaneCounts:r.pts.slice(1).map(()=>0),laneCounts:r.pts.slice(1).map(()=>0),laneIntervals:spans(r)};}
 // Certification must inspect *all* canonical road footprints, including
 // unchanged measured roads and unrelated crossing ways. The widening pass
 // checks only changed spans and cannot certify the original geometry.
 // Keep the existing conservative all-grade overlap policy until an
 // authoritative grade-separated/junction ownership plan is available.
 const entries:Entry[]=[],byRoad=new Map<ResolvedRoadCorridor,Map<number,Entry>>();
 for(const r of roads){
  const plan=plans.get(r)??createRoadBoundaryPlan(r,context.junctions,context.landings),row=new Map<number,Entry>();
  byRoad.set(r,row);
  for(let i=0;i<spanCount(r);i++){
   const q=plan.span(i)?.quad;if(!q)continue;
   const entry={r,i,q,changed:false,...bounds(q)};entries.push(entry);row.set(i,entry);
  }
 }
 const index=new FiniteBoundsIndex(entries),clearance=new Map<Entry,boolean>();let work=0;
 const clear=(e:DividerEdgeCell['edges'][number])=>{
  const entry=byRoad.get(e.r)?.get(e.segment);if(!entry)return false;
  if(!clearance.has(entry)){
   const near=index.query(entry);work+=near.length;
   if(work>MAX_WORK)throw Error('Median lane certification clearance budget exceeded');
   const ts=triangles(entry.q);
   // Shared edges are not overlap. Degenerate or folded quads cannot support
   // certification even if their nominal station widths are sufficient.
   clearance.set(entry,ts.every(t=>Math.abs(area(t))>=EPS)&&area(ts[0])*area(ts[1])>0&&
    safeSegment(entry.r,entry.i,context)&&!blockedPhysical(entry.q)&&
    !near.some(other=>other!==entry&&quadsOverlap(entry.q,other.q)));
  }
  return clearance.get(entry)!;
 };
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
/** Reconcile a narrow/wide source split only after both carriageways have
 * real median evidence. Trial the shared miter on a detached topology and
 * publish it only if the actual new pavement and reciprocal divider cells
 * pass the same physical certification, with no loss of existing capacity.
 * R30: bounded deterministic per-candidate admission, not an all-or-nothing
 * candidate-count cliff. Work beyond the scan budget remains unresolved.
 * No source geometry or dimensional evidence is modified. */
export function reconcileMedianWidthTransitions(roads:readonly ResolvedRoadCorridor[],context:FootprintContext,baseline:readonly MedianLaneDecision[],rebuild:(roads:readonly ResolvedRoadCorridor[],context:FootprintContext)=>readonly DividerEdgeCell[],blocked:(ring:readonly P[])=>boolean):boolean{
 type End={r:ResolvedRoadCorridor;i:number;segment:number;end:boolean};
 const ends=new Map<string,End[]>();
 for(const r of roads){if(r.isFootway)continue;for(const i of [0,r.pts.length-1]){if(r.pts.length<2)continue;const key=r.pts[i].key;if(!context.junctions.has(key))continue;const row=ends.get(key)??[];row.push({r,i,segment:i===0?0:i-1,end:i!==0});ends.set(key,row);}}
 const normalized=(s:string|undefined)=>(s??'').trim().toLowerCase().replace(/\s+/g,' ');
 const target=MEDIAN_LANE_WIDTH_M;
 const candidates=[...ends].filter(([key,row])=>{
  const node=context.junctions.get(key)!;
  if(row.length!==2||node.count!==2||node.continuation||node.throughSection||node.insideRoundabout||context.landings.has(key))return false;
  const [a,b]=row,n=a.r.halfW<b.r.halfW?a:b,w=n===a?b:a;
  if(n.r===w.r||n.r.halfW<1.5||n.r.halfW>=target-EPS||w.r.halfW<target||w.r.halfW>=target*1.5||Math.abs(n.r.road.width-2*n.r.halfW)>EPS)return false;
  if(!row.every(e=>canExpand(e.r)&&!e.r.road.widthEvidence&&!laneEvidence(e.r).explicit&&e.r.medianLaneProfile?.requiredLaneCounts[e.segment]===2&&safeSegment(e.r,e.segment,context)&&!e.r.segInRoundaboutZone[e.segment]))return false;
  const ar=a.r.road,br=b.r.road,an=normalized(ar.name),bn=normalized(br.name),af=normalized(ar.ref),bf=normalized(br.ref);
  if(ar.highway!==br.highway||!((an&&an===bn)||(af&&af===bf))||roadSurfaceFinish(ar)==='unpaved'||roadSurfaceFinish(br)==='unpaved')return false;
  const ad=broadSourceDirection(ar),bd=broadSourceDirection(br);
  if(ad===null||bd===null||(a.end?1:-1)*ad!==-(b.end?1:-1)*bd)return false;
  const ap=a.r.pts[a.i],bp=b.r.pts[b.i];
  return Math.hypot(ap.e-bp.e,ap.s-bp.s)<=EPS&&Math.abs(ap.y+a.r.layerY-bp.y-b.r.layerY)<=EPS;
 }).sort(([a],[b])=>a<b?-1:a>b?1:0);
 // Each trial rebuilds the complete local topology. Bound the number of
 // full scans by both a hard trial cap and an estimated span-visit budget.
 // Do not discard eligible independent seams merely because more exist.
 const totalSpans=roads.reduce((sum,r)=>sum+Math.max(0,spanCount(r)),0);
 const maxTrials=Math.min(32,Math.max(1,Math.floor(24000/Math.max(1,totalSpans))));
 const physical=withRoundaboutClearance(context,blocked);
 const keyOf=(d:MedianLaneDecision)=>`${d.roadId}:${d.segment}`;
 let accepted=false,prior=baseline;
 for(const [key,row] of candidates.slice(0,maxTrials)){
  const [a,b]=row;
  const leg=(e:End)=>{const p=e.r.pts[e.i],q=e.r.pts[e.end?e.i-1:1];return {id:e.r.road.id,end:e.end,dx:q.e-p.e,dz:q.s-p.s};};
  const common=planRoadContinuationSection(leg(a),leg(b),target+1.55);if(!common)continue;
  common.a.halfW=common.b.halfW=target;
  const junctions=new Map(context.junctions),node=context.junctions.get(key)!;
  junctions.set(key,{...node,count:1,continuation:common});
  const trialContext={...context,junctions};
  const copy=new Map(roads.map(r=>[r,{...r,medianLaneProfile:r.medianLaneProfile?{...r.medianLaneProfile,halfWidths:[...r.medianLaneProfile.halfWidths],requiredLaneCounts:[...r.medianLaneProfile.requiredLaneCounts],laneCounts:[...r.medianLaneProfile.laneCounts],laneIntervals:r.medianLaneProfile.laneIntervals.map(s=>s.map(([a,b])=>[a,b] as Span))}:undefined}]));
  const changed=new Map<ResolvedRoadCorridor,Set<number>>();let valid=true;
  for(const e of row){
   const r=copy.get(e.r)!,h=r.medianLaneProfile!.halfWidths,old=createRoadBoundaryPlan(e.r,context.junctions,context.landings);
   const neighbor=e.end?e.i-1:1;
   // A full two-lane span needs both end sections, not merely a wider seam.
   // Do not change another shared or protected endpoint to obtain it.
   if(h[neighbor]<target-EPS){if(!safeStation(e.r,neighbor,context,new Map())||context.junctions.get(e.r.pts[neighbor].key)?.continuation){valid=false;break;}h[neighbor]=target;}
   h[e.i]=target;
   const plan=createRoadBoundaryPlan(r,junctions,context.landings),affected=new Set<number>();
   for(let i=0;i<spanCount(r);i++){
    const x=old.span(i),y=plan.span(i);if(!x||!y)continue;
    if(x.quad.some((p,j)=>Math.hypot(p.x-y.quad[j].x,p.z-y.quad[j].z)>EPS)){
     affected.add(i);
     const width=(s:number)=>plan.sections[s].halfW??r.halfW;
     if(!safeSegment(r,i,trialContext)||r.segInRoundaboutZone[i]||Math.abs(width(i)-width(i+1))>.25*y.len+EPS||spanWidth(r,plan,i)<target*2-EPS||physical(y.quad)||triangles(y.quad).some((t,j)=>Math.abs(area(t))<EPS||area(t)*area(triangles(x.quad)[j])<=0)){valid=false;break;}
    }
   }
   if(!valid)break;changed.set(r,affected);
  }
  if(!valid)continue;
  const trial=[...copy.values()],entries:Entry[]=[];
  for(const r of trial){const plan=createRoadBoundaryPlan(r,junctions,context.landings);for(let i=0;i<spanCount(r);i++){const q=plan.span(i)?.quad;if(q)entries.push({r,i,q,changed:changed.get(r)?.has(i)??false,...bounds(q)});}}
  const index=new FiniteBoundsIndex(entries);let work=0;
  for(const e of entries)if(e.changed){const near=index.query(e);work+=near.length;if(work>MAX_WORK||near.some(o=>o!==e&&quadsOverlap(e.q,o.q))){valid=false;break;}}
  if(!valid)continue;
  const cells=rebuild(trial,trialContext);
  // Preserve the same minimum physical median reserve as the widening pass.
  if(cells.some(c=>actualPair(c)&&c.edges.some(e=>changed.get(e.r)?.has(e.segment))&&Math.min(c.high0-c.low0,c.high1-c.low1)<MIN_MEDIAN_M-EPS))continue;
  const next=certifyMedianLanes(trial,cells,trialContext,blocked),byKey=new Map(next.map(d=>[keyOf(d),d]));
  if(prior.some(d=>byKey.get(keyOf(d))?.requiredLanes!==d.requiredLanes||d.certifiedLanes===d.requiredLanes&&byKey.get(keyOf(d))?.certifiedLanes!==d.certifiedLanes))continue;
  if(row.some(e=>byKey.get(`${e.r.road.id}:${e.segment}`)?.certifiedLanes!==2)||[...changed].some(([r,spans])=>[...spans].some(i=>byKey.get(`${r.road.id}:${i}`)?.certifiedLanes!==2)))continue;
  // Commit only the checked seam and profiles. The caller re-derives all
  // production side claims and certificates from the accepted geometry.
  node.count=1;node.continuation=common;
  for(const [original,r] of copy)if(r.medianLaneProfile)original.medianLaneProfile=r.medianLaneProfile;
  prior=next;accepted=true;
 }
 return accepted;
}

/** Fractions of the actual canonical cross-section for all N-1 separators. */
export function medianLaneSeparatorFractions(count:number):number[]{
 if(!Number.isSafeInteger(count)||count<1||count>16)throw RangeError('Invalid median lane count');
 return Array.from({length:count-1},(_,i)=>(i+1)/count);
}
