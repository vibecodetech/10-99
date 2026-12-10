/**
 * File: src/planet/medianWideningPolicy.ts — bounded widening divider profiles.
 * L3 pure local topology; owns temporary candidate graph, no mesh, IO, source
 * edits or survey. Depends on medianPairPolicy.ts and medianTaperProfile.ts
 * (type contract). Consumer chunkCorridorTypes.ts; tests/widening-dividers.ts.
 * Public planWideningSpan, selectWideningSpans, WIDENING_GAP_LIMIT_M.
 * Units local metres, dimensionless station fraction. Deterministic.
 * Preserve legacy candidates; extend an opposing same-road pair only where
 * its finite profiles touch an established narrow gap (or legacy candidate).
 * Shared owner station and adjacent opponent segment required; no gap bridges.
 * 18m maximum clear width and 0.75 alignment are provisional inference bounds.
 * Existing grade, vehicle, water and roundabout checks still apply downstream.
 * v0.1.100 retain the positive-width part of an anchored taper when a
 * defining road converges at one end; never extrapolate into a closed gap.
 * No general polygon union, surveyed flare boundaries or unrestricted filling.
 * Knowledge core-dependencies.md/recording-audit-register.md; v0.1.87 candidate.
 */
import {finiteMedianSpan} from './medianPairPolicy.ts';
type P={e:number;s:number};
type Span=NonNullable<ReturnType<typeof finiteMedianSpan>>;
export const WIDENING_GAP_LIMIT_M=18;
export type WideningCandidate={i:number;j:number;span:Span;seed:boolean;expanded:boolean};

/** Use actual projected opposing half-width, not the narrowest gap along
 * a widening section. Keep a 6cm reserve on each road-facing side. */
export function planWideningSpan(a:P,b:P,c:P,d:P,ha:number,hb:number,reverseA=false,reverseB=false,minOverlapM=.25):{span:Span;seed:boolean;expanded:boolean}|null{
 const legacy=finiteMedianSpan(a,b,c,d,ha,hb,reverseA,reverseB,minOverlapM);
 // Exact admitted legacy variable profiles and constant widths are retained.
 if(legacy?.taper)return {span:legacy,seed:true,expanded:false};
 const len=Math.hypot(b.e-a.e,b.s-a.s),bl=Math.hypot(d.e-c.e,d.s-c.s);
 const fallback=legacy?{span:legacy,seed:legacy.width>=.45,expanded:false}:null;
 if(len<.05||bl<.05||ha<=0||hb<=0)return fallback;
 const ux=(b.e-a.e)/len,uz=(b.s-a.s)/len,nx=-uz,nz=ux;
 const vx=(d.e-c.e)/bl,vz=(d.s-c.s)/bl,dot=ux*vx+uz*vz;
 if((reverseA===reverseB?1:-1)*dot>-.75)return fallback;
 const alignment=Math.abs(dot),project=(p:P)=>(p.e-a.e)*ux+(p.s-a.s)*uz;
 const lateral=(p:P)=>(p.e-a.e)*nx+(p.s-a.s)*nz;
 const ca=project(c),da=project(d);
 let lo=Math.max(0,Math.min(ca,da)),hi=Math.min(len,Math.max(ca,da));
 if(hi-lo<minOverlapM||Math.abs(da-ca)<.05)return fallback;
 const at=(t:number)=>lateral(c)+(lateral(d)-lateral(c))*(t-ca)/(da-ca);
 const v0=at(lo),v1=at(hi),side=Math.sign(v0) as -1|0|1;
 if(!side||side!==Math.sign(v1))return fallback;
 const widthAt=(t:number)=>side*at(t)-ha-hb/alignment-.12;
 let w0=widthAt(lo),w1=widthAt(hi);
 if(![w0,w1].every(Number.isFinite)||Math.max(w0,w1)<.45||Math.max(w0,w1)>WIDENING_GAP_LIMIT_M)return fallback;
 // A converging source chord can contain both a closed tip and a valid
 // widening island. Clip to the exact minimum admissible section rather
 // than discarding the entire finite chord or enlarging its footprint.
 if(Math.min(w0,w1)<.45){
  const atMin=lo+(hi-lo)*(.45-w0)/(w1-w0);
  if(w0<.45){lo=atMin;w0=.45;}else{hi=atMin;w1=.45;}
  if(hi-lo<minOverlapM)return fallback;
 }
 const g0=w0+.12,g1=w1+.12;
 // Don't disturb existing constant/narrow fixtures. A broad constant
 // section can still continue an adjoining widening chain.
 if(legacy&&Math.max(w0,w1)<=legacy.width+.25)return fallback;
 const span:Span={lo:lo/len,hi:hi/len,side,width:Math.min(w0,w1),offset:side*(ha+Math.min(g0,g1)/2),nx,nz,
  taper:{startOffset:side*(ha+g0/2),endOffset:side*(ha+g1/2),profile:{startWidthM:w0,endWidthM:w1,nx,nz}}};
 // A finite span with a narrow end has direct local corroboration. A wide
 // section with neither narrow end is admitted only through a connected seed.
 return {span,seed:Boolean(legacy&&legacy.width>=.45)||Math.min(w0,w1)<=6.2,expanded:true};
}

/** Traverse only exact consecutive station boundaries of this same pair.
 * Unanchored wide parallel streets do not become landscaped medians. */
export function selectWideningSpans(candidates:readonly WideningCandidate[]):WideningCandidate[]{
 const stations=new Map<string,number[]>(),accepted=new Set<number>(),queue:number[]=[];
 const key=(q:WideningCandidate,end:boolean)=>q.span.side+':'+Math.round((q.i+(end?q.span.hi:q.span.lo))*1e9);
 candidates.forEach((q,i)=>{
  for(const end of [false,true]){
   const k=key(q,end),v=stations.get(k)??[];v.push(i);stations.set(k,v);
  }
  if(q.seed){accepted.add(i);queue.push(i);}
 });
 for(let pos=0;pos<queue.length;pos++){
  const i=queue[pos],q=candidates[i];
  for(const end of [false,true])for(const j of stations.get(key(q,end))??[]){
   if(accepted.has(j))continue;
   const next=candidates[j];
   // Opposite endpoint, not an overlapping duplicate or distant chord.
   if(key(next,!end)!==key(q,end)||Math.abs(next.j-q.j)>1)continue;
   accepted.add(j);queue.push(j);
  }
 }
 return candidates.filter((q,i)=>!q.expanded||accepted.has(i));
}
