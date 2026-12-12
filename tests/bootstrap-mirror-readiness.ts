/**
 * File: tests/bootstrap-mirror-readiness.ts — verified bootstrap publication order.
 * Engineering regression; actual repository, artifact loaders, archived world
 * bytes and Web Crypto. Controlled fetch/IDB completion and image-load event
 * adapters isolate ordering; not browser storage, PNG decode, GPU or FPS timing.
 * Depends on node:assert/strict, node:fs, bootstrapMirrorBatch.ts, narcoWorldRepo.ts,
 * narcoIndexedDb.ts (record types). Consumer scripts/validateGeometry.mjs.
 * Units: write counts, ordering, bytes. No network; restore globals after test.
 * Failure propagates; verifies runtime ready before optional write, fallback
 * pointer last, failed/unverified candidates never advance it. KB R189 audit.
 * Status: candidate integration with injected platform adapters.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BootstrapMirrorBatch} from '../src/world/bootstrapMirrorBatch.ts';
import {narcoWorldRepo} from '../src/world/narcoWorldRepo.ts';
import type {NarcoStoreName,PersistedRecord} from '../src/world/narcoIndexedDb.ts';

function deferred<T>(){let resolve!:(value:T)=>void;const promise=new Promise<T>(r=>{resolve=r;});return {promise,resolve};}
let checks=0;
const check=(ok:unknown,label:string)=>{assert.ok(ok,label);checks++;};
// The single batch admits only a finite artifact inventory, preserving the old
// manifest on false/rejected writes and publishing it after all successes.
for(const outcome of ['success','false','throw'] as const){
 const tasks:(()=>Promise<void>)[]=[],calls:string[]=[];
 const batch=new BootstrapMirrorBatch(2,task=>tasks.push(task));
 const slow=deferred<boolean>();
 batch.stage(async()=>{calls.push('slow');return slow.promise;});
 batch.stage(async()=>{calls.push('other');if(outcome==='throw')throw Error('injected storage failure');return outcome!=='false';});
 assert.throws(()=>batch.stage(async()=>true),/staging unavailable/);checks++;
 batch.schedule(async()=>{calls.push('manifest');return true;});
 check(calls.length===0&&tasks.length===1,'deferred batch');
 assert.throws(()=>batch.schedule(async()=>true),/already dispatched/);checks++;
 const pending=tasks[0]();await Promise.resolve();await Promise.resolve();
 check(calls.includes('slow')&&calls.includes('other')&&!calls.includes('manifest'),'manifest waits for pending writes');
 slow.resolve(true);await pending;
 check(calls.includes('manifest')===(outcome==='success'),'manifest acceptance iff all artifact writes succeed');
}
// Never execute a rejected candidate's staged writes or a failed dispatch.
let unexpected=0;const rejected=new BootstrapMirrorBatch(1);rejected.stage(async()=>{unexpected++;return true;});
const failedDispatch=new BootstrapMirrorBatch(1,()=>{throw Error('injected dispatch failure');});failedDispatch.stage(async()=>{unexpected++;return true;});failedDispatch.schedule(async()=>{unexpected++;return true;});check(unexpected===0,'rejected/undispatched batch no writes');

const originalFetch=globalThis.fetch,originalImage=Object.getOwnPropertyDescriptor(globalThis,'Image');
const manifestBytes=readFileSync(new URL('../public/narco-world/manifest.json',import.meta.url));
const manifest=JSON.parse(manifestBytes.toString());
const reg=manifest.regions.find((r:{geographicalCoverage:{iso3:string}})=>r.geographicalCoverage.iso3==='BLZ');assert.ok(reg);
// This event adapter deliberately does not claim real image decoding. The actual
// raster bytes still pass the unmodified SHA-256 admission before Image creation.
class ImageLoadEventAdapter {onload:(()=>void)|null=null;onerror:(()=>void)|null=null;set src(_value:string){queueMicrotask(()=>this.onload?.());}}
Object.defineProperty(globalThis,'Image',{configurable:true,value:ImageLoadEventAdapter});
const createRepo=()=>Reflect.construct(narcoWorldRepo.constructor,[]) as typeof narcoWorldRepo;
try{
 const persisted=new Map<string,PersistedRecord>();
 for(const corrupt of [false,true]){
  let bytesRead=0,fetches=0;const writes:string[]=[],completed:string[]=[];
  const firstWrite=deferred<void>(),allowWrite=deferred<void>(),rootDone=deferred<void>(),allowRootRead=deferred<void>();
  const repo=createRepo();
  Reflect.set(repo,'idb',{
   get:async(_store:NarcoStoreName,key:string)=>{if(key==='root_manifest')await allowRootRead.promise;return null;},
   put:async(_store:NarcoStoreName,record:PersistedRecord)=>{
    writes.push(record.key);firstWrite.resolve();await allowWrite.promise;
    completed.push(record.key);if(!corrupt)persisted.set(record.key,record);if(record.key==='root_manifest')rootDone.resolve();return true;
   },
  });
  globalThis.fetch=async input=>{
   const url=String(input);assert.ok(url.startsWith('/narco-world/'));
   const source=readFileSync(new URL('../public'+url,import.meta.url));
   const content=corrupt&&url.endsWith(reg.artifacts.cityInsetElevation.file)?new Uint8Array([1,2,3]):new Uint8Array(source);
   bytesRead+=content.byteLength;fetches++;return new Response(content);
  };
  const start=performance.now();const ready=repo.init();
  // Manifest transport must start before the controlled offline read completes.
  const parallelManifestRead=fetches===1;allowRootRead.resolve();
  check(repo.init()===ready,'duplicate init shares one bootstrap');
  if(corrupt){
   // A bad DEM must reject admission, even if other verified loads are staged.
   allowWrite.resolve();await assert.rejects(ready,/checksum/);checks++;
   await new Promise(resolve=>setTimeout(resolve,100));
   check(!repo.getManifest()&&writes.length===0,'failed candidate has no runtime snapshot or optional writes');
   continue;
  }
  // Hold storage completion indefinitely until the first observable event.
  // Baseline resolves firstWrite before readiness; candidate resolves readiness first.
  const first=await Promise.race([ready.then(()=> 'ready'),firstWrite.promise.then(()=> 'write')]);
  const readyObservedMs=performance.now()-start;
  // Always release the barrier so the baseline negative control can terminate.
  allowWrite.resolve();await ready;await rootDone.promise;
  console.log(JSON.stringify({suite:'R189 bootstrap archived artifact control',first,fetches,bytesRead,firstEventMs:+readyObservedMs.toFixed(2),parallelManifestRead,writes:writes.length,completed:completed.length}));
  check(first==='ready','verified runtime readiness must precede optional browser writes');
  check(parallelManifestRead,'manifest transport overlaps offline fallback read');
  check(repo.getManifest()?.buildId===manifest.buildId&&repo.getBakedRaster('albedo')&&repo.getBakedRaster('relief'),'all required runtime artifacts accepted');
  check(fetches===7&&writes.length===7&&completed.at(-1)==='root_manifest','six artifact mirrors followed by accepted manifest');
 }
 // Re-open from the exact completed offline records. Transport failure must not
 // weaken verification or require re-fetching the six valid cached artifacts.
 const offline=createRepo(),offlineWrites:string[]=[],rootDone=deferred<void>();let attempts=0;
 Reflect.set(offline,'idb',{
  get:async(_store:NarcoStoreName,key:string)=>persisted.get(key)??null,
  put:async(_store:NarcoStoreName,record:PersistedRecord)=>{offlineWrites.push(record.key);rootDone.resolve();return true;},
 });
 globalThis.fetch=async input=>{attempts++;assert.equal(String(input),'/narco-world/manifest.json');throw Error('fixture offline');};
 await offline.init();
 check(offline.getManifest()?.buildId===manifest.buildId&&offlineWrites.length===0,'verified offline fallback is ready before pointer mirror');
 await rootDone.promise;
 check(attempts===1&&offlineWrites.join(',')==='root_manifest','cached artifacts reverified without transport or rewrite');
}finally{
 globalThis.fetch=originalFetch;
 if(originalImage)Object.defineProperty(globalThis,'Image',originalImage);else Reflect.deleteProperty(globalThis,'Image');
}
console.log(JSON.stringify({suite:'R189 bootstrap mirror readiness',checks,status:'PASS'}));
