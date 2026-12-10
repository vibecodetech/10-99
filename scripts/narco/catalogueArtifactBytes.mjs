/**
 * File: scripts/narco/catalogueArtifactBytes.mjs — descriptor-bound exact byte admission.
 * L1/L2 offline source admission. Owns pinned identity, regular-file admission,
 * bounded descriptor reads and SHA-256, not parsing, source truth or publication.
 * Depends on node:fs/path/crypto and sourceArchivePath.mjs; known consumers
 * catalogueJson.mjs, validateNativeSourceCatalogue.mjs, tests/catalogue-json.mjs,
 * tests/catalogue-admission-identity.mjs, tests/catalogue-file-admission.mjs.
 * Exports verifiedArtifactBlocks, readVerifiedArtifact, readBoundedCatalogueArtifact,
 * verifyArtifactFile (hash-only synchronous admission for sourceArchiveSnapshot.mjs
 * and sourceArchive.mjs). Tests source-archive-admission.mjs; R149 audit.
 * Bootstrap consumer catalogueManifest.mjs; bootstrap bytes have no independent digest.
 * Units: bytes; SHA-256.
 * Deterministic read-only IO; pin expectation at invocation, recheck path at open,
 * reject final symlinks/nonregular files and extent drift on the same descriptor.
 * Stream blocks provisional until exhausted; consumers must not publish early.
 * Close owned descriptor on success, failure or iterator cancellation. POSIX
 * no-follow/nonblocking open required; unsupported hosts fail explicitly.
 * No adversarial concurrent ancestor-directory confinement or multi-file snapshot;
 * the caller controls the archive root. Side tables buffer the admitted extent.
 * Docs: r134-source-identity-audit.md, r143-admission-audit.md,
 * r145-file-admission-audit.md, r146-manifest-admission-audit.md, source-registry.md,
 * CHANGELOG.md. Status: offline admission; no runtime or independent source trust.
 */
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {archivePath} from './sourceArchivePath.mjs';

const blockBytes=64*1024;

/** Detach scalar identity and absolute archive root before lazy execution. */
function artifactExpectation(root,meta){
 if(!meta)throw Error('Invalid catalogue artifact metadata');
 const {file,bytes,sha256}=meta;
 if(!Number.isSafeInteger(bytes)||bytes<0||typeof sha256!=='string'||!(/^[a-f0-9]{64}$/).test(sha256))throw Error('Invalid catalogue artifact metadata');
 const base=path.resolve(root);
 return {root:base,path:archivePath(base,file),file,bytes,sha256};
}

/** Recheck known path components immediately before opening; reject rather than
 * silently losing no-follow/nonblocking protection on an unsupported host. */
function openOptions(expected){
 if(archivePath(expected.root,expected.file)!==expected.path)throw Error('Catalogue artifact path changed '+expected.file);
 const {O_RDONLY,O_NOFOLLOW,O_NONBLOCK}=fs.constants;
 if(!Number.isInteger(O_NOFOLLOW)||O_NOFOLLOW===0||!Number.isInteger(O_NONBLOCK)||O_NONBLOCK===0)
  throw Error('Catalogue artifact admission requires POSIX no-follow/nonblocking open');
 return O_RDONLY|O_NOFOLLOW|O_NONBLOCK;
}

/** The opened object, not an earlier stat of the pathname, defines admission. */
function requireExtent(stat,expected){
 if(!stat.isFile())throw Error('Catalogue artifact must be a regular file '+expected.file);
 if(stat.size!==expected.bytes)throw Error('Native catalogue artifact checksum mismatch '+expected.file);
}
function requireDigest(digest,expected){
 if(digest.digest('hex')!==expected.sha256)throw Error('Native catalogue artifact checksum mismatch '+expected.file);
}
function extentMismatch(expected){return Error('Native catalogue artifact checksum mismatch '+expected.file);}

/** Capture at invocation, not when a lazy generator first advances. */
export function verifiedArtifactBlocks(root,meta){
 return consumeVerifiedBlocks(artifactExpectation(root,meta));
}

/** Read at most the expected extent and one EOF probe. The descriptor is owned
 * only during iteration; early return or parser failure still closes it. */
