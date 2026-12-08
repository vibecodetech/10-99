/**
 * File: scripts/narco/catalogueArtifactBytes.mjs — exact consumed-byte identity.
 * L1/L2 offline source admission. Owns byte-count and SHA-256 checks for
 * catalogue artifacts, not parsing, source truth, geometry or publication.
 * Depends on node:fs/crypto and sourceArchiveSnapshot.mjs; consumers
 * catalogueJson.mjs, validateNativeSourceCatalogue.mjs, tests/catalogue-json.mjs.
 * Exports verifiedArtifactBlocks and readVerifiedArtifact. Units: bytes.
 * Deterministic read-only IO. Stream blocks are provisional until exhausted;
 * consumers must stage results and never publish before final digest success.
 * Reject invalid metadata, overrun, truncation and checksum mismatch explicitly.
 * No multi-file snapshot, external manifest authentication or later path lease.
 * Docs: r134-source-identity-audit.md, source-registry.md, CHANGELOG.md.
 * Status: implemented offline contract; original national source unavailable.
 */
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {archivePath} from './sourceArchiveSnapshot.mjs';

/** Check metadata and resolve the path before consuming a single byte. */
function artifactPath(root,meta){
 if(!meta||!Number.isSafeInteger(meta.bytes)||meta.bytes<0||typeof meta.sha256!=='string'||!(/^[a-f0-9]{64}$/).test(meta.sha256))throw Error('Invalid catalogue artifact metadata');
 return archivePath(root,meta.file);
}

/** Hash exactly the blocks made available to detached parsing. The final
 * comparison must run before any result escapes the catalogue validator. */
export async function* verifiedArtifactBlocks(root,meta){
 const file=artifactPath(root,meta),digest=createHash('sha256');let size=0;
 for await(const block of fs.createReadStream(file)){
  size+=block.length;
  if(size>meta.bytes)throw Error('Native catalogue artifact checksum mismatch '+meta.file);
  digest.update(block);
  yield block;
 }
 if(size!==meta.bytes||digest.digest('hex')!==meta.sha256)throw Error('Native catalogue artifact checksum mismatch '+meta.file);
}

/** Side-table JSON already requires a resident buffer. Verify that same
 * buffer before parsing, never hash a file and reopen its path. */
export function readVerifiedArtifact(root,meta){
 const file=artifactPath(root,meta),bytes=fs.readFileSync(file);
 if(bytes.length!==meta.bytes||createHash('sha256').update(bytes).digest('hex')!==meta.sha256)throw Error('Native catalogue artifact checksum mismatch '+meta.file);
 return bytes;
}
