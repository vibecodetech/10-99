/**
 * File: tests/scene-flight-return.ts — async flight-to-actor handoff regression.
 * Tests actual restoreParkedActor and SpawnPreparation, with injected source lease,
 * construction, props and input state. No browser, source IO or pose relocation.
 * Depends on ../src/planet/{sceneFlightReturn,spawnPreparation}.ts,
 * ../src/geodesy/{floatingOrigin,wgs84}.ts, ../src/types.ts, node assert/fs.
 * Consumer scripts/validateGeometry.mjs. WGS84 degrees/ECEF metres, milliseconds.
 * Deterministic synchronization via explicit load-start and release barriers.
 * R103: stale authorization after await or prop restoration must not enable the
 * actor. R104: no construction until claim; props restore under the live lease.
 * Failures/cancellation must not enable the actor. Knowledge gameplay.md,
 * persistence.md, planetary-continuity.md; CHANGELOG R95. Candidate regression.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {restoreParkedActor} from '../src/planet/sceneFlightReturn.ts';
import {SpawnPreparation} from '../src/planet/spawnPreparation.ts';
import {FloatingOrigin} from '../src/geodesy/floatingOrigin.ts';
import {geodeticToEcef} from '../src/geodesy/wgs84.ts';
import type {GeodeticCoord} from '../src/types.ts';
const origin=new FloatingOrigin(),geo:GeodeticCoord={latDeg:17.4958,lonDeg:-88.1862,altMeters:1.4};
const parkedEcef=geodeticToEcef(geo.latDeg,geo.lonDeg,geo.altMeters),remoteEcef=geodeticToEcef(27,86,5000);
const calls:string[]=[];let active=true,enabled=false,enableOnReturn=true;
const gate=new SpawnPreparation(2000);
let resolveLoad:(value:boolean)=>void=()=>{},loadStarted:()=>void=()=>{};
let propsFail=false,retireOnRelease=false,retireOnProps=false;
const prepare=(lat:number,lon:number)=>{
 assert.equal(lat,geo.latDeg);assert.equal(lon,geo.lonDeg);
 const result=gate.prepare({ids:['required-chunk'],reserve:()=>{calls.push('reserve');return()=>{calls.push('release');};},
  load:()=>new Promise<boolean>(resolve=>{resolveLoad=resolve;calls.push('load');loadStarted();}),
  construct:()=>{assert.equal(active,true);assert.equal(enabled,false);calls.push('construct');},notify:()=>{}});
 // Simulate an already-queued consumer retirement at the await boundary.
 if(retireOnRelease)void result.then(()=>gate.cancel());
 return result;
};
const systems:Parameters<typeof restoreParkedActor>[0]={origin,prepare,
 flight:{isActive:()=>active,setActive:value=>{active=value;calls.push('flight:'+value);}},
 actor:{geodetic:geo,positionEcef:parkedEcef,setEnabled:value=>{assert.equal(active,false);assert.deepEqual(origin.originEcef,parkedEcef);enabled=value;calls.push('actor:'+value);}},
 restoreProps:()=>{assert.equal(active,true);assert.equal(enabled,false);calls.push('props');if(propsFail)throw Error('fixture parked props failed');if(retireOnProps)gate.cancel();},shouldEnableActor:()=>enableOnReturn};
const start=()=>{active=true;enabled=false;calls.length=0;origin.setOrigin(remoteEcef);const started=new Promise<void>(resolve=>{loadStarted=resolve;});const result=restoreParkedActor(systems);return {started,result};};
// Keep the player parked while required source records are loading.
let attempt=start();await attempt.started;assert.equal(active,true);assert.equal(enabled,false);assert.deepEqual(origin.originEcef,remoteEcef);
resolveLoad(true);assert.equal(await attempt.result,true);assert.deepEqual(calls,['reserve','load','construct','props','release','flight:false','actor:true']);assert.equal(enabled,true);
// A failed chunk and cancellation leave control with the developer camera.
attempt=start();await attempt.started;resolveLoad(false);assert.equal(await attempt.result,false);assert.equal(active,true);assert.equal(enabled,false);assert.ok(!calls.includes('construct'));assert.ok(!calls.includes('props'));
attempt=start();await attempt.started;gate.cancel();resolveLoad(true);assert.equal(await attempt.result,false);assert.equal(active,true);assert.equal(enabled,false);assert.ok(!calls.includes('construct'));
// Paused or modal return restores the physical world without enabling input.
enableOnReturn=false;attempt=start();await attempt.started;resolveLoad(true);assert.equal(await attempt.result,true);assert.equal(active,false);assert.equal(enabled,false);assert.equal(calls.at(-1),'actor:false');
// Failure in restoring parked physical props prevents actor publication.
propsFail=true;attempt=start();await attempt.started;resolveLoad(true);await assert.rejects(attempt.result,/parked props failed/);assert.equal(active,true);assert.equal(enabled,false);assert.deepEqual(origin.originEcef,remoteEcef);
// A queued retirement between preparation and handoff cannot restore props or control.
propsFail=false;retireOnRelease=true;attempt=start();await attempt.started;resolveLoad(true);
assert.equal(await attempt.result,false);assert.equal(active,true);assert.equal(enabled,false);assert.ok(!calls.includes('props'));assert.ok(!calls.includes('construct'));
// Synchronous prop restoration may itself retire the authorization. Preserve parked ownership.
retireOnRelease=false;retireOnProps=true;attempt=start();await attempt.started;resolveLoad(true);
assert.equal(await attempt.result,false);assert.equal(active,true);assert.equal(enabled,false);assert.deepEqual(origin.originEcef,remoteEcef);
// A parked pose altered while preparation was in flight must discard the lease without construction.
retireOnProps=false;attempt=start();await attempt.started;geo.altMeters+=1;resolveLoad(true);
assert.equal(await attempt.result,false);assert.equal(active,true);assert.equal(enabled,false);
assert.ok(!calls.includes('construct'));assert.equal(calls.filter(x=>x==='release').length,1);geo.altMeters-=1;
// The actual scene delegates the return rather than retaining the old immediate toggle.
const source=fs.readFileSync('src/planet/earthSceneScript.ts','utf8');const block=source.slice(source.indexOf('  private async setFreeFlightMode'),source.indexOf('  private async teleportDeveloper'));
assert.match(block,/await restoreParkedActor\(/);assert.ok(!block.includes('this.freeFlight.setActive(false)'));
// These source-wiring checks complement (not replace) the runtime coordinator fixture.
const flush=source.slice(source.indexOf('onFlushRamCache: () =>'),source.indexOf('onRequestLiveRefresh:'));
assert.match(flush,/spawnPreparation\.cancel\(\);[\s\S]*flushLayer3RamCache\(\)[\s\S]*flushChunkGpuCache\(\)/);
assert.match(source,/onXRSessionEnded\(\)[\s\S]*?if\(this\.appMode==='title'\)this\.spawnPreparation\.cancel\(\)/);
assert.match(source,/requestXrSession\([\s\S]*?\&\&this\.xrBridge\.isSessionActive\(\)\&\&this\.appMode==='title'/);
assert.match(source,/canConstruct:\(\)=>!this\.truck\.isDriving\(\)/);
console.log('Scene flight return PASS: success, unavailable chunk, cancellation, paused control, prop failure, reentrant authorization and scene wiring');
