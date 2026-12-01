/**
 * File: src/planet/medianCandidatePartition.ts — finite owner-station partition.
 * L3 pure median topology; owns copied candidate profiles, no source, mesh, IO
 * or persistence. Depends on medianWideningPolicy.ts (type). Consumer
 * chunkCorridorTypes.ts resolveDualCarriagewayMedians. Public partitionMedianCandidates.
 * Units owner segment fraction, local metres. Deterministic, stable input order.
 * Only two consecutive opposing chords on the same owner segment and side
 * may partition an actual overlap, with no third competing candidate.
 * Each trimmed taper samples its own original width and offset. No expansion,
 * no bridging gaps, no change to unrelated/nonadjacent or nested candidates.
 * Tests median-station-partition.ts; knowledge core-dependencies.md,
 * recording-audit-register.md; CHANGELOG v0.1.100-alpha. Candidate.
 */
import type {WideningCandidate} from './medianWideningPolicy.ts';
type Span=WideningCandidate['span'];
const EPS=1e-9;
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;

/** Slice an already admitted finite profile, preserving exact source coordinates. */
function slice(s:Span,lo:number,hi:number):Span{
 if(lo<s.lo-EPS||hi>s.hi+EPS||hi-lo<=EPS)throw RangeError('Invalid median station partition');
 if(!s.taper)return {...s,lo,hi};
 const a=(lo-s.lo)/(s.hi-s.lo),b=(hi-s.lo)/(s.hi-s.lo);
 const p=s.taper.profile,startWidthM=mix(p.startWidthM,p.endWidthM,a),endWidthM=mix(p.startWidthM,p.endWidthM,b);
 return {...s,lo,hi,width:Math.min(startWidthM,endWidthM),taper:{
  startOffset:mix(s.taper.startOffset,s.taper.endOffset,a),endOffset:mix(s.taper.startOffset,s.taper.endOffset,b),
  profile:{...p,startWidthM,endWidthM}}};
}
/** Two adjacent opposing chords can project overlapping station intervals
 * around a bend. Assign their shared region one internal seam, not two
 * independent round caps. Ambiguous overlaps retain conservative old behavior. */
export function partitionMedianCandidates(input:readonly WideningCandidate[]):WideningCandidate[]{
 const out=input.map(c=>({...c})),groups=new Map<string,number[]>();
 for(const [i,c] of out.entries()){
  const k=c.i+':'+c.span.side,list=groups.get(k)??[];
  list.push(i);groups.set(k,list);
 }
 for(const ids of groups.values()){
  ids.sort((a,b)=>out[a].span.lo-out[b].span.lo||out[a].span.hi-out[b].span.hi||out[a].j-out[b].j);
  for(let k=1;k<ids.length;k++){
   const a=out[ids[k-1]],b=out[ids[k]],p=a.span,q=b.span;
   // Preserve genuinely disjoint or nested intervals; only reciprocal,
   // nonnested overlaps of consecutive source chords admit a seam.
   if(Math.abs(a.j-b.j)!==1||p.lo>=q.lo-EPS||p.hi>=q.hi-EPS||p.hi<=q.lo+EPS)continue;
   if(ids.some(i=>i!==ids[k-1]&&i!==ids[k]&&out[i].span.lo<p.hi-EPS&&out[i].span.hi>q.lo+EPS))continue;
   const seam=(p.hi+q.lo)/2;
   a.span=slice(p,p.lo,seam);b.span=slice(q,seam,q.hi);
  }
 }
 return out;
}
