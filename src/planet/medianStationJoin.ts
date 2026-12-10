/**
 * File: src/planet/medianStationJoin.ts — common finite corridor cross-sections.
 * Purpose: reconcile median spans whose source station is identical but whose
 * independently inferred strip centers differ at a change in width or direction.
 * Layer L3 pure geometry; no source mutation, ownership mutation, IO or mesh.
 * Depends on chunkCorridorTypes.ts and ribbonBoundaryJoin.ts (types).
 * Consumers: chunkCorridorTypes.ts (station contract), medianEndCaps.ts.
 * Public MedianStation, medianStationKey, planMedianStationJoin; east/up/south
 * v0.1.89 optional verified opponent continuation from medianWayContinuation.ts;
 * otherwise exact prior ID contract retained. v0.1.95 verified directed
 * owner continuation permits different owner station indices at one node.
 * metres, dimensionless owner vertex index + normalized segment fraction.
 * Contract: same owner/opponent, source station and lateral side; intersect
 * both finite strips' lateral half-planes on a common section. Reject absent,
 * ambiguous, nonoverlapping, grade-separated or inverted joins. No gap filling
 * across clipped spans, no survey or exact polygon union. Deterministic.
 * v0.1.68 medianTaperProfile.ts supplies actual endpoint widths rather than bounds.
 * Tests tests/median-station-continuity.ts, narrow-median-taper.ts; world-reconstruction.md,
 * core-dependencies.md; CHANGELOG v0.1.63-alpha. Candidate.
 */
import {medianOwnerStationKey} from './medianWayContinuation.ts';
import {medianWidthAt} from './medianTaperProfile.ts';
import type {MedianStripSpec} from './chunkCorridorTypes.ts';
import type {RibbonBoundaryJoin} from './ribbonBoundaryJoin.ts';

export type MedianStation={opponentId:string;station:number;e:number;s:number;side:-1|1;nx:number;nz:number};

/** Identity comes from the original resolved carriageway, not inferred median
 * center coordinates. Quantization removes only arithmetic roundoff in t. */
export function medianStationKey(m:MedianStripSpec,p:MedianStation):string{
  return JSON.stringify([m.roadId,m.roadName,p.opponentId,p.side,Math.round(p.station*1e9)]);
}

/** Intersect the two conservative lateral width envelopes at one shared
 * owner station. The shared section is not an extrapolated bridge over a gap. */
export function planMedianStationJoin(a:MedianStripSpec,b:MedianStripSpec,verifiedOpponentContinuation=false,verifiedOwnerContinuation=false):RibbonBoundaryJoin|null{
  const p=a.endStation,q=b.startStation;
  if(!p||!q)return null;
  // The caller may authorize an ID change only after checking the actual
  // road continuation node; the owner station and side still must match.
  if(verifiedOwnerContinuation){
    // Authorization is supplied only by the directed source-node verifier;
    // retain the independent geometric and physical-side checks below.
    if(a.roadId===b.roadId||a.roadName!==b.roadName||p.side!==q.side||!verifiedOpponentContinuation)return null;
  }else if(verifiedOpponentContinuation?medianOwnerStationKey(a,p)!==medianOwnerStationKey(b,q):medianStationKey(a,p)!==medianStationKey(b,q))return null;
  if(Math.hypot(p.e-q.e,p.s-q.s)>.00001||Math.abs(a.yEnd-b.yStart)>.002||
     Math.abs(a.aslEnd-b.aslStart)>.002)return null;
  // Use the owner's segment normals rather than the offset centers;
  // the latter are precisely what disagree when the inferred gap widens.
  if(p.nx*q.nx+p.nz*q.nz<Math.cos(Math.PI/4))return null;
  const dx=p.nx+q.nx,dz=p.nz+q.nz,n=Math.hypot(dx,dz);
  if(n<1e-8)return null;
  const nx=dx/n,nz=dz/n;
  const interval=(m:MedianStripSpec,st:MedianStation,x:number,z:number,t:number)=>{
    const scale=nx*st.nx+nz*st.nz;
    const center=(x-p.e)*st.nx+(z-p.s)*st.nz;
    const half=medianWidthAt(m,t)/2;
    return [(center-half)/scale,(center+half)/scale] as const;
  };
  const ia=interval(a,p,a.bx,a.bz,1),ib=interval(b,q,b.ax,b.az,0);
  const lo=Math.max(ia[0],ib[0]),hi=Math.min(ia[1],ib[1]);
  if(!Number.isFinite(lo)||!Number.isFinite(hi)||hi-lo<.25)return null;
  // Keep the old conservative width budget; never enlarge a strip at its join.
  const widthM=Math.min(hi-lo,medianWidthAt(a,1),medianWidthAt(b,0)),mid=(lo+hi)/2;
  const x=p.e+nx*mid,z=p.s+nz*mid;
  // Do not create a cross-section that folds through either short strip.
  // Both new vertices must remain on the endpoint side of its midpoint.
  for(const [m,end] of [[a,true],[b,false]] as const){
    const ux=m.bx-m.ax,uz=m.bz-m.az,len=Math.hypot(ux,uz);
    if(len<.05)return null;
    const cx=(m.ax+m.bx)/2,cz=(m.az+m.bz)/2;
    for(const side of [-1,1] as const){
      const along=((x+side*nx*widthM/2-cx)*ux+(z+side*nz*widthM/2-cz)*uz)/len;
      if(end?along<=.001:along>=-.001)return null;
    }
  }
  return {x,y:(a.yEnd+b.yStart)/2,z,nx,nz,widthM};
}
