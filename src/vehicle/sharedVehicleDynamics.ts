/** File: src/vehicle/sharedVehicleDynamics.ts — shared longitudinal / yaw model.
 * L3 deterministic fixed-step SI physics, caller owns vehicle state. Consumes
 * mass, power, gearing and axle-weight parameters; no mesh, world IO, lifecycle,
 * multiplayer, suspension/rollover/rigid-body collision or manufacturer claims.
 * Tire braking/drive and lateral grip share a finite friction-circle budget;
 * grade and aerodynamic/rolling losses remain external to the tire demand.
 * Invalid state/input fails before mutation. Preserves truck API via adapter.
 * Tests shared-vehicle-dynamics.ts and existing dump-truck.ts. */
export interface VehicleDynamicsSpec{
 emptyKg:number;payloadKg:number;wheelbaseM:number;wheelRadiusM:number;peakTorqueNm:number;peakPowerW:number;idleRpm:number;maxRpm:number;
 gears:readonly number[];reverseRatio:number;finalDrive:number;efficiency:number;rollingCoefficient:number;dragAreaM2:number;airDensity:number;
 friction:number;drivenWeightFraction:number;maxBrakeMps2:number;maxSteerRad:number;steerRateRadSec:number;gravity:number;maxForwardMps:number;maxReverseMps:number;
}
export interface VehicleDynamics{speed:number;steer:number;gear:number;rpm:number;loaded:boolean;acceleration:number}
export interface VehicleInput{throttle:number;reverse:boolean;brake:number;steering:number}
const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v));
export const vehicleMass=(s:VehicleDynamicsSpec,loaded:boolean)=>s.emptyKg+(loaded?s.payloadKg:0);
export function initialVehicle(s:VehicleDynamicsSpec):VehicleDynamics{return {speed:0,steer:0,gear:1,rpm:s.idleRpm,loaded:false,acceleration:0};}
export function stepVehicle(s:VehicleDynamicsSpec,state:VehicleDynamics,input:VehicleInput,grade:number,dt:number){
 if(!Number.isFinite(dt)||dt<=0||dt>.05||!Number.isFinite(grade)||Math.abs(grade)>=Math.PI/2||![state.speed,state.steer,state.gear,state.rpm,state.acceleration,input.throttle,input.brake,input.steering].every(Number.isFinite)||!Number.isInteger(state.gear))throw RangeError('Invalid vehicle step');
 if(![s.emptyKg,s.wheelRadiusM,s.wheelbaseM,s.peakTorqueNm,s.peakPowerW,s.idleRpm,s.maxRpm,s.reverseRatio,s.finalDrive,s.efficiency,s.airDensity,s.friction,s.drivenWeightFraction,s.maxBrakeMps2,s.maxSteerRad,s.steerRateRadSec,s.gravity,s.maxForwardMps,s.maxReverseMps].every(x=>Number.isFinite(x)&&x>0)||![s.payloadKg,s.rollingCoefficient,s.dragAreaM2].every(x=>Number.isFinite(x)&&x>=0)||s.maxRpm<=s.idleRpm||s.efficiency>1||s.drivenWeightFraction>1||s.maxSteerRad>=Math.PI/2)throw RangeError('Invalid vehicle configuration');
 const mass=vehicleMass(s,state.loaded),v=state.speed,abs=Math.abs(v),normal=mass*s.gravity*Math.cos(grade),grip=s.friction*normal;
 if(![mass,normal,grip,s.wheelbaseM,s.wheelRadiusM,s.maxRpm,s.maxForwardMps,s.maxReverseMps].every(x=>Number.isFinite(x)&&x>0)||!s.gears.length||s.gears.some(g=>!Number.isFinite(g)||g<=0))throw RangeError('Invalid vehicle configuration');
 const target=clamp(input.steering,-1,1)*s.maxSteerRad;
 const steer=state.steer+clamp(target-state.steer,-s.steerRateRadSec*dt,s.steerRateRadSec*dt);
 const direction=input.reverse?-1:1;let gear=clamp(state.gear,1,s.gears.length);
 const rpmAt=(r:number)=>abs/s.wheelRadiusM*r*s.finalDrive*60/(2*Math.PI);
 if(!input.reverse){while(gear<s.gears.length&&rpmAt(s.gears[gear-1])>s.maxRpm*(1900/2100))gear++;while(gear>1&&rpmAt(s.gears[gear-1])<s.maxRpm*(950/2100))gear--;}
 const ratio=input.reverse?s.reverseRatio:s.gears[gear-1],rpm=clamp(rpmAt(ratio),s.idleRpm,s.maxRpm);
 const torque=s.peakTorqueNm*clamp(.60+(rpm-s.idleRpm)/Math.max(1,(s.maxRpm-s.idleRpm)*(1200/1450)),.60,1);
 const engine=Math.min(torque*ratio*s.finalDrive*s.efficiency/s.wheelRadiusM,s.peakPowerW/Math.max(abs,1),grip*s.drivenWeightFraction);
 const throttle=clamp(input.throttle,0,1),opposing=v*direction<-.05,brake=clamp(Math.max(input.brake,opposing?throttle:0),0,1);
 const drive=opposing?0:direction*engine*throttle*(1-brake),gradeForce=-mass*s.gravity*Math.sin(grade),drag=.5*s.airDensity*s.dragAreaM2*v*v,rolling=s.rollingCoefficient*normal;
 const stopForce=brake*Math.min(mass*s.maxBrakeMps2,grip),net=drive+gradeForce;
 const sign=abs>.001?Math.sign(v):Math.sign(net);
 // Give requested braking/traction priority; reserve only remaining tire grip
 // for lateral curvature. Rolling/aero/grade are not tire braking demands.
 const tireLong=clamp(drive-sign*stopForce,-grip,grip);
 let force=tireLong+gradeForce-sign*(rolling+drag);
 if(abs<.001&&Math.abs(net)<=rolling+stopForce)force=0;
 let next=v+force/mass*dt;if(v*next<0)next=0;next=clamp(next,-s.maxReverseMps,s.maxForwardMps);
 const lateralBudget=Math.sqrt(Math.max(0,grip*grip-tireLong*tireLong))/mass;
 const curve=Math.tan(steer)/s.wheelbaseM,maxCurve=lateralBudget/Math.max(v*v,next*next,1);
 const distance=(v+next)*.5*dt,yaw=distance*clamp(curve,-maxCurve,maxCurve);
 if(![force,next,distance,yaw,tireLong,lateralBudget,rpm,steer].every(Number.isFinite))throw RangeError('Nonfinite vehicle result');
 state.steer=steer;state.gear=gear;state.rpm=rpm;state.acceleration=(next-v)/dt;state.speed=next;
 return {distance,yaw,tireLongitudinalN:tireLong,lateralBudgetMps2:lateralBudget,normalForceN:normal};
}
