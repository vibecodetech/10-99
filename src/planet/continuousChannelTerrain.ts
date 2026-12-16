/**
 * src/planet/continuousChannelTerrain.ts — L3 continuous wet-bed constraint.
 * Owns scalar excavation/colour policy; consumes finite polygon distance and
 * source-relative stage/bed from canalTerrainGrade.ts and canalMaskSections.ts.
 * Consumer localEnvironment.ts via localCanalMask.ts; tests/continuous-channel-terrain.ts.
 * Units: east/south and legacy ASL metres, linear RGB. Pure, no IO or state.
 * Never raises terrain, never removes triangles, never creates a new wet
 * classification outside a finite ribbon. Existing water physics is separate.
 * Bed offsets and 0.8 m transition are provisional construction policy.
 * R242 candidate; artifacts/r242-terrain-integrity-audit.md, CHANGELOG.md.
 */
export const BED_TRANSITION_M=.8;
export const BED_SEATING_M=.05;
export type BedProfile=Readonly<{startStage:number;endStage:number;depth:number}>;
export type BedConstraint=Readonly<{elevation:number;stage:number;inside:boolean}>;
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
 return {elevation:Math.min(raw,raw+(target-raw)*weight),stage,inside:distance===0};
}

/** Keep the continuous soil sheet below any authored floor slab. Wet ribbon
 * vertices use sediment colours and cannot be raised to the old bank grade.
 * Outside the ribbon preserve the original classification and stage. */
export function continuousChannelSample<T extends Sample>(sample:T,cut:BedConstraint|null):T{
 if(!cut)return sample;
 const elevationMeters=Math.min(sample.elevationMeters,cut.elevation);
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
