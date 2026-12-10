/**
 * File: scripts/narco/sourceArchivePath.mjs — shared L1 archive path admission.
 * Owns lexical root confinement and existing-component symlink rejection only;
 * not descriptor admission, byte verification, acquisition or publication.
 * Depends on node:fs/path; consumers sourceArchiveSnapshot.mjs and
 * catalogueArtifactBytes.mjs. Exports archivePath(root, relative): absolute path.
 * Relative filesystem paths; read-only, deterministic for a stable filesystem.
 * Rejects invalid paths and symlinks; not atomic hostile ancestor confinement.
 * Tests terrain-source-detail.mjs, catalogue-file-admission.mjs,
 * source-archive-admission.mjs. Knowledge r149-source-archive-audit.md.
 * Status: extracted existing policy; no geometry or permanent source changes.
 */
import fs from 'node:fs';
import path from 'node:path';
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
