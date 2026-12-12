/**
 * NARCO System B — Layer 2 Artifact Loader & IndexedDB Mirror Helpers
 *
 * Purpose:
 *   Loads immutable same-origin NARCO Layer 2 artifacts (JSON manifests, binary
 *   elevation grids, baked PNG rasters) with IndexedDB read-through caching,
 *   full-region hydration, and SHA-256 integrity validation.
 * Responsibilities:
 *   - Fetch same-origin `/narco-world/` artifacts only when IndexedDB lacks the
 *     current `buildId`.
 *   - Hydrate all Belize chunks into IndexedDB (`narco_world_repo_v1`).
 *   - Validate sampled persisted chunk checksums against the manifest.
 * Dependencies:
 *   - `./narcoIndexedDb.ts`, `./worldRegistryTypes.ts`, artifactIntegrity.ts.
 * R189: bootstrapMirrorBatch.ts supplies staged optional artifact writes; verified
 * loads return without waiting for those writes. Consumer narcoWorldRepo.ts.
 * Tests bootstrap-mirror-readiness.ts; KB r189-bootstrap-mirror-audit.md.
 * Invariants:
 *   - Same-origin `/narco-world/` URLs only; zero external geographical hosts.
 * Limitations:
 *   - Browser Web Crypto SHA-256 verification runs in secure contexts.
 */

import type {StageBootstrapMirror} from './bootstrapMirrorBatch.ts';
import {verifyBytes, verifyJsonPayload} from './artifactIntegrity.ts';
import {NarcoIndexedDb, sha256HexBrowser} from './narcoIndexedDb.ts';
import type {
  NarcoChunkData,
  NarcoRegionRegistryEntry,
  NarcoWorldManifest,
} from './worldRegistryTypes.ts';

export interface IntegrityReport {
  manifestValid: boolean;
  buildId: string;
  elevationLoaded: boolean;
  rastersLoaded: boolean;
  verifiedChunks: number;
  mismatchedChunks: number;
  notes: string;
}

export async function loadCachedJson<T>(
  idb: NarcoIndexedDb,
  store: 'manifests' | 'search_index',
  key: string,
  url: string,
  buildId: string,
  sha256: string,
  stageMirror: StageBootstrapMirror
): Promise<T | null> {
  const cached = await idb.get<T>(store, key) ?? await idb.get<T>(store, key.replace(buildId + ':', ''));
  if (cached && cached.buildId === buildId && cached.sha256 === sha256 && cached.payload && await verifyJsonPayload(cached.payload, sha256)) return cached.payload;
  const res = await fetch(url);
  if (!res.ok) return null;
  const text = await res.text();
  const bytes=new TextEncoder().encode(text);
  if (!await verifyBytes(bytes.buffer, sha256)) throw new Error('Artifact checksum unavailable or mismatched: ' + url);
  const payload = JSON.parse(text) as T;
  const byteSize=bytes.byteLength;
  // Verified content is ready; defer the optional local mirror until publication.
  stageMirror(()=>idb.put(store, {
    key,
    buildId,
    sha256,
    byteSize,
    storedAt: Date.now(),
    payload,
  }));
  return payload;
}

export async function loadCachedBinary(
  idb: NarcoIndexedDb,
  key: string,
  url: string,
  buildId: string,
  sha256: string,
  stageMirror: StageBootstrapMirror
): Promise<ArrayBuffer | null> {
  const cached = await idb.get<ArrayBuffer>('elevation_grids', key) ?? await idb.get<ArrayBuffer>('elevation_grids', key.replace(buildId + ':', ''));
  if (cached && cached.buildId === buildId && cached.sha256 === sha256 && cached.payload instanceof ArrayBuffer && await verifyBytes(cached.payload, sha256)) {
    return cached.payload;
  }
  const res = await fetch(url);
  if (!res.ok) return null;
  const buf = await res.arrayBuffer();
  if (!await verifyBytes(buf, sha256)) throw new Error('Artifact checksum unavailable or mismatched: ' + url);
  // Keep checksum admission synchronous with readiness, not browser disk writes.
  stageMirror(()=>idb.put('elevation_grids', {
    key,
    buildId,
    sha256,
    byteSize: buf.byteLength,
    storedAt: Date.now(),
    payload: buf,
  }));
  return buf;
}

