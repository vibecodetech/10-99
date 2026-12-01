/**
 * File: src/planet/dividerSideOwnership.ts — central reservation semantics.
 * L3 finite source-interval ownership. Owns transient side claims; applies
 * only caller-owned resolved road modes and cuts, never source or mesh.
 * Depends on dividerRoadEdges.ts, dividerCellContinuity.ts (type),
 * chunkCorridorTypes.ts and roadCrossingIntervals.ts.
 * Consumers dividerEdgeCells.ts, chunkCorridorTopology.ts.
 * Public DividerSideClaim, recordCorroboratedSideClaims, applyDividerEdgeOwnership.
 * East/south/up metres, normalized source intervals. Deterministic, no IO.
 * Pairing is not a pedestrian sidewalk. Union all finite claims per side
 * before deciding full ownership, including independently subdivided ways.
 * For corroborated narrow passages, zero/negative pavement gap does not
 * create a sidewalk: require finite opposing ordered centerline evidence.
 * This semantic evidence cannot itself emit a median or invent a crossing.
 * Grade/separation thresholds provisional; no survey/traffic-rule claim.
 * Tests paired-carriageway-paint.ts, divider-road-edge-reconstruction.ts.
 * Knowledge core-dependencies.md/recording-audit-register.md; v0.1.112 candidate.
 */
import {station,lateral,sampleDividerEdge,type DividerEdge,type DividerAxis} from './dividerRoadEdges.ts';
import type {DividerEdgeCell} from './dividerCellContinuity.ts';
import type {ResolvedRoadCorridor} from './chunkCorridorTypes.ts';
import {pedestrianOpenSpans} from './roadCrossingIntervals.ts';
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
 if(!a.r.pairedSinglePassage&&!b.r.pairedSinglePassage)return;
 if(a.tx*b.tx+a.tz*b.tz>-.94)return;
 const lo=Math.max(sourceLo(a),sourceLo(b)),hi=Math.min(sourceHi(a),sourceHi(b));
 if(hi-lo<.05)return;
 for(const s of [lo,hi]){
  const separation=centerAt(b,s,axis)-centerAt(a,s,axis);
  if(separation<3||separation>18||Math.abs(sampleDividerEdge(a,s).y-sampleDividerEdge(b,s).y)>.35)return;
 }
 out.push({edge:a,lo,hi},{edge:b,lo,hi});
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
