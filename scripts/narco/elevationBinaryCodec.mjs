/**
 * File: scripts/narco/elevationBinaryCodec.mjs — lossless Float32 terrain-grid writer.
 * Purpose: persist sampled elevations without legacy Int16 saturation.
 * L2 construction only; pure encoder, no acquisition, archive mutation or IO.
 * Depends on Node Buffer; consumed by elevationBaker.mjs and tests/elevation-binary-contract.ts.
 * Public encodeElevationBinary; NARE v2, 64-byte LE header, Float32 metre payload,
 * Float64 WGS84 extent, Float32 source extrema. Preserve finite samples exactly.
 * No vertical-datum conversion or source-resolution claim. Reject inconsistent
 * dimensions, invalid geographic bounds and nonfinite samples. Deterministic.
 * Reader: src/world/narcoElevationGrid.ts supports v1 and v2. Knowledge R45 Master
 * Register, world-reconstruction.md; CHANGELOG.md. Status R45 candidate.
 */
const MAGIC=0x4e415245,HEADER_BYTES=64;
export function encodeElevationBinary(grid){
 const {width,height,bounds,samples}=grid;
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<2||height<2||
  !Number.isSafeInteger(width*height)||!(samples instanceof Float32Array)||samples.length!==width*height)
  throw RangeError('Invalid elevation grid dimensions');
 const {minLat,maxLat,minLon,maxLon}=bounds;
 if(![minLat,maxLat,minLon,maxLon].every(Number.isFinite)||minLat< -90||maxLat>90||
  minLon< -180||maxLon>180||minLat>=maxLat||minLon>=maxLon)throw RangeError('Invalid elevation grid bounds');
 const buf=Buffer.alloc(HEADER_BYTES+samples.length*4);
 buf.writeUInt32LE(MAGIC,0);buf.writeUInt32LE(2,4);buf.writeUInt32LE(width,8);buf.writeUInt32LE(height,12);
 [minLat,maxLat,minLon,maxLon].forEach((v,i)=>buf.writeDoubleLE(v,16+i*8));
 let min=Infinity,max=-Infinity;
 // Source extrema must reflect the actual encoded samples, not unchecked metadata.
 for(let i=0;i<samples.length;i++){
  const h=samples[i];if(!Number.isFinite(h))throw RangeError('Nonfinite elevation sample at '+i);
  min=Math.min(min,h);max=Math.max(max,h);buf.writeFloatLE(h,HEADER_BYTES+i*4);
 }
 buf.writeFloatLE(min,48);buf.writeFloatLE(max,52);
 // Reserved extension words are zero. V2 payload is already in metres.
 return buf;
}
