/**
 * File: src/planet/dividerSideOwnership.ts — central reservation semantics.
 * L3 finite source-interval ownership. Owns transient side claims; applies
 * only caller-owned resolved road modes and cuts, never source or mesh.
 * Depends on dividerRoadEdges.ts (including shared mutual peer predicate),
 * dividerCellContinuity.ts (type),
 * chunkCorridorTypes.ts, roadCrossingIntervals.ts, roadSidewalkPolicy.ts.
 * Consumers dividerEdgeCells.ts, chunkCorridorTopology.ts.
 * Public DividerSideClaim, recordCorroboratedSideClaims, applyDividerEdgeOwnership.
 * East/south/up metres, normalized source intervals. Deterministic, no IO.
 * Pairing is not a pedestrian sidewalk. Union all finite claims per side
 * before deciding full ownership, including independently subdivided ways.
 * For corroborated narrow passages or mutually witnessed broad legacy peers,
 * zero/negative pavement gap does not create an inferred sidewalk. Require
 * finite opposing ordered centerline evidence and compatible grade. Explicit
 * positive sidewalk evidence survives inferred side claims; other physical
 * conflict checks still apply. Broad peers do not infer lane count.
 * This semantic evidence cannot itself emit a median or invent a crossing.
 * Grade/separation are clipped within finite piecewise-affine station spans;
 * incompatible tails remain unclaimed. Thresholds provisional; no survey claim.
 * Tests paired-carriageway-paint.ts, divider-road-edge-reconstruction.ts,
 * divider-local-grade-claims.ts, broad-divider-side-ownership.ts.
 * Knowledge core-dependencies.md/recording-audit-register.md and
 * world-reconstruction.md; uncommitted Milestone 1 candidate.
 */
import {station,lateral,sampleDividerEdge,mutualLegacyWidthPeers,type DividerEdge,type DividerAxis} from './dividerRoadEdges.ts';
import type {DividerEdgeCell} from './dividerCellContinuity.ts';
import type {ResolvedRoadCorridor} from './chunkCorridorTypes.ts';
import {pedestrianOpenSpans} from './roadCrossingIntervals.ts';
import {roadSidewalkSides} from './roadSidewalkPolicy.ts';
const EPS=1e-6;
export type DividerSideClaim={edge:DividerEdge;lo:number;hi:number};
const sourceLo=(e:DividerEdge)=>Math.min(e.sourceS0,e.sourceS1);
const sourceHi=(e:DividerEdge)=>Math.max(e.sourceS0,e.sourceS1);
/** Sample the actual finite source centerline, not a displaced road edge. */
function centerAt(e:DividerEdge,s:number,axis:DividerAxis):number{
 const p=e.r.pts[e.segment],q=e.r.pts[e.segment+1];
 const a={x:p.e,z:p.s,y:p.y},b={x:q.e,z:q.s,y:q.y};
 const u=station(a,axis),v=station(b,axis);
 const t=Math.abs(v-u)<EPS?.5:Math.max(0,Math.min(1,(s-u)/(v-u)));
 return lateral(a,axis)+(lateral(b,axis)-lateral(a,axis))*t;
}
/** Preserve central reservation side ownership even if malformed pavement
 * temporarily consumes the physical gap. Never label outer edges as inner. */
