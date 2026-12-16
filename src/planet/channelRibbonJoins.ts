/**
 * R247 admits same-way river joins under the existing width, stage, folding and endpoint guards. See r247-surface-precision-audit.md.
 * src/planet/channelRibbonJoins.ts — shared water and bed sections at open bends.
 * L3 shared by chunkChannelGeometry.ts, channelBankSections.ts and canalMaskSections.ts. Reads chunkCorridorTypes.ts
 * and ../constants.ts. planChannelRibbonJoins returns optional endpoint offsets
 * in local east/south metres and curvature-adjusted Y. No IO, hydrology edits,
 * wall or railing relocation, cap inference, terrain edits or source mutation.
 * Exact WGS84 same-way vertices only. Ambiguous or folding bends remain separate.
 * Deterministic per resident set. R233 consumers use shared section identity. See r233-audit.md. R231 implemented, provisional. CHANGELOG.md,
 * r231-audit.md and tests/channel-ribbon-joins.ts document acceptance limits.
 */
import type {ResolvedWaterwaySegment as Segment} from './chunkCorridorTypes.ts';
import {WGS84_MEAN_RADIUS} from '../constants.ts';

type Section={x:number;z:number;y:number};
type Plan={start?:Section;end?:Section};
type Incident={segment:Segment;end:boolean};

export function planChannelRibbonJoins(segments:readonly Segment[]):Map<Segment,Plan>{
 const vertices=new Map<string,Incident[]>(),plans=new Map<Segment,Plan>();
 // Index actual endpoint identities rather than joining nearest neighbours.
 for(const segment of segments){
  // Same-way rivers also need one shared wet edge, including natural inland bends.
  if(segment.drainCover)continue;
  for(const end of [false,true]){
   const p=end?segment.b:segment.a;
   const key=JSON.stringify([segment.waterwayId,p.lat,p.lon]);
   const list=vertices.get(key)??[];
   list.push({segment,end});
   vertices.set(key,list);
  }
 }
 for(const pair of vertices.values()){
  // No arbitrary routing through branches, reversed records or disconnected parts.
  if(pair.length!==2||pair[0].end===pair[1].end)continue;
  const a=pair[0].end?pair[0].segment:pair[1].segment;
  const b=pair[0].end?pair[1].segment:pair[0].segment;
  if(a===b||a.kind!==b.kind||a.halfW!==b.halfW||a.b.e!==b.a.e||a.b.s!==b.a.s)continue;
  const dot=a.nx*b.nx+a.nz*b.nz;
  // Intersect parallel-offset bank lines only where neither end can
  // consume half the next segment. Two neighbouring miters must not fold.
  if(dot<0)continue;
  const scale=a.halfW/(1+dot);
  const x=(a.nx+b.nx)*scale,z=(a.nz+b.nz)*scale;
  if(Math.abs(x*a.ux+z*a.uz)>=.49*Math.min(a.len,b.len))continue;
  const from=a.inlandRiver?.endAsl??a.waterY+a.curveDrop;
  const to=b.inlandRiver?.startAsl??b.waterY+b.curveDrop;
  // Preserve separate source stages at real discontinuities. Reproject the
  // common datum once at the vertex instead of using two segment midpoints.
  if(Math.abs(from-to)>1e-6)continue;
  const y=from-(a.b.e*a.b.e+a.b.s*a.b.s)/(2*WGS84_MEAN_RADIUS);
  if(![x,y,z].every(Number.isFinite))throw RangeError('Invalid water join '+a.waterwayId);
  const section={x,z,y};
  plans.set(a,{...plans.get(a),end:section});
  plans.set(b,{...plans.get(b),start:section});
 }
 return plans;
}

/** Shared visible water section, including the actual joined endpoint datum.
 * Consumers must not reconstruct a different boundary or arbitrary bank height. */
export function channelRibbonSection(s:Segment,plan:Plan|undefined,end:boolean):Section{
 const joined=end?plan?.end:plan?.start;
 return joined??{x:s.nx*s.halfW,z:s.nz*s.halfW,y:(end?s.inlandRiver?.endWaterY:s.inlandRiver?.startWaterY)??s.waterY};
}
