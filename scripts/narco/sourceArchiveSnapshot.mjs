/**
 * File: scripts/narco/sourceArchiveSnapshot.mjs — immutable source byte archive.
 * Layer L1. Owns content-addressed object creation and index verification;
 * no network, source classification, provider permissions or world generation.
 * Depends on Node fs/path/crypto. Consumer sourceArchive.mjs;
 * tests/terrain-source-detail.mjs. Bytes, SHA-256, relative filesystem paths.
 * Existing objects/legacy files are never overwritten or deleted. Write
 * new objects atomically using a temporary file plus exclusive hard link.
 * An invalid/missing indexed snapshot, unsafe path or corrupt object fails
 * explicitly. Deterministic object IDs; temporary names are not persisted.
 * Knowledge world-reconstruction.md; staged, no version change.
 */
import fs from 'node:fs';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

/** Validate archive-relative paths; indexed paths cannot escape L1. */
export function archivePath(root, relative) {
  if (typeof relative!=='string'||!relative||path.isAbsolute(relative)||relative.includes('\\')) throw new Error('Invalid relative source archive path');
  const base=path.resolve(root),full=path.resolve(base,relative);
  if (!full.startsWith(base+path.sep)) throw new Error('Source archive path escape');
  // Reject symlinks in existing path components, preventing an otherwise
  // valid lexical relative path from escaping the archive via a symlink.
  let current=base;
  if (fs.existsSync(current)&&fs.lstatSync(current).isSymbolicLink()) throw new Error('Source archive root is a symlink');
  for (const part of path.relative(base,full).split(path.sep)) {
    current=path.join(current,part);
    try{if(fs.lstatSync(current).isSymbolicLink())throw new Error('Source archive symlink: '+current);}
    catch(error){if(error.code!=='ENOENT')throw error;}
  }
  return full;
}

/** Verify both recorded bytes and source identity; never silently adopt a
 * damaged or unknown file as if it were a verified acquisition. */
export function verifySourceSnapshot(root, entry, expectedUrl) {
  if (!entry||entry.sourceUrl!==expectedUrl||!/^\d{4}-\d{2}-\d{2}T/.test(entry.acquiredAt??'')||!Number.isFinite(Date.parse(entry.acquiredAt))||!/^[a-f0-9]{64}$/.test(entry.sha256??'')||!Number.isSafeInteger(entry.byteSize)||entry.byteSize<=0) throw new Error('Invalid indexed source snapshot '+expectedUrl);
  const filePath=archivePath(root,entry.relPath);
  if (!fs.existsSync(filePath)) throw new Error('Indexed source snapshot missing: '+entry.relPath);
  const stat=fs.statSync(filePath);
  if (!stat.isFile()||stat.size!==entry.byteSize||hash(fs.readFileSync(filePath))!==entry.sha256) throw new Error('Indexed source snapshot checksum mismatch: '+entry.relPath);
  return filePath;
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
  const stored=fs.readFileSync(archivePath(root,relPath));
  if (stored.length!==bytes.length||hash(stored)!==sha256) throw new Error('Content-addressed source object checksum mismatch: '+relPath);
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
