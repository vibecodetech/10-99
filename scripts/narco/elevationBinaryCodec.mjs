/**
 * File: scripts/narco/elevationBinaryCodec.mjs — NARE v3 binary64 writer.
 * L2 pure construction codec; no acquisition, archive mutation, resampling or IO.
 * Depends on Node Buffer; consumed by elevationBaker.mjs and elevation-binary-contract.ts.
 * Public encodeElevationBinary. LE magic/version protocol octets, uint64 dimensions,
 * binary64 WGS84 bounds, stored extrema and metre samples. Never widen a Float32
 * input and label it newly authoritative. Reject malformed dimensions, bounds,
 * nonfinite values. Deterministic; allocation may fail explicitly on huge grids.
 * Reader: src/world/elevationBinary64.ts via narcoElevationGrid.ts; old readers
 * support only v1/v2. Source/datum accuracy remains separate. Tests R114 elevation
 * binary contract; knowledge native-terrain64.md, CHANGELOG.md. Implemented codec.
 */
const MAGIC=0x4e415245,HEADER_BYTES=72;
export function encodeElevationBinary(grid){
 const {width,height,bounds,samples}=grid;
 // Require genuinely binary64 input rather than silently promoting narrowed data.
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<2||height<2||
  !Number.isSafeInteger(width*height)||!(samples instanceof Float64Array)||samples.length!==width*height)
  throw RangeError('Invalid binary64 elevation grid dimensions or storage');
 const {minLat,maxLat,minLon,maxLon}=bounds;
 if(![minLat,maxLat,minLon,maxLon].every(Number.isFinite)||minLat< -90||maxLat>90||
  minLon< -180||maxLon>180||minLat>=maxLat||minLon>=maxLon)throw RangeError('Invalid elevation grid bounds');
 const size=HEADER_BYTES+samples.length*8;
 if(!Number.isSafeInteger(size))throw RangeError('Elevation payload exceeds exact byte extent');
 const buf=Buffer.alloc(size);
 // Retain the existing dispatch prefix; dimensions and physical fields use 64 bits.
 buf.writeUInt32LE(MAGIC,0);buf.writeUInt32LE(3,4);
 buf.writeBigUInt64LE(BigInt(width),8);buf.writeBigUInt64LE(BigInt(height),16);
 [minLat,maxLat,minLon,maxLon].forEach((v,i)=>buf.writeDoubleLE(v,24+i*8));
 let min=Infinity,max=-Infinity;
 // Compute extrema from exact encoded values. Nonfinite input never publishes.
 for(let i=0;i<samples.length;i++){
  const h=samples[i];if(!Number.isFinite(h))throw RangeError('Nonfinite elevation sample at '+i);
  min=Math.min(min,h);max=Math.max(max,h);buf.writeDoubleLE(h,HEADER_BYTES+i*8);
 }
 buf.writeDoubleLE(min,56);buf.writeDoubleLE(max,64);
 return buf;
}
