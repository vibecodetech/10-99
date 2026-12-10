/** File: src/vehicle/vehicleDynamicsProfiles.ts — provisional vehicle archetypes.
 * L3 immutable SI parameters; consumes the existing dump-truck specification.
 * No exact manufacturer specification, model mesh, ownership, or spawn.
 * Each type uses sharedVehicleDynamics.ts; full vehicle/world integration pending. */
import {DUMP_TRUCK} from './dumpTruckSpec.ts';
import type {VehicleDynamicsSpec} from './sharedVehicleDynamics.ts';
const base={airDensity:1.225,gravity:9.80665,idleRpm:750,maxRpm:6000,reverseRatio:3.5,finalDrive:3.7,efficiency:.88,gears:Object.freeze([4.2,2.6,1.8,1.3,1,.8]),rollingCoefficient:.012,friction:.83,drivenWeightFraction:.58,maxBrakeMps2:7,maxSteerRad:.58,steerRateRadSec:1.3,maxForwardMps:45,maxReverseMps:6};
export const VEHICLE_DYNAMICS_PROFILES=Object.freeze({
 sedan:Object.freeze({...base,emptyKg:1450,payloadKg:400,wheelbaseM:2.75,wheelRadiusM:.32,peakTorqueNm:250,peakPowerW:125000,dragAreaM2:.68}),
 suv:Object.freeze({...base,emptyKg:2150,payloadKg:600,wheelbaseM:2.9,wheelRadiusM:.37,peakTorqueNm:380,peakPowerW:180000,dragAreaM2:.96,drivenWeightFraction:.8,steerRateRadSec:1.05}),
 pickup:Object.freeze({...base,emptyKg:2450,payloadKg:950,wheelbaseM:3.5,wheelRadiusM:.4,peakTorqueNm:480,peakPowerW:220000,dragAreaM2:1.2,drivenWeightFraction:.7,steerRateRadSec:.95,maxBrakeMps2:6.5}),
 'dump-truck':DUMP_TRUCK
} satisfies Readonly<Record<string,VehicleDynamicsSpec>>);
