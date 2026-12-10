/**
 * File: src/planet/medianPolygonFallback.ts — conservative bounded fallback.
 * L3 pure geometry; depends on corridor types, medianTaperProfile.ts,
 * roadCrossingIntervals.ts. Consumer chunkMedianGeometry.ts, tests
 * complex-divider-polygons.ts. Public conservativeMedianPolygonSpans.
 * Local metres / WGS84 / ASL, deterministic, no mutation or IO.
 * Project every actual exclusion onto the finite owner chart; remove the
 * complete affected cross-section. Never extend into a road or core.
 * Clear joins: a fallback may lack material at a previously shared seam.
 * Can sacrifice otherwise usable median area; not a visual acceptance path.
 * Knowledge recording-audit-register.md; CHANGELOG v0.1.92 candidate.
 */
import type {MedianStripSpec} from './chunkCorridorTypes.ts';
import {sliceMedianTaper} from './medianTaperProfile.ts';
import {pedestrianOpenSpans} from './roadCrossingIntervals.ts';
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
/** Safe finite legacy spans when bounded polygon work cannot complete. */
export function conservativeMedianPolygonSpans(m:MedianStripSpec):MedianStripSpec[]{
 const dx=m.bx-m.ax,dz=m.bz-m.az,len=Math.hypot(dx,dz);
 if(len<.05)return [];
 const nx=m.taper?.nx??-dz/len,nz=m.taper?.nz??dx/len,det=dx*nz-dz*nx;
 if(Math.abs(det)<1e-8)return [];
 const cuts:[number,number][]=[];
 for(const clip of m.polygonClips??[]){
  if(!clip.length)continue;
  let lo=Infinity,hi=-Infinity;
  for(const p of clip){const t=((p.x-m.ax)*nz-(p.z-m.az)*nx)/det;lo=Math.min(lo,t);hi=Math.max(hi,t);}
  const pad=.002/Math.abs(det);cuts.push([lo-pad,hi+pad]);
 }
 return pedestrianOpenSpans(cuts).filter(([a,b])=>(b-a)*len>=1).map(([a,b])=>({
  ...m,...sliceMedianTaper(m,a,b),polygonClips:undefined,startJoin:undefined,endJoin:undefined,startStation:undefined,endStation:undefined,roundStart:true,roundEnd:true,
  ax:mix(m.ax,m.bx,a),az:mix(m.az,m.bz,a),bx:mix(m.ax,m.bx,b),bz:mix(m.az,m.bz,b),
  lat1:mix(m.lat1,m.lat2,a),lon1:mix(m.lon1,m.lon2,a),lat2:mix(m.lat1,m.lat2,b),lon2:mix(m.lon1,m.lon2,b),
  yStart:mix(m.yStart,m.yEnd,a),yEnd:mix(m.yStart,m.yEnd,b),aslStart:mix(m.aslStart,m.aslEnd,a),aslEnd:mix(m.aslStart,m.aslEnd,b)
 }));
}
