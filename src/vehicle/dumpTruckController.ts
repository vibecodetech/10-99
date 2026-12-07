/**
 * File: src/vehicle/dumpTruckController.ts
 * Purpose: Own one locally spawned driveable truck.
 * Responsibilities: Input, occupied/parked lifecycle, fixed-step dynamics, camera, HUD and render transform.
 * Non-responsibilities: World persistence, multiplayer, certified simulator physics.
 * Layer/state ownership: local gameplay/engineering; no authoritative backend.
 * Depends on: character/cameraArm.ts, three, dumpTruckSpec.ts, dumpTruckDynamics.ts, dumpTruckMesh.ts, dumpTruckWorld.ts, character/fixedStepClock.ts, geodesy/*, types.ts
 * Depended on by: planet/earthSceneScript.ts, planet/sceneWorldPresentation.ts, planet/sceneSimulation.ts
 * R95: paired parked visibility and collision publication; occupied trucks remain visible.
 * Public surface/contracts: DumpTruckController methods; explicit spawn/entry/exit failure messages
 * Units: SI, ECEF, degrees, radians
 * Determinism/lifecycle: deterministic for fixed inputs; caller owns state and disposal.
 * Failure modes/limitations: One replaceable truck per session; no collision impulse, suspension, engine audio or durable save. Stop on invalid support.
 * Tests: tests/dump-truck.ts, tests/parked-vehicle-residency.ts, browser smoke
 * Knowledge/decision/changelog: .aistudio/knowledge/project_engineering_reference/artifacts/dump-truck.md.
 * Status: implemented source; exact-build validation pending.
 */
