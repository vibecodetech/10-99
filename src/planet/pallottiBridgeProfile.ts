/**
 * Purpose: evidence-backed reconstruction of the Manuel Esquivel (Pallotti) overpass.
 * Responsibilities: distinguish mapped switchback approaches from central crossing.
 * Dependencies: mapped polyline samples; local bridge profile types.
 * Invariants: no coordinate replacement, main deck remains wider only where the source
 * footprint leaves room, endpoints and landing heights remain continuous.
 * Evidence: Belize City Transport Master Plan 2011, Annex 03 pp.27-28 documents
 * approximately 100 m combined access ramps and photos of green protective fencing.
 * Limitations: 5.35 m clearance, 4.2 m central deck and 2.2 m approach widths are
 * provisional; approach grade and actual dimensions require a field survey.
 */
import type {SpanPoint} from './chunkBridgeProfile.ts';
export function pallottiProfile(pts:SpanPoint[],totalLen:number,clearance:number):number[]{
 // The packaged way has two switchbacks at each end. Keep the source-width
 // approaches; widening them to 4.2 m makes adjacent legs intersect.
 const south=pts.find(p=>Math.abs(p.lat-17.504082)<1e-8&&Math.abs(p.lon+88.196725)<1e-8);
 const north=pts.find(p=>Math.abs(p.lat-17.504603)<1e-8&&Math.abs(p.lon+88.196773)<1e-8);
 // Grade rises over the whole access path, rather than the old 18 m approximation.
 const leftRamp=Math.min(52,totalLen*0.35);
 const rightRamp=Math.min(43,totalLen*0.35);
 const start=pts[0].rawGroundAsl+0.16,end=pts[pts.length-1].rawGroundAsl+0.16;
 for(const p of pts){
  const l=Math.min(1,p.arcM/leftRamp),r=Math.min(1,(totalLen-p.arcM)/rightRamp);
  p.deckAsl=p.arcM<leftRamp?start+(clearance-start)*l:p.arcM>totalLen-rightRamp?end+(clearance-end)*r:clearance;
  p.deckY=p.deckAsl-p.curveDrop;
 }
 // Wider central span only between the two banks of switchback paths.
 // At the returns, adjacent mapped paths are only about 2.4–4 m apart.
 return pts.map(p=>{
  const interior=Math.min((p.lat-17.504115)/0.000045,(17.504315-p.lat)/0.000045,1);
  const onCentral=p.arcM>=leftRamp&&p.arcM<=totalLen-rightRamp&&p.lat>17.504115&&p.lat<17.504315;
  return onCentral?1.1+Math.max(0,interior)*1.0:1.1;
 });
}
