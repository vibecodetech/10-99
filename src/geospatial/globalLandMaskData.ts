/**
 * File: src/geospatial/globalLandMaskData.ts — L2 payload admission.
 * Owns decoded binary64 degrees and uint32 CSR index; no external IO, rendering,
 * acquisition or height synthesis. Depends on generated/globalLandMaskManifest.ts
 * and globalLandMaskQuery.ts type; consumer globalLandMask.ts. Deterministic.
 * Rejects malformed lengths, coordinates, offsets and references explicitly.
 * Tests: global-land-mask.ts, global-land-mask-source.mjs; KB r178-orbit-audit.md.
 * R178 implemented, browser performance unverified.
 */
import {GLOBAL_LAND_MASK_PAYLOAD as p} from './generated/globalLandMaskManifest.ts';
import type {GlobalLandMaskIndex} from './globalLandMaskQuery.ts';

/** Decode bounded chunks without assuming the host's byte order. */
function decode(parts:readonly string[],count:number,width:4|8):Float64Array|Uint32Array{
  const out=width===8?new Float64Array(count):new Uint32Array(count);
  let at=0;
  for(const part of parts){
    const bytes=atob(part);
    if(bytes.length%width!==0||at+bytes.length/width>count)throw new Error('Invalid land mask payload size');
    const buffer=new Uint8Array(bytes.length);
    for(let j=0;j<bytes.length;j++)buffer[j]=bytes.charCodeAt(j);
    const view=new DataView(buffer.buffer);
    for(let j=0;j<buffer.length;j+=width)out[at++]=width===8?view.getFloat64(j,true):view.getUint32(j,true);
  }
  if(at!==count)throw new Error('Incomplete land mask payload');
  return out;
}

/** Admit the project-controlled index before any query can use it. */
export function decodeGlobalLandMask():GlobalLandMaskIndex{
  const vertices=decode(p.vertices,p.verticesCount,8) as Float64Array;
  const offsets=decode(p.offsets,p.offsetsCount,4) as Uint32Array;
  const edges=decode(p.edges,p.edgesCount,4) as Uint32Array;
  if(vertices.length%2||offsets.length!==16201||p.inside.length!==16200||!/^[01]+$/.test(p.inside)||offsets[0]!==0||offsets.at(-1)!==edges.length)throw new Error('Invalid land mask index');
  for(let i=0;i<vertices.length;i+=2)if(!Number.isFinite(vertices[i])||!Number.isFinite(vertices[i+1])||Math.abs(vertices[i])>180||Math.abs(vertices[i+1])>90)throw new Error('Invalid land mask vertex');
  for(let i=1;i<offsets.length;i++)if(offsets[i]<offsets[i-1])throw new Error('Invalid land mask offsets');
  for(const edge of edges)if(edge*2+3>=vertices.length)throw new Error('Invalid land mask edge');
  return {vertices,offsets,edges,inside:p.inside};
}
