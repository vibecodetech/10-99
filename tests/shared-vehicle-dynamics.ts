/** Shared vehicle physics numeric tests; existing truck longitudinal controls retained. */
import assert from 'node:assert/strict';
import {DUMP_TRUCK as S,truckMass} from '../src/vehicle/dumpTruckSpec.ts';
import {initialTruck,stepTruck} from '../src/vehicle/dumpTruckDynamics.ts';
import {initialVehicle,stepVehicle,vehicleMass} from '../src/vehicle/sharedVehicleDynamics.ts';
import {VEHICLE_DYNAMICS_PROFILES as profiles} from '../src/vehicle/vehicleDynamicsProfiles.ts';
const dt=1/60,drive={throttle:1,reverse:false,brake:0,steering:0},brake={...drive,throttle:0,brake:1};
const empty=initialTruck(),loaded=initialTruck();loaded.loaded=true;assert.equal(truckMass(false),14000);assert.equal(truckMass(true),29000);
for(let i=0;i<600;i++){stepTruck(empty,drive,0,dt);stepTruck(loaded,drive,0,dt);}assert.ok(empty.speed>loaded.speed&&loaded.speed>0);assert.ok(empty.speed<=S.maxForwardMps);
let stopping=0;while(empty.speed>.001){stopping+=stepTruck(empty,brake,0,dt).distance;assert.ok(stopping<200);}assert.ok(stopping>1);assert.equal(empty.speed,0);
for(let i=0;i<600;i++)stepTruck(empty,{...drive,reverse:true},0,dt);assert.ok(empty.speed<0&&empty.speed>=-S.maxReverseMps);
const turn=initialTruck();turn.speed=5;turn.steer=S.maxSteerRad;const motion=stepTruck(turn,{...drive,steering:1},0,dt);assert.ok(motion.yaw>0&&Math.abs(motion.yaw/motion.distance)<=Math.tan(S.maxSteerRad)/S.wheelbaseM+1e-9);
const grade=initialTruck(),flat=initialTruck();for(let i=0;i<120;i++){stepTruck(grade,drive,.1,dt);stepTruck(flat,drive,0,dt);}assert.ok(grade.speed<flat.speed);
console.log('Existing truck numerical controls retained:',{stoppingM:stopping,loadedSpeed:loaded.speed});
for(const [kind,s] of Object.entries(profiles)){
 const a=initialVehicle(s),b=initialVehicle(s);b.loaded=true;
 for(let i=0;i<360;i++){stepVehicle(s,a,drive,0,dt);stepVehicle(s,b,drive,0,dt);}assert.ok(a.speed>=b.speed&&b.speed>0);assert.ok(a.speed<=s.maxForwardMps);
 for(const speed of [0,5,15,25])for(const brake of [0,.5,1])for(const steering of [-1,0,1])for(const grade of [-.1,0,.1]){
  const v={...initialVehicle(s),speed,steer:steering*s.maxSteerRad};const t=stepVehicle(s,v,{...drive,brake,steering},grade,dt);const m=vehicleMass(s,false),l=Math.abs(t.distance)>1e-8?Math.abs(t.yaw/t.distance)*Math.max(speed*speed,v.speed*v.speed,1)*m:0;
  assert.ok(Math.hypot(t.tireLongitudinalN,l)<=s.friction*t.normalForceN+1e-6,kind+' friction budget');
 }
 const invalid=initialVehicle(s),snapshot=JSON.stringify(invalid);assert.throws(()=>stepVehicle(s,invalid,{...drive,throttle:NaN},0,dt));assert.equal(JSON.stringify(invalid),snapshot);
 const stopped=initialVehicle(s);for(let i=0;i<60;i++)stepVehicle(s,stopped,brake,.1,dt);assert.equal(stopped.speed,0);
 console.log(kind,'mass',s.emptyKg,'kg; 6-second speed',a.speed.toFixed(2),'m/s; loaded',b.speed.toFixed(2));
}
console.log('432 force/steering/grade combinations; friction circle, static hold, invalid input and load controls PASS');
