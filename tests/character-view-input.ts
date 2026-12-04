/**
 * File: tests/character-view-input.ts — controller camera/input extraction regression.
 * L3 CPU integration using real CharacterController, FloatingOrigin and Three camera;
 * synthetic DOM EventTargets replace browser globals, not the production listeners.
 * Depends on characterController.ts, characterCamera.ts, characterInput.ts,
 * GeospatialPipeline, geodesy/wgs84.ts, floatingOrigin.ts, types.ts, three, assert.
 * Consumer: scripts/validateGeometry.mjs. No browser/GPU/terrain survey acceptance.
 * Units: ENU/ECEF metres, radians, fixed-step seconds. Restores globals and rig.
 * Fixed event/step order, explicit assertion failure. R90 register, gameplay.md,
 * planetary-continuity.md, quality-register.md and CHANGELOG.md. Candidate.
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CharacterController} from '../src/character/characterController.ts';
import {GeospatialPipeline} from '../src/geospatial/geospatialPipeline.ts';
import {FloatingOrigin} from '../src/geodesy/floatingOrigin.ts';
import {ecefToGeodetic,geodeticToEcef} from '../src/geodesy/wgs84.ts';
import type {TerrainSample} from '../src/types.ts';
class FakeElement extends EventTarget{constructor(readonly tagName:string){super();}}
const canvas=new FakeElement('CANVAS'),win=new EventTarget(),doc:{pointerLockElement:FakeElement|null}={pointerLockElement:null};
const old=Object.fromEntries(['window','document','HTMLElement'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
let detach:(()=>void)|undefined,player:CharacterController|undefined;
try{
 // Preserve and restore process-global DOM substitutes, including absent keys.
 for(const [key,value] of Object.entries({window:win,document:doc,HTMLElement:FakeElement}))Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
 const fire=(target:EventTarget,type:string,props:Record<string,unknown>={})=>target.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),props));
 const pipe=new GeospatialPipeline();let terrain:TerrainSample={elevationMeters:2,isLand:true,landMask:1,biome:'urban_coastal',colorR:.2,colorG:.3,colorB:.4,temperatureC:0,moisture:0,vegetationDensity:0,provenance:'procedural-detail'};
 pipe.sampleTerrain=()=>terrain;pipe.sampleElevation=()=>terrain.elevationMeters;
 player=new CharacterController(pipe);const p=player,origin=new FloatingOrigin(),camera=new THREE.PerspectiveCamera(62);origin.setOrigin(p.positionEcef);p.setEnabled(true);
 detach=p.bindInputEvents(canvas as unknown as HTMLElement);
 const trace:unknown[]=[],capture=(label:string)=>trace.push({label,telemetry:p.getTelemetry(),position:camera.position.toArray(),quaternion:camera.quaternion.toArray(),fov:camera.fov});
 const tick=(count:number)=>{for(let i=0;i<count;i++)p.update(1/60,origin,camera,true);};
 tick(1);capture('initial');
 // Pointer-lock look sensitivity and perspective repeat behavior.
 const before=p.getTelemetry().headingDeg;doc.pointerLockElement=canvas;fire(win,'mousemove',{movementX:30,movementY:12});tick(1);
 const change=(p.getTelemetry().headingDeg-before+360)%360;assert.ok(Math.abs(change-.072*180/Math.PI)<1e-8);capture('pointer-lock');
 fire(win,'keydown',{code:'KeyV',repeat:false});fire(win,'keydown',{code:'KeyV',repeat:true});assert.equal(p.getPerspective(),'first-person');tick(1);capture('first-person');
 fire(win,'keyup',{code:'KeyV'});fire(win,'keydown',{code:'KeyV',repeat:false});assert.equal(p.getPerspective(),'third-person');tick(1);capture('third-person');
 // Actual held-key locomotion, blur release and eventual zero speed.
 fire(win,'keydown',{code:'KeyW',repeat:false});tick(45);assert.ok(p.getTelemetry().speedMetersPerSec>1);capture('moving');
 fire(win,'blur');tick(90);assert.ok(p.getTelemetry().speedMetersPerSec<.02);capture('blurred');
 // Drag and zoom exercise the detached ownership without changing input policy.
 doc.pointerLockElement=null;fire(canvas,'mousedown',{button:0,clientX:100,clientY:100});fire(win,'mousemove',{clientX:120,clientY:110});fire(win,'mouseup');fire(canvas,'wheel',{deltaY:400});tick(60);capture('drag-zoom');
 // A floating-origin rebase must preserve camera ECEF position once cached
 // coordinates and rig are shifted. Exact ECEF comparison, not local coordinates.
 const oldCam=origin.localToEcef(camera.position);const oldOrigin={...origin.originEcef};
 const nextOrigin=geodeticToEcef(p.geodetic.latDeg+.0001,p.geodetic.lonDeg+.0001,p.geodetic.altMeters);
 origin.setOrigin(nextOrigin);p.shiftLocalCamera(oldOrigin.x-nextOrigin.x,oldOrigin.y-nextOrigin.y,oldOrigin.z-nextOrigin.z);
 // `FloatingOrigin` local axes are ECEF translation only; update body position.
 origin.ecefToLocal(p.positionEcef,p.rig.position);p.updateCamera(0,origin,camera);
 const newCam=origin.localToEcef(camera.position);assert.ok(Math.hypot(oldCam.x-newCam.x,oldCam.y-newCam.y,oldCam.z-newCam.z)<1e-6);capture('rebased');
 // Disposed listeners must no longer mutate the player's perspective or heading.
 detach();detach=undefined;const oldPerspective=p.getPerspective(),oldHeading=p.getTelemetry().headingDeg;fire(win,'keydown',{code:'KeyV',repeat:false});fire(win,'mousemove',{movementX:99,movementY:99});assert.equal(p.getPerspective(),oldPerspective);assert.equal(p.getTelemetry().headingDeg,oldHeading);
 console.log(JSON.stringify({status:'PASS',trace}));
}finally{
 detach?.();player?.dispose();
 for(const [key,descriptor] of Object.entries(old)){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else Reflect.deleteProperty(globalThis,key);}
}
