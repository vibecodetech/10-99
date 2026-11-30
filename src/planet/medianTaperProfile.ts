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
 * widths >=1.65m and <=6.2m. Mixed thresholds remain conservative.
 * widthM is the maximum profile width for conservative downstream bounds.
 * Interpolate endpoint widths on a cut; never extrapolate or bridge openings.
 * No measured curb survey, mitered road polygon union or general taper closure.
 * Tests tests/narrow-median-taper.ts; knowledge world-reconstruction.md,
 * core-dependencies.md; CHANGELOG v0.1.73. Candidate.
 * Shallow width changes >=1mm retain the finite taper; sub-mm noise stays rectangular.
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
/** Preserve finite broad-island width without extrapolation or threshold mixing. */
export function planMedianTaper(v0:number,v1:number,ha:number,hb:number,alignment:number,side:-1|1,nx:number,nz:number):TaperPlan|undefined{
 const narrow=planNarrowMedianTaper(v0,v1,ha,hb,alignment,side,nx,nz);
 if(narrow)return narrow;
 if(![v0,v1,ha,hb,alignment,nx,nz].every(Number.isFinite)||ha<=0||hb<=0||alignment<.99||alignment>1+1e-8)return;
 // Width is projected onto the actual owner normal at both finite stations.
 const gap=(v:number)=>Math.abs(v)-ha-hb/alignment;
 const a=gap(v0),b=gap(v1),startWidthM=a-.12,endWidthM=b-.12;
 if(Math.min(startWidthM,endWidthM)<1.65||Math.max(startWidthM,endWidthM)>6.2||Math.abs(startWidthM-endWidthM)<.001)return;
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
