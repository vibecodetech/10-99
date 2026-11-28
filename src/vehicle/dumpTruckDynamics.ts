/**
 * File: src/vehicle/dumpTruckDynamics.ts
 * Purpose: Integrate heavy vehicle longitudinal force and steering.
 * Responsibilities: Torque, gearing, drag, rolling resistance, grade, brake and traction limits.
 * Non-responsibilities: Rigid-body crash, suspension, tire slip or transmission certification.
 * Layer/state ownership: local gameplay/engineering; no authoritative backend.
 * Depends on: dumpTruckSpec.ts
 * Depended on by: dumpTruckController.ts, tests/dump-truck.ts
 * Public surface/contracts: TruckDynamics, TruckInput, stepTruck
 * Units: kg, N, Nm, m/s, rad, seconds
 * Determinism/lifecycle: deterministic for fixed inputs; caller owns state and disposal.
 * Failure modes/limitations: Ground-constrained bicycle model with tandem equivalent axle; no independent wheel forces or rollover.
 * Tests: tests/dump-truck.ts
 * Knowledge/decision/changelog: .aistudio/knowledge/project_engineering_reference/artifacts/dump-truck.md.
 * Status: implemented source; exact-build validation pending.
 */
import {DUMP_TRUCK as S,truckMass} from './dumpTruckSpec.ts';
export interface TruckDynamics{speed:number;steer:number;gear:number;rpm:number;loaded:boolean;acceleration:number}
export interface TruckInput{throttle:number;reverse:boolean;brake:number;steering:number}
const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v));
export function initialTruck():TruckDynamics{return {speed:0,steer:0,gear:1,rpm:S.idleRpm,loaded:false,acceleration:0};}
export function stepTruck(state:TruckDynamics,input:TruckInput,grade:number,dt:number):{distance:number;yaw:number}{
 // Require bounded fixed steps so a long browser stall never becomes a teleport.
 if(!Number.isFinite(dt)||dt<=0||dt>.05||!Number.isFinite(grade))throw Error('Invalid truck step');
 const mass=truckMass(state.loaded),v=state.speed,abs=Math.abs(v);
 const target=clamp(input.steering,-1,1)*S.maxSteerRad;
 state.steer+=clamp(target-state.steer,-S.steerRateRadSec*dt,S.steerRateRadSec*dt);
 // Approximate automatic shift by wheel-driven engine RPM; clutch slips near idle.
 const reverse=input.reverse;
 const direction=reverse?-1:1;
 let gear=Math.max(1,Math.min(S.gears.length,state.gear));
 const rpmAt=(r:number)=>abs/S.wheelRadiusM*r*S.finalDrive*60/(2*Math.PI);
 if(!reverse){
  while(gear<S.gears.length&&rpmAt(S.gears[gear-1])>1900)gear++;
  while(gear>1&&rpmAt(S.gears[gear-1])<950)gear--;
 }
 const ratio=reverse?S.reverseRatio:S.gears[gear-1];
 state.gear=gear;state.rpm=clamp(rpmAt(ratio),S.idleRpm,S.maxRpm);
 // Broad diesel torque curve and power ceiling, not an engine dyno map.
 const torque=S.peakTorqueNm*clamp(.60+(state.rpm-650)/1200,.60,1);
 const engineForce=Math.min(torque*ratio*S.finalDrive*S.efficiency/S.wheelRadiusM,
 S.peakPowerW/Math.max(abs,1),S.friction*mass*S.gravity*S.drivenWeightFraction);
 const opposing=v*direction<-.05;
 const brake=clamp(Math.max(input.brake,opposing?input.throttle:0),0,1);
 const drive=opposing?0:direction*engineForce*clamp(input.throttle,0,1)*(1-brake);
 const gradeForce=-mass*S.gravity*Math.sin(grade);
 const resistance=S.rollingCoefficient*mass*S.gravity*Math.cos(grade)+.5*S.airDensity*S.dragAreaM2*v*v;
 const stopForce=brake*Math.min(mass*S.maxBrakeMps2,S.friction*mass*S.gravity);
 const net=drive+gradeForce;
 const sign=Math.abs(v)>.001?Math.sign(v):Math.sign(net);
 let force=net-sign*(resistance+stopForce);
 // Static hold: resistance and brake may stop, but must not create reverse acceleration.
 if(Math.abs(v)<.001&&Math.abs(net)<=resistance+stopForce)force=0;
 let next=v+force/mass*dt;
 if(v*next<0)next=0;
 next=clamp(next,-S.maxReverseMps,S.maxForwardMps);
 state.acceleration=(next-v)/dt;state.speed=next;
 const distance=(v+next)*.5*dt;
 // Tire lateral friction limits curvature at speed. No arcade instant yaw.
 const curve=Math.tan(state.steer)/S.wheelbaseM;
 const maxCurve=S.friction*S.gravity/Math.max(next*next,1);
 return {distance,yaw:distance*clamp(curve,-maxCurve,maxCurve)};
}
