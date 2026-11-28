/**
 * File: src/world/deferredChunkMirror.ts — optional verified L2 mirror scheduling.
 * Layer L3/L2 boundary; owns deferred task, not verification, RAM or IndexedDB.
 * Public deferChunkMirror; injected current/write/warn callbacks. No world mutation
 * except supplied write. A stale generation cannot start a write; already started
 * immutable L2 writes may finish after L3 flush. Failure never rejects RAM loading.
 * Consumer narcoWorldRepo.ts; tests/deferred-chunk-mirror.ts.
 * Knowledge persistence.md; CHANGELOG.md v0.1.21-alpha. Browser validation pending.
 */
export function deferChunkMirror(current:()=>boolean,write:()=>Promise<boolean>,warn:()=>void):void{
 // A task boundary lets verified RAM publication settle before serialization/IDB.
 setTimeout(()=>{
  if(!current())return;
  void Promise.resolve().then(write).then(ok=>{if(!ok)warn();},()=>warn());
 },0);
}
