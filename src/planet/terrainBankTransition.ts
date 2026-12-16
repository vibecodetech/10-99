/**
 * R246 passes finite retainedBank marker to microTerrainGeometry.ts; existing dry-only and infrastructure seating policy unchanged.
 * File: src/planet/terrainBankTransition.ts — compact dry bank grade transition.
 * L3 provisional geometry policy; pure scalar functions, no IO, state, source
 * mutation, water admission, surveyed grade inference or infrastructure seating.
 * Depends on no runtime module. Consumers canalTerrainGrade.ts, localEnvironment.ts;
 * tests/terrain-feature-refinement.ts. Heights and distances in legacy metres.
 * Public BANK_TRANSITION_M, bankTransitionWeight, bankTransitionSample, BankGradeConstraint.
 * Continuous cubic falloff for a single finite bank; exactly zero at and beyond
 * 2 m outside raster tolerance. Wet samples and remote dry samples retain identity.
 * No guarantee for conflicting adjacent bank grades or unverified source wet masks.
 * Existing microTerrainGeometry.ts seating still applies. R236 implemented; r236-audit.md.
 * R237 integration and dependencies in artifacts/r237-audit.md and CHANGELOG.md.
 */
export const BANK_TRANSITION_M=2;
export type BankGradeConstraint=Readonly<{grade:number;weight:number;retained?:true}>;
/** C1 compact kernel: flat derivative at each endpoint, no global smoothing. */
export function bankTransitionWeight(distanceOutsideTolerance:number):number{
 if(!Number.isFinite(distanceOutsideTolerance))throw new RangeError('Invalid bank transition distance');
 const t=Math.max(0,Math.min(1,distanceOutsideTolerance/BANK_TRANSITION_M));
 return 1-t*t*(3-2*t);
}
/** Do not promote a real river, ocean, drain or unknown wet bed to dry ground.
 * Return an unmarked dry sample so ordinary physical infrastructure seating
 * can still constrain the emitted triangle; original source data is untouched. */
export function bankTransitionSample<T extends {elevationMeters:number;isLand:boolean;waterSurfaceElevM?:number}>(sample:T,constraint:BankGradeConstraint|null):T{
 if(!sample.isLand||!constraint)return sample;
 const {grade,weight}=constraint;
 if(!Number.isFinite(sample.elevationMeters)||sample.waterSurfaceElevM!==undefined||!Number.isFinite(grade)||!Number.isFinite(weight)||weight<0||weight>1)
  throw new RangeError('Invalid dry bank transition');
 if(weight===0)return sample;
 const elevationMeters=sample.elevationMeters+(grade-sample.elevationMeters)*weight;
 if(!Number.isFinite(elevationMeters))throw new RangeError('Nonfinite bank transition');
 // The contact label allows the shared terrain triangulator to discover
 // the dry plateau independently of the wet edge and ordinary land.
 return {...sample,elevationMeters,...(constraint.retained?{retainedBank:true as const}:{})};
}
