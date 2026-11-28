/**
 * Purpose: evidence-backed reconstruction of the Manuel Esquivel (Pallotti) overpass.
 * Responsibilities: distinguish mapped switchback approaches from central crossing.
 * Dependencies: mapped polyline samples; local bridge profile types.
 * Invariants: no coordinate replacement, main deck remains wider only where the source
 * footprint leaves room, endpoints and landing heights remain continuous.
 * Evidence: Belize City Transport Master Plan 2011, Annex 03 pp.27-28 documents
 * approximately 100 m combined access ramps and photos of green protective fencing.
 * File: src/planet/pallottiBridgeProfile.ts; layer L3 geometry profile.
 * Consumer: chunkPedestrianBridge.ts; owns no persistent state.
 * Public: pallottiProfile, modifies deckY/deckAsl of input SpanPoints.
 * Units: metres, ASL approximation, mapped WGS84 coordinates unchanged.
 * Tests: tests/geodetic-bridge-traversal.ts, tests/physical-corridor-surfaces.ts.
 * Knowledge: .aistudio/knowledge/project_engineering_reference/artifacts/planetary-continuity.md.
 * Status: implemented, exact-build validation pending.
 * Limitations: 5.35 m clearance, 4.2 m central deck and 2.2 m approach widths are
 * provisional; approach grade and actual dimensions require a field survey.
 */
import type {SpanPoint} from './chunkBridgeProfile.ts';
export function pallottiProfile(pts:SpanPoint[],totalLen:number,clearance:number):number[]{
 // The packaged way has two switchbacks at each end. Keep the source-width
 // approaches; widening them to 4.2 m makes adjacent legs intersect.
 // Grade rises over the whole access path, rather than the old 18 m approximation.
 const leftRamp=Math.min(52,totalLen*0.35);
 const rightRamp=Math.min(43,totalLen*0.35);
 const start=pts[0].rawGroundAsl+0.16,end=pts[pts.length-1].rawGroundAsl+0.16;
 // A narrow miter triangle at a switchback becomes effectively vertical
 // if its endpoints rise along the approach. Level the two adjacent spans
 // at each sharp turn; redistribute rise over the remaining sloped length.
 // This is a provisional landing geometry, not a surveyed grade.
 const flatSegments=new Set<number>();
 for(let i=1;i<pts.length-1;i++){
  const a=pts[i-1],b=pts[i],c=pts[i+1];
  const dx=b.e-a.e,dz=b.s-a.s,ex=c.e-b.e,ez=c.s-b.s;
  const denom=Math.hypot(dx,dz)*Math.hypot(ex,ez);
  if(denom>0&&(dx*ex+dz*ez)/denom<Math.cos(Math.PI/6)){
   flatSegments.add(i-1);flatSegments.add(i);
  }
 }
 // Measure only graded portions of an arc interval; preserve endpoints.
 const gradeLength=(from:number,to:number):number=>{
  let length=0;
  for(let i=0;i<pts.length-1;i++){
   if(flatSegments.has(i))continue;
   length+=Math.max(0,Math.min(to,pts[i+1].arcM)-Math.max(from,pts[i].arcM));
  }
  return length;
 };
 const lLength=gradeLength(0,leftRamp),rLength=gradeLength(totalLen-rightRamp,totalLen);
 for(const p of pts){
  const l=lLength>0?gradeLength(0,Math.min(p.arcM,leftRamp))/lLength:Math.min(1,p.arcM/leftRamp);
  const r=rLength>0?gradeLength(Math.max(p.arcM,totalLen-rightRamp),totalLen)/rLength:Math.min(1,(totalLen-p.arcM)/rightRamp);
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
