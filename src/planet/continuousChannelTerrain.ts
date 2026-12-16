/**
 * src/planet/continuousChannelTerrain.ts — L3 continuous wet-bed constraint.
 * Owns scalar excavation/colour policy; consumes finite polygon distance and
 * source-relative stage/bed from canalTerrainGrade.ts and canalMaskSections.ts.
 * src/planet/localEnvironment.ts calls continuousChannelSample directly.
 * src/planet/canalTerrainGrade.ts calls channelBedConstraint via the mask.
 * src/planet/channelFoundationTransitions.ts consumes junctionFoundationBottom.
 * tests/continuous-channel-terrain.ts and tests/local-patch-publication.ts.
 * R245 implemented. BedConstraint carries the unitless cubic influence.
 * Reject malformed heights or weights before publishing a patch.
 * See artifacts/r245-audit.md for the overlap decision and failure evidence.
 * R244 implemented. See artifacts/r244-publication-audit.md and CHANGELOG.md.
 * Units: east/south and legacy ASL metres, linear RGB. Pure, no IO or state.
 * Never raises terrain, never removes triangles, never creates a new wet
 * classification outside a finite ribbon. Existing water physics is separate.
 * Bed offsets and 0.8 m transition are provisional construction policy.
 * R242 history: artifacts/r242-terrain-integrity-audit.md, CHANGELOG.md.
 */
export const BED_TRANSITION_M=.8;
export const BED_SEATING_M=.05;
export type BedProfile=Readonly<{startStage:number;endStage:number;depth:number}>;
export type BedConstraint=Readonly<{elevation:number;stage:number;weight:number;inside:boolean}>;
type Sample={elevationMeters:number;isLand:boolean;waterSurfaceElevM?:number;isInlandWaterway?:boolean;colorR:number;colorG:number;colorB:number;vegetationDensity:number};

/** Each candidate is a compact downward-only constraint. Its contribution
 * goes continuously to zero at the outer edge; min union is order independent. */
export function channelBedConstraint(raw:number,profile:BedProfile,t:number,distance:number):BedConstraint|null{
 if(![raw,profile.startStage,profile.endStage,profile.depth,t,distance].every(Number.isFinite)||profile.depth<=0||t<0||t>1||distance<0)
  throw RangeError('Invalid continuous channel bed');
 if(distance>=BED_TRANSITION_M)return null;
 const stage=profile.startStage+(profile.endStage-profile.startStage)*t;
 const target=stage-profile.depth-BED_SEATING_M;
 const u=distance/BED_TRANSITION_M,weight=1-u*u*(3-2*u);
 return {elevation:Math.min(raw,raw+(target-raw)*weight),stage,weight,inside:distance===0};
}

/** Keep the continuous soil sheet below any authored floor slab. Wet ribbon
 * vertices use sediment colours and cannot be raised to the old bank grade.
 * Outside the ribbon preserve the original classification and stage. */
export function continuousChannelSample<T extends Sample>(sample:T,cut:BedConstraint|null,sourceM=sample.elevationMeters):T{
 if(!cut)return sample;
 // Standalone callers have no earlier bank pass. In production the bank
 // can overlap the wet ribbon, so its blend must never refill a deeper bed.
 if(!Number.isFinite(sourceM))throw RangeError('Invalid source terrain elevation');
 // Fade out the source ceiling with the same cubic kernel as the bed.
 // A hard switch at the wet edge creates a cliff when source lies below
 // both bed and bank. A lower bank must never be raised by this ceiling.
 const {weight}=cut,bank=sample.elevationMeters;
 if(![bank,cut.elevation,cut.stage,weight].every(Number.isFinite)||weight<0||weight>1||(cut.inside&&weight!==1))
  throw RangeError('Invalid channel sample constraint');
 // Use the exact source endpoint to avoid cancellation at full influence.
 const ceiling=weight===1?sourceM:bank+(sourceM-bank)*weight;
 const elevationMeters=Math.min(bank,cut.elevation,ceiling);
 if(!cut.inside)return elevationMeters===sample.elevationMeters?sample:{...sample,elevationMeters};
 return {...sample,elevationMeters,isLand:false,isInlandWaterway:true,waterSurfaceElevM:cut.stage,
  colorR:.36,colorG:.29,colorB:.20,vegetationDensity:0};
}

/** Taper a retained foundation down to an adjoining deeper bed only at
 * the edge of its removed span. No material is emitted across the opening. */
export function junctionFoundationBottom(base:number,peerBed:number,distanceM:number):number{
 if(![base,peerBed,distanceM].every(Number.isFinite)||distanceM<0)throw RangeError('Invalid foundation transition');
 const u=Math.min(1,distanceM/2),weight=1-u*u*(3-2*u);
 return Math.min(base,base+(peerBed-BED_SEATING_M-base)*weight);
}
