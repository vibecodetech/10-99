/**
 * File: tests/elevation-binary-contract.ts — legacy NARE format integrity.
 * Engineering fixture: original binary assets and invalid header mutations;
 * depends on narcoElevationGrid.ts, elevationBinaryCodec.mjs, node:fs/assert. Consumer validateGeometry.mjs.
 * WGS84 degrees, existing vertical datum metres. No asset mutation, IO writes,
 * survey or geoid conversion. Deterministic assertions fail on unsafe parsing.
 * Knowledge R45 register, world-reconstruction.md. Status local candidate.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {encodeElevationBinary} from '../scripts/narco/elevationBinaryCodec.mjs';
import {NarcoElevationGrid,parseNarcoElevationBinary} from '../src/world/narcoElevationGrid.ts';
const root='public/narco-world/regions/belize/';
const sampler=new NarcoElevationGrid();let valid=0,invalid=0;
for(const id of ['belize','belize_city'] as const){
 const bytes=fs.readFileSync(root+'elevation_'+id+'.bin');
 const buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer;
 const grid=parseNarcoElevationBinary(id,buffer);assert.ok(grid);valid++;
 if(id==='belize')sampler.setNationalGrid(grid);else sampler.setCityInsetGrid(grid);
 // Malformed header controls reproduce the previously accepted zero-size,
 // nonfinite and incompatible payloads without modifying the source asset.
 for(const edit of [(v:DataView)=>v.setUint32(4,2,true),(v:DataView)=>v.setUint32(8,0,true),
  (v:DataView)=>v.setUint32(12,1,true),(v:DataView)=>v.setUint32(8,0xffffffff,true),
  (v:DataView)=>v.setFloat32(16,NaN,true),(v:DataView)=>v.setFloat32(20,v.getFloat32(16,true),true),
  (v:DataView)=>v.setFloat32(24,Infinity,true),(v:DataView)=>v.setFloat32(28,-181,true),
  (v:DataView)=>v.setFloat32(32,0,true),(v:DataView)=>v.setFloat32(32,-.1,true),
  (v:DataView)=>v.setFloat32(32,NaN,true),(v:DataView)=>v.setFloat32(36,Infinity,true),
  (v:DataView)=>v.setFloat32(40,v.getFloat32(36,true)-1,true)]){
  const corrupt=buffer.slice(0);edit(new DataView(corrupt));assert.equal(parseNarcoElevationBinary(id,corrupt),null);invalid++;
 }
 assert.equal(parseNarcoElevationBinary(id,buffer.slice(0,-1)),null);invalid++;
 const trailing=new Uint8Array(buffer.byteLength+2);trailing.set(new Uint8Array(buffer));assert.equal(parseNarcoElevationBinary(id,trailing.buffer),null);invalid++;
}
assert.ok(sampler.sampleElevation(17.1568,-89.0683)!>90);assert.equal(sampler.sampleElevation(0,0),null);
for(const [lat,lon] of [[NaN,0],[0,NaN],[Infinity,0],[0,-Infinity]]){assert.throws(()=>sampler.sampleElevation(lat,lon),RangeError);assert.throws(()=>new NarcoElevationGrid().sampleElevation(lat,lon),RangeError);}
console.log('ELEVATION_BINARY_CONTRACT_PASS',JSON.stringify({valid,invalid,invalidQueries:8}));

// V2 round-trip includes real Earth extremes outside the legacy decimetre
// range; these are controlled source values, not claimed survey locations.
const bounds={minLat:17.123456789,maxLat:17.223456789,minLon:-89.123456789,maxLon:-89.023456789};
const samples=new Float32Array([-10984.125,8848.86,3276.9,-3791.989746]);
const encoded=encodeElevationBinary({width:2,height:2,bounds,samples});
const buffer=encoded.buffer.slice(encoded.byteOffset,encoded.byteOffset+encoded.byteLength) as ArrayBuffer;
const modern=parseNarcoElevationBinary('v2',buffer);assert.ok(modern);assert.deepEqual(modern.bounds,bounds);assert.deepEqual(modern.samples,samples);assert.equal(modern.metersPerUnit,1);
const full=new NarcoElevationGrid();full.setNationalGrid(modern);
for(const [i,lat,lon] of [[0,bounds.maxLat,bounds.minLon],[1,bounds.maxLat,bounds.maxLon],[2,bounds.minLat,bounds.minLon],[3,bounds.minLat,bounds.maxLon]])assert.equal(full.sampleElevation(lat,lon),samples[i]);
assert.ok(Math.abs(full.sampleElevation((bounds.minLat+bounds.maxLat)/2,(bounds.minLon+bounds.maxLon)/2)!-samples.reduce((a,b)=>a+b,0)/4)<1e-8);
for(const edit of [(v:DataView)=>v.setFloat32(64,NaN,true),(v:DataView)=>v.setFloat32(48,-999,true),(v:DataView)=>v.setUint32(4,99,true)]){const bad=buffer.slice(0);edit(new DataView(bad));assert.equal(parseNarcoElevationBinary('v2',bad),null);}
assert.throws(()=>encodeElevationBinary({width:2,height:2,bounds,samples:new Float32Array([1,2,3,NaN])}),RangeError);
assert.throws(()=>encodeElevationBinary({width:2,height:2,bounds,samples:new Float32Array([1,2,3])}),RangeError);
console.log('FULL_RANGE_ELEVATION_V2_PASS',JSON.stringify({samples:[...samples],bounds,cornerChecks:4,bilinear:1,negativeControls:5,bytes:encoded.byteLength}));
