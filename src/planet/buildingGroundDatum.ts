/**
 * File: src/planet/buildingGroundDatum.ts — ordinary/compound foundation datum.
 * L3 pure construction policy; no terrain mutation, geometry, survey, IO or persistence.
 * Depends on constants.ts, worldRegistryTypes.ts, constructionElevationMemo.ts.
 * Consumer chunkBuildingBuilder.ts; tests/building-ground-access.ts.
 * Public buildingGroundDatum; WGS84 degrees, local metres and ASL.
 * Apply the existing provisional coastal floor in ASL before curvature;
 * identical source-ring datum for ordinary parent and raised compound masses.
 * Nonfinite input throws, below-limit source returns null. Deterministic.
 * Knowledge world-reconstruction.md; CHANGELOG v0.1.46-alpha. Candidate.
 */
import {WGS84_MEAN_RADIUS} from '../constants.ts';
import type {NarcoBuilding} from '../world/worldRegistryTypes.ts';
import type {ElevationSampler} from './constructionElevationMemo.ts';
export function buildingGroundDatum(b:NarcoBuilding,lat:number,lon:number,my:number,mx:number,pipeline:ElevationSampler){
 const asl=pipeline.sampleElevation(b.center[0],b.center[1]);
 if(!Number.isFinite(asl))throw Error('Invalid building ground: '+b.id);
 if(asl<-.5||b.footprint.length<3)return null;
 // Preserve the source-ring centroid convention, including archived closure.
 let e=0,z=0;
 for(const [la,lo] of b.footprint){e+=(lo-lon)*mx;z-=(la-lat)*my;}
 e/=b.footprint.length;z/=b.footprint.length;
 const curveDrop=(e*e+z*z)/(2*WGS84_MEAN_RADIUS);
 return {asl:Math.max(.26,asl),localY:Math.max(.26,asl)-curveDrop,curveDrop};
}
