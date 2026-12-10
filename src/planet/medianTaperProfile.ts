/**
 * File: src/planet/medianTaperProfile.ts — finite narrow and landscaped-island width profiles.
 * L3 pure geometry policy; no mesh, state, IO or source mutation.
 * Depends on chunkCorridorTypes.ts (type only); consumers medianPairPolicy.ts,
 * chunkCorridorTypes.ts, medianStationJoin.ts, medianEndCaps.ts,
 * medianVehicleOpenings.ts, measuredCorridorPavements.ts.
 * Metres, local east/south unit normals, normalized station fraction.
 * Contract: for near-parallel finite straight carriageway chords only, retain
 * 0.06m lateral reserve on each road-facing side; account for the projection
 * of opposing road half-width onto the owner normal. Both widths >=0.45m
 * and <1.65m for narrow profiles; v0.1.82 also admits profiles with both
 * widths >=1.65m and <=6.2m. v0.1.83 mixed threshold concrete profiles
 * retain finite width; turf is independently clipped to its wide interval.
 * widthM is the maximum profile width for conservative downstream bounds.
 * Interpolate endpoint widths on a cut; never extrapolate or bridge openings.
 * No measured curb survey, mitered road polygon union or general taper closure.
 * Tests tests/narrow-median-taper.ts; knowledge world-reconstruction.md,
 * core-dependencies.md; CHANGELOG v0.1.73. Candidate.
 * Shallow width changes >=1mm retain the finite taper; sub-mm noise stays rectangular.
 * v0.1.99 retain reciprocal turf seam eligibility only at unchanged endpoints.
 */
import type {MedianStripSpec} from './chunkCorridorTypes.ts';
export type MedianTaper={startWidthM:number;endWidthM:number;nx:number;nz:number};
type TaperPlan={startOffset:number;endOffset:number;profile:MedianTaper};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
/** Compute the two finite lateral clearances in the owner's station frame. */
export function planNarrowMedianTaper(v0:number,v1:number,ha:number,hb:number,alignment:number,side:-1|1,nx:number,nz:number):TaperPlan|undefined{
 if(![v0,v1,ha,hb,alignment,nx,nz].every(Number.isFinite)||ha<=0||hb<=0||alignment<.99||alignment>1+1e-8)return;
 // Opposing normal width is projected onto the owner station, not simply
 // subtracted as if both centerlines were exactly parallel.
 const gap=(v:number)=>Math.abs(v)-ha-hb/alignment;
 const a=gap(v0),b=gap(v1),startWidthM=a-.12,endWidthM=b-.12;
 if(Math.min(startWidthM,endWidthM)<.45||Math.max(startWidthM,endWidthM)>=1.65||
    Math.abs(startWidthM-endWidthM)<.001)return;
 return {startOffset:side*(ha+a/2),endOffset:side*(ha+b/2),profile:{startWidthM,endWidthM,nx,nz}};
}
/** Preserve finite broad or mixed-island width without extrapolation. */
export function planMedianTaper(v0:number,v1:number,ha:number,hb:number,alignment:number,side:-1|1,nx:number,nz:number):TaperPlan|undefined{
 const narrow=planNarrowMedianTaper(v0,v1,ha,hb,alignment,side,nx,nz);
 if(narrow)return narrow;
 if(![v0,v1,ha,hb,alignment,nx,nz].every(Number.isFinite)||ha<=0||hb<=0||alignment<.99||alignment>1+1e-8)return;
 // Width is projected onto the actual owner normal at both finite stations.
 const gap=(v:number)=>Math.abs(v)-ha-hb/alignment;
 const a=gap(v0),b=gap(v1),startWidthM=a-.12,endWidthM=b-.12;
 if(Math.min(startWidthM,endWidthM)<.45||Math.max(startWidthM,endWidthM)>6.2||Math.abs(startWidthM-endWidthM)<.001)return;
 return {startOffset:side*(ha+a/2),endOffset:side*(ha+b/2),profile:{startWidthM,endWidthM,nx,nz}};
}
/** Use actual endpoint width when constructing a common cross-section. */
export function medianWidthAt(m:MedianStripSpec,t:number):number{
 return m.taper?mix(m.taper.startWidthM,m.taper.endWidthM,t):m.widthM;
}
/** A clipped chord keeps the original lateral frame and linearly sampled widths. */
export function sliceMedianTaper(m:MedianStripSpec,a:number,b:number):Partial<Pick<MedianStripSpec,'taper'|'widthM'>>{
 if(!m.taper)return {};
 if(!Number.isFinite(a)||!Number.isFinite(b)||a<0||b>1||a>=b)throw RangeError('Invalid median taper slice');
 const startWidthM=medianWidthAt(m,a),endWidthM=medianWidthAt(m,b);
 return {widthM:Math.max(startWidthM,endWidthM),taper:{...m.taper,startWidthM,endWidthM}};
}

/** Turf only occupies the finite interval where the profile supports its inset. */
export function medianTurfSpan(m:MedianStripSpec):MedianStripSpec|null{
 const a=medianWidthAt(m,0),b=medianWidthAt(m,1),threshold=1.65;
 if(Math.max(a,b)<threshold)return null;
 if(Math.min(a,b)>=threshold)return m;
 const t=(threshold-a)/(b-a),lo=a<threshold?t:0,hi=b<threshold?t:1;
 if(hi-lo<=1e-9)return null;
 // Preserve the uncut boundary only; the internal threshold gets its own cap.
 return {...m,...sliceMedianTaper(m,lo,hi),ax:mix(m.ax,m.bx,lo),az:mix(m.az,m.bz,lo),
  bx:mix(m.ax,m.bx,hi),bz:mix(m.az,m.bz,hi),
  lat1:mix(m.lat1,m.lat2,lo),lon1:mix(m.lon1,m.lon2,lo),
  lat2:mix(m.lat1,m.lat2,hi),lon2:mix(m.lon1,m.lon2,hi),
  yStart:mix(m.yStart,m.yEnd,lo),yEnd:mix(m.yStart,m.yEnd,hi),
  aslStart:mix(m.aslStart,m.aslEnd,lo),aslEnd:mix(m.aslStart,m.aslEnd,hi),
  startStation:lo===0?m.startStation:undefined,endStation:hi===1?m.endStation:undefined,
  startJoin:lo===0?m.startJoin:undefined,endJoin:hi===1?m.endJoin:undefined,
  startTurfJoin:lo===0?m.startTurfJoin:undefined,endTurfJoin:hi===1?m.endTurfJoin:undefined,
  roundStart:lo>0||m.roundStart,roundEnd:hi<1||m.roundEnd};
}
