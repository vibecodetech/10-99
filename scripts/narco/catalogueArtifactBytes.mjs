/**
 * File: scripts/narco/catalogueArtifactBytes.mjs — exact consumed-byte identity.
 * L1/L2 offline source admission. Owns byte-count and SHA-256 checks for
 * catalogue artifacts, not parsing, source truth, geometry or publication.
 * Depends on node:fs/crypto and sourceArchiveSnapshot.mjs; consumers
 * catalogueJson.mjs, validateNativeSourceCatalogue.mjs, tests/catalogue-json.mjs.
 * Exports verifiedArtifactBlocks and readVerifiedArtifact. Units: bytes.
 * Deterministic read-only IO. Stream blocks are provisional until exhausted;
 * consumers must stage results and never publish before final digest success.
 * Pin the caller expectation at invocation; reject invalid metadata, overrun,
 * truncation and checksum mismatch explicitly. Caller metadata is never reread.
 * No multi-file snapshot, external manifest authentication or later path lease.
 * Docs: r134-source-identity-audit.md, source-registry.md, CHANGELOG.md.
 * R143: tests/catalogue-admission-identity.mjs; r143-admission-audit.md.
 * Status: implemented offline contract; original national source unavailable.
 */
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {archivePath} from './sourceArchiveSnapshot.mjs';

/** Capture and validate scalar identity fields exactly once. A mutable caller
 * cannot reauthorize different bytes during an asynchronous read. */
function artifactExpectation(root,meta){
 if(!meta)throw Error('Invalid catalogue artifact metadata');
 const {file,bytes,sha256}=meta;
 if(!Number.isSafeInteger(bytes)||bytes<0||typeof sha256!=='string'||!(/^[a-f0-9]{64}$/).test(sha256))throw Error('Invalid catalogue artifact metadata');
 return {path:archivePath(root,file),file,bytes,sha256};
}

/** Capture at invocation, not when a lazy generator first advances. */
export function verifiedArtifactBlocks(root,meta){
 return consumeVerifiedBlocks(artifactExpectation(root,meta));
}

/** Hash exactly the blocks made available to detached parsing. The final
 * comparison must run before any result escapes the catalogue validator. */
async function* consumeVerifiedBlocks(expected){
 const digest=createHash('sha256');let size=0;
 for await(const block of fs.createReadStream(expected.path)){
  size+=block.length;
  if(size>expected.bytes)throw Error('Native catalogue artifact checksum mismatch '+expected.file);
  digest.update(block);
  yield block;
 }
 if(size!==expected.bytes||digest.digest('hex')!==expected.sha256)throw Error('Native catalogue artifact checksum mismatch '+expected.file);
}

/** Side-table JSON already requires a resident buffer. Verify that same
 * buffer before parsing, never hash a file and reopen its path. */
export function readVerifiedArtifact(root,meta){
 const expected=artifactExpectation(root,meta),bytes=fs.readFileSync(expected.path);
 if(bytes.length!==expected.bytes||createHash('sha256').update(bytes).digest('hex')!==expected.sha256)throw Error('Native catalogue artifact checksum mismatch '+expected.file);
 return bytes;
}
