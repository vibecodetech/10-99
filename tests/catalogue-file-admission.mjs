/**
 * File: tests/catalogue-file-admission.mjs — descriptor-bound catalogue admission regression.
 * L1/L2 offline fixtures; owns temporary archive files only, not world data.
 * Depends scripts/narco/catalogueArtifactBytes.mjs and catalogueJson.mjs;
 * catalogue-file-race-fixture.mjs and Node assert/crypto/fs/os/path/child_process. Consumer tests/catalogue-json.mjs
 * through scripts/validateGeometry.mjs. Bytes/SHA-256; deterministic disposable fixtures.
 * Contract: reject deferred symlink substitution, nonregular files and extent drift;
 * retain exact valid bytes, close descriptors on early cancellation and failure.
 * Linux/POSIX fixtures require symlink and mkfifo support; no silent skip.
 * No guarantee against hostile concurrent ancestor-directory replacement.
 * Evidence: .aistudio/knowledge/project_engineering_reference/artifacts/r145-file-admission-audit.md.
 * Status: implemented offline regression; not gameplay validation.
 */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtempSync,mkdirSync,writeFileSync,renameSync,symlinkSync,unlinkSync,rmSync,readdirSync,appendFileSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {verifiedArtifactBlocks,readVerifiedArtifact} from '../scripts/narco/catalogueArtifactBytes.mjs';
import {readCatalogueRows} from '../scripts/narco/catalogueJson.mjs';
import {replaceAfterDescriptorRead} from './catalogue-file-race-fixture.mjs';

const temp=mkdtempSync(join(tmpdir(),'catalogue-file-admission-'));
const root=join(temp,'archive');mkdirSync(root);
const bytes=Buffer.from('{"id":"a"}\n');
const digest=buffer=>createHash('sha256').update(buffer).digest('hex');
const meta=(file,buffer=bytes)=>({file,bytes:buffer.length,sha256:digest(buffer)});
const collect=async iterable=>{const out=[];for await(const block of iterable)out.push(block);return out;};
const file=join(root,'rows.ndjson'),outside=join(temp,'outside.ndjson');
const match=/symlink|symbolic link|ELOOP|regular file|checksum mismatch/i;
try{
  // The exact same bytes outside the archive are not an authorized path.
  writeFileSync(file,bytes);writeFileSync(outside,bytes);
  const pending=verifiedArtifactBlocks(root,meta('rows.ndjson'));
  unlinkSync(file);symlinkSync(outside,file);
  await assert.rejects(()=>collect(pending),match);
  unlinkSync(file);writeFileSync(file,bytes);
  // The NDJSON facade inherits the same open-time path policy.
  const rows=readCatalogueRows(root,meta('rows.ndjson'));
  unlinkSync(file);symlinkSync(outside,file);
  await assert.rejects(()=>collect(rows),match);
  assert.throws(()=>readVerifiedArtifact(root,meta('rows.ndjson')),match);
  unlinkSync(file);writeFileSync(file,bytes);
  // An intermediate directory substituted after iterator creation must fail too.
  const dir=join(root,'nested');mkdirSync(dir);writeFileSync(join(dir,'rows.ndjson'),bytes);
  const pendingDir=verifiedArtifactBlocks(root,meta('nested/rows.ndjson'));
  renameSync(dir,join(temp,'moved'));symlinkSync(join(temp,'moved'),dir,'dir');
  await assert.rejects(()=>collect(pendingDir),match);
  unlinkSync(dir);
  // Reject nonregular files before trying to read (FIFO would otherwise block).
  const fifo=join(root,'fifo');execFileSync('mkfifo',[fifo]);
  await assert.rejects(()=>collect(verifiedArtifactBlocks(root,meta('fifo',Buffer.alloc(0)))),match);
  assert.throws(()=>readVerifiedArtifact(root,meta('fifo',Buffer.alloc(0))),match);
  await assert.rejects(()=>collect(verifiedArtifactBlocks(root,meta('nested-missing'))),/ENOENT/);
  // A directory is not an admitted zero-byte object even when metadata is valid.
  mkdirSync(dir);
  await assert.rejects(()=>collect(verifiedArtifactBlocks(root,meta('nested',Buffer.alloc(0)))),match);
  assert.throws(()=>readVerifiedArtifact(root,meta('nested',Buffer.alloc(0))),match);
  // Exact extent rejects before a first provisional block can escape.
  const large=Buffer.alloc(140000,65);writeFileSync(file,large);
  const short=verifiedArtifactBlocks(root,meta('rows.ndjson',large.subarray(0,65536)));
  await assert.rejects(()=>short.next(),/checksum mismatch/);
  assert.throws(()=>readVerifiedArtifact(root,meta('rows.ndjson',large.subarray(0,65536))),/checksum mismatch/);
  // Growth after first block must fail even if the original prefix digest matches.
  const growing=verifiedArtifactBlocks(root,meta('rows.ndjson',large));
  const first=await growing.next();assert.ok(!first.done);
  appendFileSync(file,Buffer.from('!'));
  await assert.rejects(()=>collect(growing),/checksum mismatch/);
  // Truncation after first block cannot admit an incomplete original asset.
  writeFileSync(file,large);
  const shrinking=verifiedArtifactBlocks(root,meta('rows.ndjson',large));await shrinking.next();
  writeFileSync(file,large.subarray(0,1));
  await assert.rejects(()=>collect(shrinking),/checksum mismatch/);
  // Reproduce R134 path-reopen races at the actual descriptor close boundary.
  const replacement=Buffer.from('{"id":"unverified"}\n');
  writeFileSync(file,bytes);
  const rowsSnapshot=await replaceAfterDescriptorRead(file,replacement,'stream',()=>collect(readCatalogueRows(root,meta('rows.ndjson'))));
  assert.deepEqual(rowsSnapshot,[{id:'a'}]);
  assert.deepEqual(readFileSync(file),replacement);
  writeFileSync(file,bytes);
  const residentSnapshot=await replaceAfterDescriptorRead(file,replacement,'resident',()=>readVerifiedArtifact(root,meta('rows.ndjson')));
  assert.deepEqual(residentSnapshot,bytes);
  assert.deepEqual(readFileSync(file),replacement);
  // Positive controls for exact large, small and empty files plus early break cleanup.
  for(const valid of [large,bytes,Buffer.alloc(0)]){
    writeFileSync(file,valid);
    assert.deepEqual(Buffer.concat(await collect(verifiedArtifactBlocks(root,meta('rows.ndjson',valid)))),valid);
    assert.deepEqual(readVerifiedArtifact(root,meta('rows.ndjson',valid)),valid);
  }
  writeFileSync(file,large);
  const fdCount=()=>readdirSync('/proc/self/fd').length;
  const before=fdCount();
  for(let i=0;i<40;i++)for await(const block of verifiedArtifactBlocks(root,meta('rows.ndjson',large))){assert.ok(block.length>0);break;}
  assert.equal(fdCount(),before,'early iterator cancellation leaked descriptors');
  console.log('CATALOGUE FILE ADMISSION PASS: 13 rejection controls, 6 exact-byte controls, 2 actual post-close substitution controls, 40 early-cancellation controls');
}finally{rmSync(temp,{recursive:true,force:true});}
