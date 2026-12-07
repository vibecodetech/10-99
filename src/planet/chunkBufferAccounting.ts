/**
 * File: src/planet/chunkBufferAccounting.ts — L3 physical chunk buffer collection.
 * Purpose: collect CPU backing identities of returned chunk-owned resources.
 * Responsibilities: owned geometry attributes, indices, morphs, interleaved
 * attributes, sign/diagnostic geometry and owned instance matrices/colors/morph data.
 * Non-responsibilities: shared manager geometry/materials, canvas textures, JS
 * object heap, GPU memory, renderer uploads, partial builder internals.
 * Dependencies: three, ./chunkGpuCandidate.ts. Consumer: narcoChunk3dManager.ts.
 * Exports collectChunkBuffers; returns unique backing stores (bytes measured by ledger).
 * Ownership matches chunkGpuResources.ts; no mutation, callbacks or IO. Capture
 * returned fixed-size typed arrays; unavailable GPU-only attributes are excluded.
 * Tests: tests/owned-buffer-ledger.ts, tests/chunk-replacement-transaction.ts.
 * Knowledge hierarchical-world-streaming.md; CHANGELOG R108 recovery.
 * Status: implemented locally, live GPU/heap acceptance not verified.
 */
import {InstancedMesh,type BufferGeometry,type BufferAttribute,type InterleavedBufferAttribute} from 'three';
import type {LoadedChunkGpu} from './chunkGpuCandidate.ts';
/** Collect each full allocation rather than the lengths of overlapping views. */
export function collectChunkBuffers(entry:Pick<LoadedChunkGpu,'group'|'geometries'|'signBatches'|'debugOverlays'>):Set<ArrayBufferLike>{
 const buffers=new Set<ArrayBufferLike>();
 const attribute=(a:BufferAttribute|InterleavedBufferAttribute|null|undefined)=>{
  if(a&&ArrayBuffer.isView(a.array))buffers.add(a.array.buffer);
 };
 const geometry=(g:BufferGeometry)=>{
  for(const a of Object.values(g.attributes))attribute(a);
  attribute(g.index);
  for(const list of Object.values(g.morphAttributes))for(const a of list??[])attribute(a);
 };
 // Include only the geometries that the chunk disposer is authorized to retire.
 for(const g of new Set([...entry.geometries,...entry.signBatches.map(s=>s.geometry),...(entry.debugOverlays?.geometries??[])]))geometry(g);
 // Instanced meshes own instance attributes, not their shared base geometry.
 entry.group.traverse(object=>{
  if(!(object instanceof InstancedMesh))return;
  attribute(object.instanceMatrix);attribute(object.instanceColor);
  const morph=object.morphTexture?.image.data;if(ArrayBuffer.isView(morph))buffers.add(morph.buffer);
 });
 return buffers;
}
