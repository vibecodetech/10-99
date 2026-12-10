/**
 * File: scripts/narco/sourceArchiveSnapshot.mjs — immutable source byte archive.
 * Layer L1. Owns content-addressed object creation and index verification;
 * no network, source classification, provider permissions or world generation.
 * Depends on node:fs/path/crypto, sourceArchivePath.mjs and catalogueArtifactBytes.mjs.
 * Consumers sourceArchive.mjs, importNativeBelizeSource.mjs, validateNativeSourceCatalogue.mjs;
 * tests/terrain-source-detail.mjs. Bytes, SHA-256, relative filesystem paths.
 * Existing objects/legacy files are never overwritten or deleted. Write
 * new objects atomically using a temporary file plus exclusive hard link.
 * An invalid/missing indexed snapshot, unsafe path or corrupt object fails
 * explicitly. Deterministic object IDs; temporary names are not persisted.
 * R149: shared descriptor-bound bounded hash-only admission; returned paths are not leases.
 * Tests source-archive-admission.mjs; knowledge world-reconstruction.md, r149-source-archive-audit.md.
 * Status: staged, no version change.
 */
import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {archivePath} from './sourceArchivePath.mjs';
import {verifyArtifactFile} from './catalogueArtifactBytes.mjs';
// Preserve the existing public path contract while avoiding a dependency cycle.
export {archivePath} from './sourceArchivePath.mjs';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

/** Verify both recorded bytes and source identity; never silently adopt a
 * damaged or unknown file as if it were a verified acquisition. */
export function verifySourceSnapshot(root, entry, expectedUrl) {
  if (!entry||entry.sourceUrl!==expectedUrl||!/^\d{4}-\d{2}-\d{2}T/.test(entry.acquiredAt??'')||!Number.isFinite(Date.parse(entry.acquiredAt))||!/^[a-f0-9]{64}$/.test(entry.sha256??'')||!Number.isSafeInteger(entry.byteSize)||entry.byteSize<=0) throw new Error('Invalid indexed source snapshot '+expectedUrl);
  // Hash the same admitted regular descriptor in fixed-size blocks; never
  // reopen a previously statted pathname or buffer an entire national PBF.
  return verifyArtifactFile(root,{file:entry.relPath,bytes:entry.byteSize,sha256:entry.sha256});
}

/** Preserve a new byte revision, or reuse the identical content object. */
export function storeSourceSnapshot(root, bytes, extension) {
  if (!Buffer.isBuffer(bytes)||bytes.length===0||!['.osm.pbf','.png'].includes(extension)) throw new Error('Invalid source snapshot bytes or format');
  const sha256=hash(bytes),relPath=`objects/${sha256.slice(0,2)}/${sha256}${extension}`;
  const filePath=archivePath(root,relPath);
  fs.mkdirSync(path.dirname(filePath),{recursive:true});
  if (!fs.existsSync(filePath)) {
    const temp=path.join(path.dirname(filePath),'.source-'+randomUUID()+'.tmp');
    try {
      fs.writeFileSync(temp,bytes,{flag:'wx'});
      // link is an exclusive atomic publication; another writer may win.
      try{fs.linkSync(temp,filePath);}catch(error){if(error.code!=='EEXIST')throw error;}
    }finally{if(fs.existsSync(temp))fs.unlinkSync(temp);}
  }
  // Verify the actual winning object after exclusive publication, including reuse.
  verifyArtifactFile(root,{file:relPath,bytes:bytes.length,sha256});
  return {filePath,relPath,sha256,byteSize:bytes.length};
}

/** Preserve previous metadata when current identity changes. Same bytes
 * retain their original acquisition metadata, even after a refresh. */
export function recordSourceRevision(index,key,entry) {
  const previous=index.entries[key];
  if (previous&&previous.sha256===entry.sha256&&previous.sourceUrl===entry.sourceUrl) return previous;
  if (previous) {
    index.history??={};
    index.history[key]??=[];
    index.history[key].push({...previous});
  }
  index.entries[key]={...entry};
  return index.entries[key];
}
