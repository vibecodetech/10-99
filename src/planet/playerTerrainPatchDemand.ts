/**
 * File: src/planet/playerTerrainPatchDemand.ts — bounded native patch demand admission.
 * L3 candidate construction; owns detached input snapshots, not lifecycle, sampling,
 * geometry, collision, transport or persistent state. Depends on nativeTerrainPatch.ts
 * (NativePatchInput and MAX_NATIVE_PATCH_VERTICES); consumed by playerTerrainPatchReview.ts.
 * Public capturePlayerTerrainPatchDemand; WGS84 degrees, local east/south metres,
 * legacy diagnostic XYZ metres. Reads each indexed coordinate once; no caller iterator.
 * Deterministic for stable input, no I/O. Malformed extent, key, nonfinite/overflowing
 * values, chart offset or accessor error rejects before the controller mutates state.
 * Tests: tests/player-terrain-patch-review.ts (R70 admission controls); R70 register.
 * Status: experimental candidate input boundary, not live terrain authority.
 */
import {MAX_NATIVE_PATCH_VERTICES,type NativePatchInput} from './nativeTerrainPatch.ts';

/** Snapshot exactly the bounded length; reject implicit coercion and Float32 overflow. */
function capture(values:ArrayLike<number>,length:number,label:string):Float32Array{
 const result=new Float32Array(length);
 for(let i=0;i<length;i++){
  const value=values[i];
  if(typeof value!=='number'||!Number.isFinite(value))throw RangeError('Invalid player patch '+label);
  result[i]=value;
  if(!Number.isFinite(result[i]))throw RangeError('Player patch '+label+' exceeds Float32 extent');
 }
 return result;
}

/** Complete synchronous admission before superseding a current ready/active demand. */
export function capturePlayerTerrainPatchDemand(key:string,lat:number,lon:number,grid:ArrayLike<number>,legacyPositions:ArrayLike<number>):NativePatchInput{
 if(typeof key!=='string'||!key.trim())throw RangeError('Invalid player patch identity');
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)throw RangeError('Invalid player patch anchor');
 // Snapshot lengths once; Array.from would prioritize an untrusted iterator over
 // the bounded array-like contract and could read a different number of vertices.
 const length=grid.length,legacyLength=legacyPositions.length,count=length/2;
 if(!Number.isSafeInteger(length)||!Number.isInteger(count)||count<1||count>MAX_NATIVE_PATCH_VERTICES||legacyLength!==count*3)throw RangeError('Invalid player patch extent');
 const xz=capture(grid,length,'grid'),legacy=capture(legacyPositions,legacyLength,'legacy position');
 // Match LocalTerrainFrame's finite near-side 1000 m chart contract before admission.
 for(let i=0;i<count;i++){
  if(Math.hypot(xz[i*2],xz[i*2+1])>1000)throw RangeError('Player patch outside local terrain chart');
 }
 return {lat,lon,grid:xz,legacyPositions:legacy};
}
