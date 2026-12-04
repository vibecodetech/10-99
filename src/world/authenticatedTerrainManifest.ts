/**
 * File: src/world/authenticatedTerrainManifest.ts — authenticated byte range descriptor.
 * L2/L3 boundary; owns trusted manifest snapshot, schema and digest validation only.
 * Depends on Web Crypto, TextDecoder; consumers authenticatedTerrainRange.ts, terrainAssetCatalogue.ts (SHA helper),
 * scripts/verifyTerrainReleaseStage.mjs (descriptor verification); httpAuthenticatedTerrainRange.ts imports type.
 * Producer scripts/narco/buildTerrainRangeManifest.py; tests/authenticated-terrain-range.ts.
 * Public TerrainRangeManifest, verifyTerrainRangeManifest, sha256Hex.
 * Bytes, SHA-256 lowercase hex; chunk offsets refer to unchanged immutable pack.
 * Trust anchor is separately reviewed expected manifest SHA-256, not transport metadata.
 * packSha256 identifies source; offline producer verifies full pack, runtime checks chunks.
 * Reject malformed extents, counts, digests and unsupported versions. No fetch or cache.
 * Deterministic; copies descriptor before asynchronous hashing; max manifest 1 MiB.
 * Knowledge world-reconstruction.md, R59 register, CHANGELOG.md. Experimental.
 */
export interface TerrainRangeManifest {
 readonly version:1;
 readonly size:number;
 readonly chunkBytes:number;
 readonly packSha256:string;
 readonly chunks:readonly string[];
}
const validHash=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const invalid=(reason:string):never=>{throw new RangeError('Terrain range manifest: '+reason);};
export async function sha256Hex(bytes:ArrayBuffer):Promise<string>{
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
}
/** Verify exactly the serialized descriptor that supplies range boundaries and hashes. */
export async function verifyTerrainRangeManifest(input:ArrayBuffer,expectedSha256:string):Promise<TerrainRangeManifest>{
 if(!(input instanceof ArrayBuffer)||input.byteLength<1||input.byteLength>1024*1024||!validHash(expectedSha256))return invalid('invalid descriptor or trust anchor');
 const snapshot=new Uint8Array(input.byteLength);snapshot.set(new Uint8Array(input));
 if(await sha256Hex(snapshot.buffer)!==expectedSha256)return invalid('descriptor checksum mismatch');
 let value:TerrainRangeManifest;
 try{value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(snapshot));}catch{return invalid('invalid descriptor JSON');}
 // Fixed-size chunks keep verification independent of transport range boundaries.
 if(!value||value.version!==1||!Number.isSafeInteger(value.size)||value.size<1||value.size>512*1024*1024||
 !Number.isSafeInteger(value.chunkBytes)||value.chunkBytes<65536||value.chunkBytes>1048576||
 (value.chunkBytes&(value.chunkBytes-1))!==0||!validHash(value.packSha256)||!Array.isArray(value.chunks)||
 value.chunks.length!==Math.ceil(value.size/value.chunkBytes)||!value.chunks.every(validHash))return invalid('unsupported range contract');
 return Object.freeze({version:1,size:value.size,chunkBytes:value.chunkBytes,packSha256:value.packSha256,chunks:Object.freeze([...value.chunks])});
}
