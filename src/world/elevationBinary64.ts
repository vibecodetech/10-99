/**
 * File: src/world/elevationBinary64.ts — strict NARE v3 reader.
 * L2 read-only codec, owns parsed sample view/copy; no source fetch, datum
 * conversion, sampling, cache publication or source-accuracy claims.
 * Depends on narcoElevationGrid.ts type contract (erased import); consumer
 * parseNarcoElevationBinary. Physical fields binary64 degrees/metres; exact
 * uint64 lengths checked before Number conversion. LE independent of host.
 * No silent width narrowing, malformed/nonfinite/trailing data returns null.
 * Caller owns immutable buffer lifetime; no writes. Tests elevation-binary-contract.ts,
 * independent inventory tests/native/test_precision_inventory.py; docs native-terrain64.md.
 * Status: implemented for new NARE assets; legacy assets not regenerated.
 */
import type {ParsedElevationGrid} from './narcoElevationGrid.ts';

export const NARE64_HEADER_BYTES=72;
const MAGIC=0x4e415245;
// The fast path is a zero-copy aligned view only when native endian matches LE.
const LITTLE_ENDIAN=new Uint8Array(new Uint16Array([1]).buffer)[0]===1;

export function parseElevationBinary64(id:string,buffer:ArrayBuffer):ParsedElevationGrid|null {
  if(buffer.byteLength<NARE64_HEADER_BYTES)return null;
  const view=new DataView(buffer);
  if(view.getUint32(0,true)!==MAGIC||view.getUint32(4,true)!==3)return null;
  const w=view.getBigUint64(8,true),h=view.getBigUint64(16,true);
  // BigInt multiplication prevents size overflow before typed-array construction.
  if(w<2n||h<2n||w*h*8n+BigInt(NARE64_HEADER_BYTES)!==BigInt(buffer.byteLength))return null;
  const width=Number(w),height=Number(h);
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||!Number.isSafeInteger(width*height))return null;
  const minLat=view.getFloat64(24,true),maxLat=view.getFloat64(32,true);
  const minLon=view.getFloat64(40,true),maxLon=view.getFloat64(48,true);
  const minElev=view.getFloat64(56,true),maxElev=view.getFloat64(64,true);
  if(![minLat,maxLat,minLon,maxLon,minElev,maxElev].every(Number.isFinite)||
    minLat< -90||maxLat>90||minLon< -180||maxLon>180||minLat>=maxLat||minLon>=maxLon||minElev>maxElev)return null;
  const samples=LITTLE_ENDIAN?new Float64Array(buffer,NARE64_HEADER_BYTES,width*height):new Float64Array(width*height);
  let min=Infinity,max=-Infinity;
  // Validate every node before the caller can publish a replacement grid.
  for(let i=0;i<samples.length;i++){
    const value=LITTLE_ENDIAN?samples[i]:view.getFloat64(NARE64_HEADER_BYTES+i*8,true);
    if(!Number.isFinite(value))return null;
    if(!LITTLE_ENDIAN)samples[i]=value;
    min=Math.min(min,value);max=Math.max(max,value);
  }
  if(min!==minElev||max!==maxElev)return null;
  return {id,version:3,width,height,bounds:{minLat,maxLat,minLon,maxLon},metersPerUnit:1,minElev,maxElev,samples,byteLength:buffer.byteLength};
}