export async function loadCachedRaster(
  idb: NarcoIndexedDb,
  key: string,
  url: string,
  buildId: string,
  sha256: string,
  stageMirror: StageBootstrapMirror
): Promise<HTMLImageElement | null> {
  let blob: Blob | null = null;
  const cached = await idb.get<Blob>('baked_rasters', key) ?? await idb.get<Blob>('baked_rasters', key.replace(buildId + ':', ''));
  if (cached && cached.buildId === buildId && cached.sha256 === sha256 && cached.payload instanceof Blob && await verifyBytes(await cached.payload.arrayBuffer(), sha256)) {
    blob = cached.payload;
  } else {
    const res = await fetch(url);
    if (res.ok) {
      blob = await res.blob();
      if (!await verifyBytes(await blob.arrayBuffer(), sha256)) throw new Error('Artifact checksum unavailable or mismatched: ' + url);
      // Capture this verified immutable blob before asynchronous decode.
      const verifiedBlob=blob;
      stageMirror(()=>idb.put('baked_rasters', {
        key,
        buildId,
        sha256,
        byteSize: verifiedBlob.size,
        storedAt: Date.now(),
        payload: verifiedBlob,
      }));
    }
  }
  if (!blob) return null;
  return new Promise((resolve) => {
    const objUrl = URL.createObjectURL(blob!);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      resolve(null);
    };
    img.src = objUrl;
  });
}

export async function hydrateRegionChunksToIdb(
  idb: NarcoIndexedDb,
  manifest: NarcoWorldManifest,
  region: NarcoRegionRegistryEntry,
  onProgress?: (done: number, total: number) => void
): Promise<{hydrated: number; total: number}> {
  const ids = Object.keys(region.chunks);
  let done = 0;
  const packGroups = new Map<string, string[]>();
  const looseIds: string[] = [];
  for (const id of ids) {
    const pack = region.chunks[id]?.pack;
    if (pack) {
      if (!packGroups.has(pack)) packGroups.set(pack, []);
      packGroups.get(pack)!.push(id);
    } else {
      looseIds.push(id);
    }
  }
  for (const [packId, chunkIds] of packGroups) {
    const missing: string[] = [];
    for (const id of chunkIds) {
      const existing = await idb.get<NarcoChunkData>('baseline_chunks', id);
      if (!existing || existing.buildId !== manifest.buildId || existing.sha256 !== region.chunks[id].sha256 || existing.payload?.id !== id || !await verifyJsonPayload(existing.payload, region.chunks[id].sha256)) missing.push(id);
      else done++;
    }
    if (missing.length > 0) {
      const res = await fetch(`${region.artifacts.basePath}chunk_packs/${packId}.json`);
      if (res.ok) {
        const pack = (await res.json()) as Record<string, NarcoChunkData>;
        for (const id of missing) {
          const payload = pack[id];
          if (payload?.id === id && await verifyJsonPayload(payload, region.chunks[id].sha256)) {
            await idb.put('baseline_chunks', {
              key: id,
              buildId: manifest.buildId,
              sha256: region.chunks[id].sha256,
              byteSize: region.chunks[id].bytes,
              storedAt: Date.now(),
              payload,
            });
            done++;
          }
        }
      }
    }
    onProgress?.(done, ids.length);
  }
  for (let i = 0; i < looseIds.length; i += 8) {
    await Promise.all(
      looseIds.slice(i, i + 8).map(async (id) => {
        const existing = await idb.get<NarcoChunkData>('baseline_chunks', id);
        if (!existing || existing.buildId !== manifest.buildId || existing.sha256 !== region.chunks[id].sha256 || existing.payload?.id !== id || !await verifyJsonPayload(existing.payload, region.chunks[id].sha256)) {
          const res = await fetch(`${region.artifacts.basePath}chunks/${id}.json`);
          if (res.ok) {
            const text = await res.text();
            const payload = JSON.parse(text) as NarcoChunkData;
            if (payload.id === id && await verifyJsonPayload(payload, region.chunks[id].sha256)) {
              await idb.put('baseline_chunks', {key:id, buildId:manifest.buildId, sha256:region.chunks[id].sha256, byteSize:text.length, storedAt:Date.now(), payload});
              done++;
            }
          }
        } else done++;
      })
    );
    onProgress?.(done, ids.length);
  }
  return {hydrated: done, total: ids.length};
}

export async function verifySampledChunksInIdb(
  idb: NarcoIndexedDb,
  region: NarcoRegionRegistryEntry,
  chunkIds: readonly string[]
): Promise<{verifiedChunks: number; mismatchedChunks: number}> {
  let verifiedChunks = 0;
  let mismatchedChunks = 0;
  for (const id of chunkIds.slice(0, 6)) {
    const rec = await idb.get<NarcoChunkData>('baseline_chunks', id);
    const expected = region.chunks[id]?.sha256;
    if (rec?.payload && expected) {
      const bytes = new TextEncoder().encode(JSON.stringify(rec.payload));
      const actual = await sha256HexBrowser(bytes.buffer);
      if (actual === expected) verifiedChunks++;
      else mismatchedChunks++;
    }
  }
  return {verifiedChunks, mismatchedChunks};
}
