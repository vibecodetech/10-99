/** File: src/vehicle/dumpTruckDynamics.ts — compatible adapter to shared dynamics.
 * Existing controller API and state shapes preserved. SI, fixed step, same
 * dumpTruckSpec.ts mass/gearing; combined tire-grip budget comes from the
 * shared numerical engine. No suspension, crash solver, or fleet lifecycle.
 * Tests dump-truck.ts and shared-vehicle-dynamics.ts. Uncommitted candidate. */
import {DUMP_TRUCK as S} from './dumpTruckSpec.ts';
import {initialVehicle,stepVehicle,type VehicleDynamics,type VehicleInput} from './sharedVehicleDynamics.ts';
export type TruckDynamics=VehicleDynamics;
export type TruckInput=VehicleInput;
export function initialTruck():TruckDynamics{return initialVehicle(S);}
export function stepTruck(state:TruckDynamics,input:TruckInput,grade:number,dt:number):{distance:number;yaw:number}{const {distance,yaw}=stepVehicle(S,state,input,grade,dt);return {distance,yaw};}