export function recordCorroboratedSideClaims(a:DividerEdge,b:DividerEdge,axis:DividerAxis,out:DividerSideClaim[]):void{
 // Broad width admission is independent of single-passage semantics. Only
 // the actual mutual peer relationship can authorize extra finite claims.
 const broad=mutualLegacyWidthPeers(a.r,b.r);
 if(!a.r.pairedSinglePassage&&!b.r.pairedSinglePassage&&!broad)return;
 if(![a.tx,a.tz,b.tx,b.tz].every(Number.isFinite))throw Error('Invalid divider side evidence direction');
 if(a.tx*b.tx+a.tz*b.tz>-.94)return;
 const lo=Math.max(sourceLo(a),sourceLo(b)),hi=Math.min(sourceHi(a),sourceHi(b));
 if(![lo,hi].every(Number.isFinite))throw Error('Invalid divider side evidence station');
 if(hi-lo<.05)return;
 // Centerline and edge samplers clamp outside their own station domains.
 // Partition at every such breakpoint before treating grade/separation as
 // affine. This keeps the actual miter and endpoint geometry unchanged.
 const stations=[lo,hi];
 for(const e of [a,b]){
  if(e.s0===e.s1)throw Error('Invalid divider side evidence chord');
  const p=e.r.pts[e.segment],q=e.r.pts[e.segment+1];
  for(const s of [e.s0,e.s1,station({x:p.e,z:p.s,y:p.y},axis),station({x:q.e,z:q.s,y:q.y},axis)]){
   if(!Number.isFinite(s))throw Error('Invalid divider side evidence station');
   if(s>lo&&s<hi)stations.push(s);
  }
 }
 const ordered=[...new Set(stations)].sort((x,y)=>x-y),valid:[number,number][]=[];
 for(let i=1;i<ordered.length;i++){
  const start=ordered[i-1],end=ordered[i];
  // Intersect both constraints in the same normalized local station chart.
  // Opposite out-of-band endpoints may enclose a valid interior span.
  const separation=(s:number)=>centerAt(b,s,axis)-centerAt(a,s,axis);
  const grade=(s:number)=>sampleDividerEdge(a,s).y-sampleDividerEdge(b,s).y;
  let u=0,v=1;
  for(const [x,y,min,max] of [[separation(start),separation(end),3,18],[grade(start),grade(end),-.35,.35]]){
   if(![x,y].every(Number.isFinite))throw Error('Invalid divider side evidence');
   const d=y-x;
   if(d===0){if(x<min||x>max){u=1;v=0;}continue;}
   const t0=(min-x)/d,t1=(max-x)/d;
   u=Math.max(u,Math.min(t0,t1));v=Math.min(v,Math.max(t0,t1));
  }
  if(v<=u)continue;
  const first=u===0?start:start+(end-start)*u,last=v===1?end:start+(end-start)*v;
  // Merge only touching admissible pieces, never bridge an incompatible gap.
  const prior=valid.at(-1);
  if(prior&&first<=prior[1])prior[1]=Math.max(prior[1],last);
  else valid.push([first,last]);
 }
 // Retain the existing minimum finite claim length after merging adjacent
 // compatible pieces. Both roads receive the identical physical stations.
 for(const [lo,hi] of valid)if(hi-lo>=.05)out.push({edge:a,lo,hi},{edge:b,lo,hi});
}
/** Intersect both original source intervals before emitting semantic claims.
 * The physical 12cm endpoint extension is not mapped pedestrian evidence. */
function cellClaims(c:DividerEdgeCell):DividerSideClaim[]{
 const lo=Math.max(c.lo,...c.edges.map(sourceLo)),hi=Math.min(c.hi,...c.edges.map(sourceHi));
 return hi-lo>EPS?c.edges.map(edge=>({edge,lo,hi})):[];
}
export function applyDividerEdgeOwnership(roads:readonly ResolvedRoadCorridor[],cells:readonly DividerEdgeCell[],extra:readonly DividerSideClaim[]=[]):void{
 const byRoad=new Map<ResolvedRoadCorridor,{left:[number,number][][];right:[number,number][][]}>();
 for(const r of roads){
  if(r.isFootway||r.road.bridge||r.roundabout)continue;
  const spans=()=>Array.from({length:r.pts.length-1},():[number,number][]=>[]);
  r.pairedCarriagewayIntervals=spans();
  byRoad.set(r,{left:spans(),right:spans()});
 }
 for(const {edge:e,lo,hi} of [...cells.flatMap(cellClaims),...extra]){
  const target=byRoad.get(e.r);if(!target)continue;
  const fraction=(s:number)=>Math.max(0,Math.min(1,(s-e.sourceS0)/(e.sourceS1-e.sourceS0)));
  const x=fraction(lo),y=fraction(hi),a=Math.min(x,y),b=Math.max(x,y);
  if(b-a<=EPS)continue;
  e.r.pairedCarriagewayIntervals![e.segment].push([a,b]);
  (e.side<0?target.left:target.right)[e.segment].push([a,b]);
 }
 for(const [r,claims] of byRoad)for(const side of ['left','right'] as const){
  // Explicit positive pedestrian evidence is not overwritten by inferred
  // reservation semantics. Keep the paint intervals recorded above, and
  // let the actual sidewalk/vehicle/physical exclusions resolve conflicts.
  if(roadSidewalkSides(r.road,false)[side])continue;
  const mode=side==='left'?r.leftEdgeMode:r.rightEdgeMode,breaks=side==='left'?r.leftSidewalkBreaks:r.rightSidewalkBreaks;
  for(const [i,spans] of claims[side].entries()){
   if(!spans.length)continue;
   // Check the union, not an individual source chord. A differently
   // subdivided opposing way must not leave artificial pedestrian pieces.
   if(!pedestrianOpenSpans(spans).some(([a,b])=>b-a>EPS))mode[i]='median';
   else breaks[i].push(...spans);
  }
 }
}
