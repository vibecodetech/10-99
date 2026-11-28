/**
 * File: src/vehicle/dumpTruckSpec.ts
 * Purpose: Define provisional heavy dump truck engineering fixture.
 * Responsibilities: Dimensions, masses and drivetrain configuration.
 * Non-responsibilities: Manufacturer certification, Belize legal limits.
 * Layer/state ownership: local gameplay/engineering; no authoritative backend.
 * Depends on: none
 * Depended on by: dumpTruckDynamics.ts, dumpTruckMesh.ts, dumpTruckWorld.ts, dumpTruckController.ts, tests/dump-truck.ts
 * Public surface/contracts: DUMP_TRUCK, truckMass
 * Units: SI; radians; gear ratios dimensionless
 * Determinism/lifecycle: deterministic for fixed inputs; caller owns state and disposal.
 * Failure modes/limitations: Representative modeled 6x4, not an exact licensed manufacturer replica.
 * Tests: tests/dump-truck.ts
 * Knowledge/decision/changelog: .aistudio/knowledge/project_engineering_reference/artifacts/dump-truck.md.
 * Status: implemented source; exact-build validation pending.
 */
// Representative 6x4 vocational truck, informed by 66,000 lb GVWR and
// 212–216 inch wheelbase Granite examples. All unsourced values are engineering estimates.
export const DUMP_TRUCK=Object.freeze({
 lengthM:8.8,widthM:2.55,heightM:3.45,emptyKg:14000,payloadKg:15000,
 wheelbaseM:5.4,frontAxleZ:-2.8,rearBogieZ:2.6,tandemSpacingM:1.35,
 trackM:2.03,wheelRadiusM:.52,wheelWidthM:.31,
 peakTorqueNm:2300,peakPowerW:320000,idleRpm:650,maxRpm:2100,
 gears:[12.8,9.2,6.6,4.8,3.45,2.48,1.79,1.29,1,.78] as readonly number[],
 reverseRatio:12.1,finalDrive:3.79,efficiency:.88,
 rollingCoefficient:.012,dragAreaM2:6.8,airDensity:1.225,
 friction:.72,drivenWeightFraction:.68,maxBrakeMps2:5.5,
 maxSteerRad:35*Math.PI/180,steerRateRadSec:.65,gravity:9.80665,
 maxForwardMps:25,maxReverseMps:3.5
});
export const truckMass=(loaded:boolean)=>DUMP_TRUCK.emptyKg+(loaded?DUMP_TRUCK.payloadKg:0);