import * as THREE from 'three';
import {DUMP_TRUCK as S,truckMass} from './dumpTruckSpec.ts';
import {initialTruck,stepTruck} from './dumpTruckDynamics.ts';
import {DumpTruckMesh} from './dumpTruckMesh.ts';
import {offsetTruck,TruckWorld,type TruckPose} from './dumpTruckWorld.ts';
import {FixedStepClock} from '../character/fixedStepClock.ts';
import {clearCameraFraction} from '../character/cameraArm.ts';
import {geodeticToEcef,ecefToGeodetic,geodesicDistanceMeters} from '../geodesy/wgs84.ts';
// Renderer ENU orientation uses geodesy/enuQuaternion.ts; numerical WGS84 math stays in wgs84.ts.
import {setEnuQuaternion} from '../geodesy/enuQuaternion.ts';
import type {FloatingOrigin} from '../geodesy/floatingOrigin.ts';
import type {GeodeticCoord,PlayerTelemetry} from '../types.ts';
export class DumpTruckController{
 readonly mesh=new DumpTruckMesh();
 private readonly clock=new FixedStepClock();
 private readonly keys=new Set<string>();
 private readonly q=new THREE.Quaternion();
 private readonly yaw=new THREE.Quaternion();
 private readonly tilt=new THREE.Quaternion();
 private readonly axis=new THREE.Vector3(0,1,0);
 private readonly panel=document.createElement('div');
 private pose:TruckPose|null=null;
 private state=initialTruck();
 private occupied=false;
 private cab=false;
 private enabled=false;
 private blocked=false;
 private blockReason='';
 private door:GeodeticCoord|null=null;
 constructor(private readonly world:TruckWorld){
  this.mesh.visible=false;
  // Isolated noninteractive overlay; the player uses normal keyboard shortcuts.
  this.panel.id='dump-truck-hud';
  Object.assign(this.panel.style,{position:'fixed',left:'14px',bottom:'72px',zIndex:'60',padding:'8px 12px',background:'rgba(15,23,42,.88)',color:'#fff',font:'12px system-ui',borderRadius:'6px',pointerEvents:'none',whiteSpace:'pre-line',display:'none'});
  document.body.append(this.panel);
 }
 isDriving():boolean{return this.occupied;}
 get geo():GeodeticCoord|null{return this.pose?.geo??null;}
 bind():()=>void{
  // Clear input on focus loss and when paused; never consume keys while walking.
  const down=(e:KeyboardEvent)=>{if(!this.occupied||!this.enabled||e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLSelectElement)return;
   if(['KeyW','KeyA','KeyS','KeyD','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();this.keys.add(e.code);}
  };
  const up=(e:KeyboardEvent)=>this.keys.delete(e.code);
  const blur=()=>this.keys.clear();
  window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',blur);
  return ()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur);};
 }
 spawn(player:GeodeticCoord):string{
  if(this.occupied)return 'Exit the dump truck first.';
  // Remove the previous mesh state and physical registration before searching
  // the current player's neighbourhood. Failure leaves no stale remote truck.
  const replacing=!!this.pose;
  this.clear();
  const pose=this.world.spawnNear(player);
  if(!pose)return (replacing?'Previous truck removed. ':'')+'No safe truck-sized road space within 38 m. Move to a wider road and press T.';
  this.pose=pose;this.state=initialTruck();this.mesh.setLoaded(false);this.door=this.world.door(pose);this.world.syncParked(pose);this.blocked=false;return (replacing?'Dump truck respawned':'Dump truck spawned')+' nearby. Walk to its cab and press G.';
 }
 enter(player:GeodeticCoord):boolean{
  if(!this.pose||this.occupied)return false;
  const door=offsetTruck(this.pose.geo,this.pose.heading,0,2.3);
  if(geodesicDistanceMeters(player,door)>3.7||Math.abs(player.altMeters-door.altMeters)>1.2)return false;
  this.world.syncParked(null);this.occupied=true;this.keys.clear();this.clock.resetPending();return true;
 }
 exit():GeodeticCoord|null{
  if(!this.pose||!this.occupied||Math.abs(this.state.speed)>.15)return null;
  const geo=this.world.exit(this.pose);if(!geo)return null;
  this.occupied=false;this.enabled=false;this.keys.clear();this.clock.resetPending();this.door=geo;this.world.syncParked(this.pose);return geo;
 }
 toggleLoad():string{
  if(!this.occupied||Math.abs(this.state.speed)>.15)return 'Stop the truck before changing payload.';
  this.state.loaded=!this.state.loaded;this.mesh.setLoaded(this.state.loaded);return 'Truck mass: '+truckMass(this.state.loaded)+' kg.';
 }
 toggleCamera():void{this.cab=!this.cab;}
 clear():void{this.world.syncParked(null);this.door=null;this.pose=null;this.occupied=false;this.enabled=false;this.keys.clear();this.clock.resetPending();this.mesh.visible=false;this.state=initialTruck();this.blocked=false;this.blockReason='';}
 update(rawDt:number,enabled:boolean,origin:FloatingOrigin,camera:THREE.PerspectiveCamera):void{
  if(!this.pose||!this.occupied)return;
  this.enabled=enabled;
  if(!enabled){this.keys.clear();this.clock.resetPending();return;}
  const pressed=(...k:string[])=>k.some(v=>this.keys.has(v));
  const input={throttle:pressed('KeyW','ArrowUp','KeyS','ArrowDown')?1:0,reverse:pressed('KeyS','ArrowDown')&&!pressed('KeyW','ArrowUp'),brake:pressed('Space')?1:0,steering:Number(pressed('KeyD','ArrowRight'))-Number(pressed('KeyA','ArrowLeft'))};
  // Integrate only simulation time. A failed fit rejects this step, retaining
  // last valid pose instead of crossing unsupported ground or a solid.
  const steps=this.clock.advance(rawDt);
  for(let i=0;i<steps;i++){
   const motion=stepTruck(this.state,input,this.pose.pitch,this.clock.stepSeconds);
   const heading=this.pose.heading+motion.yaw;
   if(Math.abs(motion.distance)<1e-8)continue;
   const next=offsetTruck(this.pose.geo,this.pose.heading+motion.yaw*.5,0,motion.distance);
   const fit=this.world.fit(next,heading,false,this.pose);
   if(!fit){this.state.speed=0;this.state.acceleration=0;this.blocked=true;this.blockReason=this.world.getLastFitFailure();continue;}
   this.blocked=false;this.blockReason='';this.pose=fit;this.mesh.updateWheels(motion.distance,this.state.steer);
  }
  const p=this.pose.geo;origin.updateFromFocus(geodeticToEcef(p.latDeg,p.lonDeg,p.altMeters));
  this.sync(origin,true);
  // Exterior hood view avoids looking out through the solid procedural cab.
  const eye=new THREE.Vector3(0,this.cab?2.72:5.1,this.cab?-3.55:11.5).applyQuaternion(this.mesh.quaternion).add(this.mesh.position);
  const target=new THREE.Vector3(0,this.cab?2.6:1.6,this.cab?-18:-1.5).applyQuaternion(this.mesh.quaternion).add(this.mesh.position);
  // Sweep the chase arm through registered physical obstacles. Keep an
  // exterior camera anchor above the truck; do not mutate vehicle physics.
  if(!this.cab){
   const anchor=new THREE.Vector3(0,3.65,0).applyQuaternion(this.mesh.quaternion).add(this.mesh.position);
   const sample=new THREE.Vector3(),ecef={x:0,y:0,z:0};
   const fraction=clearCameraFraction(anchor.distanceTo(eye),t=>{
    sample.copy(anchor).lerp(eye,t);origin.localToEcef(sample,ecef);
    const geo=ecefToGeodetic(ecef.x,ecef.y,ecef.z);
    return this.world.cameraBlocked(geo);
   });
   eye.lerp(anchor,1-fraction);
  }
  camera.position.copy(eye);camera.up.set(0,1,0).applyQuaternion(this.q);camera.lookAt(target);
  // Restore global up convention for existing character/free-flight camera code.
  camera.up.set(0,1,0);
 }
 sync(origin:FloatingOrigin,visible:boolean):void{
  // A hidden parked mesh must not leave an invisible physical perimeter.
  // Occupied vehicles remain rendered, independent of camera-only detail policy.
  if(!this.pose){this.world.syncParked(null);this.mesh.visible=false;return;}
  const show=this.occupied||visible;
  this.world.syncParked(!this.occupied&&show?this.pose:null);
  const {geo,heading,pitch,roll}=this.pose;
  origin.ecefToLocal(geodeticToEcef(geo.latDeg,geo.lonDeg,geo.altMeters),this.mesh.position);
  setEnuQuaternion(geo.latDeg,geo.lonDeg,this.q);
  this.yaw.setFromAxisAngle(this.axis,-heading);
  this.tilt.setFromEuler(new THREE.Euler(pitch,0,roll,'YXZ'));
  this.mesh.quaternion.copy(this.q).multiply(this.yaw).multiply(this.tilt);
  this.mesh.visible=show;
 }
 telemetry(base:PlayerTelemetry):PlayerTelemetry{
  if(!this.pose||!this.occupied)return base;
  return {...base,geodetic:{...this.pose.geo},terrainElevationMeters:this.pose.geo.altMeters,altitudeAglMeters:0,speedMetersPerSec:Math.abs(this.state.speed),headingDeg:(this.pose.heading*180/Math.PI%360+360)%360,locomotion:'idle',vehicleMode:'dump_truck'};
 }
 showHud(visible:boolean):void{
  this.panel.style.display=visible?'block':'none';
  this.panel.dataset.vehicle=JSON.stringify({spawned:!!this.pose,driving:this.occupied,mass_kg:truckMass(this.state.loaded),speed_mps:this.state.speed,blocked:this.blocked,block_reason:this.blockReason,lat:this.pose?.geo.latDeg,lon:this.pose?.geo.lonDeg,door_lat:this.door?.latDeg,door_lon:this.door?.lonDeg,door_alt:this.door?.altMeters});
  this.panel.textContent=this.occupied?'DUMP TRUCK 6×4 | '+(Math.abs(this.state.speed)*3.6).toFixed(1)+' km/h | '+truckMass(this.state.loaded).toLocaleString()+' kg\n'+(this.state.speed<0?'R':'D'+this.state.gear)+' | '+Math.round(this.state.rpm)+' rpm'+(this.blocked?' | '+this.blockReason:'')+'\nW/S drive/reverse · A/D steer · Space brake · V hood/chase · L payload · G exit':this.pose?'Dump truck parked · G enter near cab · T respawn':'T spawn dump truck';
 }
 dispose():void{this.clear();this.mesh.dispose();this.panel.remove();}
}