async function* consumeVerifiedBlocks(expected){
 const handle=await fs.promises.open(expected.path,openOptions(expected));
 try{
  requireExtent(await handle.stat(),expected);
  const digest=createHash('sha256');let size=0;
  // Read distinct buffers so a retained block cannot be overwritten by later IO.
  while(size<expected.bytes){
   const block=Buffer.allocUnsafe(Math.min(blockBytes,expected.bytes-size));
   const {bytesRead}=await handle.read(block,0,block.length,null);
   if(bytesRead<=0)throw extentMismatch(expected);
   const exact=block.subarray(0,bytesRead);size+=bytesRead;digest.update(exact);
   yield exact;
  }
  // Detect appended bytes without allocating or reading an unbounded tail.
  const {bytesRead}=await handle.read(Buffer.alloc(1),0,1,null);
  if(bytesRead!==0)throw extentMismatch(expected);
  requireExtent(await handle.stat(),expected);
  requireDigest(digest,expected);
 }finally{await handle.close();}
}

/** Read an exact resident extent and probe EOF on the same admitted descriptor.
 * Both verified side tables and bounded bootstrap metadata use this contract. */
function readResidentBytes(fd,expected){
 requireExtent(fs.fstatSync(fd),expected);
 const bytes=Buffer.alloc(expected.bytes);let size=0;
 // Short regular-file reads are legal; a premature EOF is not.
 while(size<bytes.length){
  const n=fs.readSync(fd,bytes,size,Math.min(blockBytes,bytes.length-size),null);
  if(n<=0)throw extentMismatch(expected);
  size+=n;
 }
 // Probe growth, then recheck extent before handing the resident bytes back.
 if(fs.readSync(fd,Buffer.alloc(1),0,1,null)!==0)throw extentMismatch(expected);
 requireExtent(fs.fstatSync(fd),expected);
 return bytes;
}

/** Side tables need a resident buffer, but never read an unbounded path.
 * Admission, exact read, EOF probe and digest use one descriptor and buffer. */
export function readVerifiedArtifact(root,meta){
 const expected=artifactExpectation(root,meta);
 const fd=fs.openSync(expected.path,openOptions(expected));
 try{
  const bytes=readResidentBytes(fd,expected);
  requireDigest(createHash('sha256').update(bytes),expected);
  return bytes;
 }finally{fs.closeSync(fd);}
}

/** Verify an archived source without materializing its contents. Reuse the
 * catalogue's pinned identity, open policy, extent and digest checks; memory
 * is bounded by one 64 KiB block regardless of national source file size.
 * A successful pathname is not a lease on future reads. */
export function verifyArtifactFile(root,meta){
 const expected=artifactExpectation(root,meta);
 const fd=fs.openSync(expected.path,openOptions(expected));
 try{
  requireExtent(fs.fstatSync(fd),expected);
  const digest=createHash('sha256'),block=Buffer.allocUnsafe(blockBytes);
  let size=0;
  // Short reads are legal, but premature EOF must not authorize partial bytes.
  while(size<expected.bytes){
   const n=fs.readSync(fd,block,0,Math.min(block.length,expected.bytes-size),null);
   if(n<=0)throw extentMismatch(expected);
   digest.update(block.subarray(0,n));size+=n;
  }
  // Reject appended bytes even if the expected prefix still hashes correctly.
  if(fs.readSync(fd,block,0,1,null)!==0)throw extentMismatch(expected);
  requireExtent(fs.fstatSync(fd),expected);
  requireDigest(digest,expected);
  return expected.path;
 }finally{fs.closeSync(fd);}
}

/** Admit bounded bootstrap metadata before any external digest is available.
 * Only the file type and extent are established here: the caller must parse and
 * validate contents; a computed digest does not establish independent trust. */
export function readBoundedCatalogueArtifact(root,file,maxBytes){
 if(!Number.isSafeInteger(maxBytes)||maxBytes<=0)throw Error('Invalid catalogue bootstrap byte limit');
 const base=path.resolve(root),expected={root:base,path:archivePath(base,file),file};
 const fd=fs.openSync(expected.path,openOptions(expected));
 try{
  const stat=fs.fstatSync(fd);
  // Check regularity and limit before allocating or attempting to consume bytes.
  if(!stat.isFile())throw Error('Catalogue artifact must be a regular file '+file);
  if(!Number.isSafeInteger(stat.size)||stat.size<=0||stat.size>maxBytes)throw Error('Catalogue bootstrap byte limit '+file);
  return readResidentBytes(fd,{...expected,bytes:stat.size});
 }finally{fs.closeSync(fd);}
}
