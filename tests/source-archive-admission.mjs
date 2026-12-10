/**
 * File: tests/source-archive-admission.mjs — L1 descriptor admission regressions.
 * Owns disposable archive fixtures; no network, geometry, or permanent writes.
 * Depends on Node assert/fs/crypto/os/path/child_process and
 * scripts/narco/sourceArchiveSnapshot.mjs, sourceArchive.mjs.
 * Consumer scripts/validateGeometry.mjs. Units: bytes/SHA-256; deterministic hooks
 * at real stat/read/open boundaries, restored before cleanup. Linux/POSIX required.
 * Tests bounded hash-only reads, final-component substitution and corrupt revisions.
 * Knowledge: artifacts/r149-source-archive-audit.md. Status: regression fixture.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {storeSourceSnapshot,verifySourceSnapshot} from '../scripts/narco/sourceArchiveSnapshot.mjs';

const root=fs.mkdtempSync(join(tmpdir(),'1099-archive-admission-'));
const outside=join(root,'outside');
const url='https://example.invalid/world.osm.pbf';
const bytes=Buffer.alloc(256*1024+3,65);
const metadata={sourceUrl:url,acquiredAt:'2026-12-09T00:00:00Z'};
const originalReadFile=fs.readFileSync,originalRead=fs.readSync,originalStat=fs.statSync,originalOpen=fs.openSync;
let count=0,largest=0,wholeReads=0;
try {
 const record=storeSourceSnapshot(root,bytes,'.osm.pbf');
 const entry={...record,...metadata};
 const target=record.filePath;
 // Hash verification must not allocate the full PBF even on the positive route.
 fs.readFileSync=function(file,...args){if(file===target)wholeReads++;return originalReadFile.call(this,file,...args);};
 fs.readSync=function(fd,buffer,offset,length,position){largest=Math.max(largest,length);count++;return originalRead.call(this,fd,buffer,offset,length,position);};
 assert.equal(verifySourceSnapshot(root,entry,url),target);
 assert.equal(storeSourceSnapshot(root,bytes,'.osm.pbf').filePath,target);
 assert.equal(wholeReads,0,'archive verifier/reuse performed whole-file reads');
 assert.ok(count>=10&&largest<=65536,'archive hashing must use bounded descriptor reads');
 fs.readFileSync=originalReadFile;fs.readSync=originalRead;
 // Both old stat/reopen and new descriptor-open boundaries can be attacked by
 // final-component replacement. The same bytes must not authorize a symlink.
 fs.writeFileSync(outside,bytes);let substituted=false;
 const substitute=()=>{if(!substituted){substituted=true;fs.unlinkSync(target);fs.symlinkSync(outside,target);}};
 fs.statSync=function(file,...args){const stat=originalStat.call(this,file,...args);if(file===target)substitute();return stat;};
 fs.openSync=function(file,...args){if(file===target)substitute();return originalOpen.call(this,file,...args);};
 assert.throws(()=>verifySourceSnapshot(root,entry,url),/symlink|ELOOP|symbolic link/i);
 assert.ok(substituted,'substitution control did not execute');
 fs.statSync=originalStat;fs.openSync=originalOpen;fs.unlinkSync(target);fs.writeFileSync(target,bytes);
 // Growth during the first actual read must reject before accepting a digest.
 let grew=false;
 fs.readSync=function(fd,buffer,offset,length,position){const n=originalRead.call(this,fd,buffer,offset,length,position);if(!grew){grew=true;fs.appendFileSync(target,'!');}return n;};
 assert.throws(()=>verifySourceSnapshot(root,entry,url),/checksum mismatch/);assert.ok(grew);
 fs.readSync=originalRead;fs.writeFileSync(target,bytes);
 // A short read is legal when the complete byte stream is still available.
 fs.readSync=function(fd,buffer,offset,length,position){return originalRead.call(this,fd,buffer,offset,Math.min(length,8192),position);};
 assert.equal(verifySourceSnapshot(root,entry,url),target);
 fs.readSync=originalRead;
 // Truncation after an actual partial read must fail without descriptor leakage.
 let shrank=false;
 fs.readSync=function(fd,buffer,offset,length,position){const n=originalRead.call(this,fd,buffer,offset,length,position);if(!shrank){shrank=true;fs.truncateSync(target,1);}return n;};
 assert.throws(()=>verifySourceSnapshot(root,entry,url),/checksum mismatch/);assert.ok(shrank);
 fs.readSync=originalRead;fs.writeFileSync(target,bytes);
 // Corrupt same-length content cannot be re-admitted or overwritten by reuse.
 const corrupt=Buffer.from(bytes);corrupt[0]=66;fs.writeFileSync(target,corrupt);
 assert.throws(()=>verifySourceSnapshot(root,entry,url),/checksum mismatch/);
 assert.throws(()=>storeSourceSnapshot(root,bytes,'.osm.pbf'),/checksum mismatch/);
 assert.equal(createHash('sha256').update(fs.readFileSync(target)).digest('hex'),createHash('sha256').update(corrupt).digest('hex'));
 const fdCount=()=>fs.readdirSync('/proc/self/fd').length;
 const descriptors=fdCount();
 for(let i=0;i<20;i++)assert.throws(()=>verifySourceSnapshot(root,entry,url),/checksum mismatch/);
 assert.equal(fdCount(),descriptors,'failed admission leaked descriptors');
 // Existing nonregular content-addressed objects are rejected without blocking.
 fs.unlinkSync(target);execFileSync('mkfifo',[target]);
 assert.throws(()=>verifySourceSnapshot(root,entry,url),/regular file/);
 assert.throws(()=>storeSourceSnapshot(root,bytes,'.osm.pbf'),/regular file/);
 fs.unlinkSync(target);fs.writeFileSync(target,bytes);
 // Exercise the actual builder acquisition preflight with a disposable cwd;
 // invalid local pins must fail before any DEM/provider requests are issued.
 const cwd=process.cwd(),oldFetch=globalThis.fetch;
 let networkCalls=0;
 try{
  process.chdir(root);globalThis.fetch=()=>{networkCalls++;throw Error('Unexpected provider request');};
  const {acquireBelizeSources}=await import('../scripts/narco/sourceArchive.mjs');
  const link=join(root,'local.osm.pbf');fs.symlinkSync(target,link);
  await assert.rejects(()=>acquireBelizeSources({localOsm:{...entry,filePath:link}}),/symlink|symbolic link|ELOOP/i);
  await assert.rejects(()=>acquireBelizeSources({localOsm:{...entry,sha256:'0'.repeat(64)}}),/checksum mismatch/);
  assert.equal(networkCalls,0,'invalid local pin reached a provider');
 }finally{process.chdir(cwd);globalThis.fetch=oldFetch;}
 console.log('SOURCE ARCHIVE ADMISSION PASS: bounded verify/reuse, final symlink replacement, growth, short reads, truncation, 20 failure cleanups, corrupt verify/reuse, FIFO verify/reuse, local pin symlink/digest, zero provider calls, no overwrite');
}finally{fs.readFileSync=originalReadFile;fs.readSync=originalRead;fs.statSync=originalStat;fs.openSync=originalOpen;fs.rmSync(root,{recursive:true,force:true});}
