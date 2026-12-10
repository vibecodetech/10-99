/**
 * File: tests/scene-input-routing.ts — scene keyboard ownership and cleanup.
 * L3 CPU integration of sceneInputBindings.ts with narrow instrumented consumers.
 * Depends on node assert, three, types.ts, hudController.ts (type), sceneInputBindings.ts.
 * Consumer: scripts/validateGeometry.mjs. No physics, DOM browser or GPU acceptance.
 * Event codes, degrees/metres passed unchanged; owns deterministic fake event targets.
 * Explicit failures propagate; globals and listeners restored. R93 register,
 * gameplay.md, quality-register.md, CHANGELOG.md. Candidate.
 */
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {bindSceneShortcuts} from '../src/planet/sceneInputBindings.ts';
import type {HudController} from '../src/ui/hudController.ts';
import type {AppMode} from '../src/types.ts';
class Element extends EventTarget{constructor(readonly tagName:string){super();}requestPointerLock(){calls.push('lock');}}
const calls:string[]=[],win=new EventTarget(),canvas=new Element('CANVAS');
const old=Object.fromEntries(['window','document','HTMLElement'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
let mode:AppMode='title',flight=false,driving=false,flying=false,map=false,drawer=false,travelPending=false,exitAllowed=false,detach:(()=>void)|undefined;
const geo={latDeg:17,lonDeg:-88,altMeters:2},rig=new THREE.Group();
const hud={fullMap:{isOpen:()=>map,isTravelPending:()=>travelPending},devDrawer:{isOpen:()=>drawer},triggerStartFromInputs:()=>calls.push('start'),showToast:()=>{},toggleDockCollapse:()=>calls.push('dock'),toggleLocationInfo:()=>calls.push('info')} as unknown as HudController;
try{
 // Instrument exact production routing without invoking unrelated game physics.
 for(const [key,value] of Object.entries({window:win,document:{pointerLockElement:null},HTMLElement:Element}))Object.defineProperty(globalThis,key,{configurable:true,writable:true,value});
 detach=bindSceneShortcuts(canvas as unknown as HTMLCanvasElement,{
  getAppMode:()=>mode,getHud:()=>hud,freeFlight:{isActive:()=>flight},
  character:{geodetic:geo,rig,togglePlayerFlight:()=>{calls.push('flight');return flying=!flying;},spawnAt:()=>{calls.push('spawn-player');},setEnabled:v=>{calls.push('enabled:'+v);},getPerspective:()=>'third-person',isPlayerFlying:()=>flying},
  truck:{isDriving:()=>driving,exit:()=>{calls.push('exit');if(!exitAllowed)return null;driving=false;return geo;},spawn:()=>{calls.push('spawn-truck');return 'spawn';},enter:()=>{calls.push('enter');return driving=true;},toggleLoad:()=>{calls.push('load');return 'load';},toggleCamera:()=>{calls.push('camera');}},
  localEnv:{interactDoor:()=>{calls.push('door');return 'door';}},closeFullMap:()=>{map=false;calls.push('close-map');},toggleFullMap:()=>{map=!map;calls.push('map');},closeDevDrawer:()=>{drawer=false;calls.push('close-drawer');},toggleDevDrawer:()=>{drawer=!drawer;calls.push('drawer');},setAppMode:m=>{mode=m;calls.push(m);}
 });
 const press=(code:string,repeat=false)=>win.dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{code,repeat}));
 const take=(expected:string[])=>{assert.deepEqual(calls.splice(0),expected);};
 press('KeyE');press('Enter');take(['start']);
 // Native title controls own Enter/Space and repeated shortcuts must not dispatch a second start.
 for(const tag of ['BUTTON','INPUT','SELECT','TEXTAREA']){
  const key=Object.assign(new Event('keydown',{cancelable:true}),{code:'Enter',repeat:false});
  Object.defineProperty(key,'target',{value:new Element(tag)});win.dispatchEvent(key);
 }
 press('Enter',true);take([]);mode='playing';
 // Held modal keys must not toggle ownership repeatedly; consumed DOM events stay consumed.
 press('KeyM');press('KeyM',true);assert.ok(map);take(['map']);press('Escape');press('Escape',true);assert.equal(mode,'playing');take(['close-map']);
 press('F2');press('F2',true);assert.ok(drawer);take(['drawer']);press('Escape');take(['close-drawer']);
 const consumed=Object.assign(new Event('keydown',{cancelable:true}),{code:'KeyM',repeat:false});consumed.preventDefault();win.dispatchEvent(consumed);take([]);
 press('KeyQ');press('KeyQ',true);press('KeyG');take(['flight']);press('KeyQ');press('KeyE');take(['flight','door']);
 // Flight and overlays retain exclusive ownership of character actions.
 flight=true;press('KeyQ');press('KeyE');press('KeyT');take([]);flight=false;
 press('KeyM');press('KeyE');press('F2');press('KeyG');press('Escape');take(['map','close-map','drawer','close-drawer']);
 // While a travel is pending no global shortcut may close the modal or switch mode.
 map=true;travelPending=true;press('Escape');press('F2');press('KeyM');press('KeyE');take([]);assert.ok(map);
 travelPending=false;press('Escape');take(['close-map']);
 press('KeyT');press('KeyG');press('KeyE');press('KeyL');press('KeyV');take(['spawn-truck','enter','enabled:false','load','camera']);assert.equal(rig.visible,false);
 press('KeyT');press('KeyG');take(['exit','exit']);exitAllowed=true;press('KeyG');take(['exit','spawn-player','enabled:true']);assert.equal(rig.visible,true);
 press('KeyH');press('KeyI');canvas.dispatchEvent(new Event('dblclick'));press('Escape');press('Escape');take(['dock','info','lock','paused','playing']);
 // Disposal must remove both listeners, not just disable one mode.
 detach();detach=undefined;press('KeyE');canvas.dispatchEvent(new Event('dblclick'));take([]);
 console.log('Scene input routing PASS: title, exclusive modes, truck safety, overlays, pause, pointer lock and cleanup');
}finally{detach?.();for(const [key,d] of Object.entries(old)){if(d)Object.defineProperty(globalThis,key,d);else Reflect.deleteProperty(globalThis,key);}}
