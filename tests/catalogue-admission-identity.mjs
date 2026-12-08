/**
 * File: tests/catalogue-admission-identity.mjs — immutable admission expectation regression.
 * Layer L1/L2 offline test; owns temporary fixture bytes and mutable caller metadata only.
 * Depends on scripts/narco/catalogueArtifactBytes.mjs, catalogueJson.mjs and Node assert/fs/os/path/crypto.
 * Consumer tests/catalogue-json.mjs (registered by scripts/validateGeometry.mjs).
 * No gameplay, geography, manifest trust or multi-file transaction claims.
 * Contract: capture expected path, extent and digest once per stream admission.
 * Units: bytes and SHA-256; deterministic fixture, asynchronous read, always cleans up.
 * Failure: nonzero exit on admitted substitution or rejected valid pinned identity.
 * Evidence: .aistudio/knowledge/project_engineering_reference/artifacts/r143-admission-audit.md.
 * Status: implemented focused regression; full validation not run.
 */
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {verifiedArtifactBlocks} from '../scripts/narco/catalogueArtifactBytes.mjs';
import {readCatalogueRows} from '../scripts/narco/catalogueJson.mjs';

const dir=mkdtempSync(join(tmpdir(),'catalogue-admission-'));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const actual=Buffer.alloc(140000,65), alternative=Buffer.alloc(actual.length,66);
const correct={file:'rows.ndjson',bytes:actual.length,sha256:digest(actual)};
// The caller deliberately changes its mutable metadata while the stream is suspended.
async function consume(meta, mutate, beforeFirst=false){
  const stream=verifiedArtifactBlocks(dir,meta);
  let blocks=0,bytes=0;
  if(beforeFirst)mutate();
  for await(const block of stream){
    bytes+=block.length;
    if(++blocks===1&&!beforeFirst)mutate();
  }
  return {blocks,bytes};
}
try{
  writeFileSync(join(dir,correct.file),actual);
  // Same-length substitution: changing only the expected digest must never admit it.
  const wrongDigest={...correct,sha256:digest(alternative)};
  await assert.rejects(()=>consume(wrongDigest,()=>{wrongDigest.sha256=correct.sha256;}),/checksum mismatch/);
  // A too-large advertised extent must not become valid by shrinking during read.
  const wrongExtent={...correct,bytes:correct.bytes+1};
  await assert.rejects(()=>consume(wrongExtent,()=>{wrongExtent.bytes=correct.bytes;}),/checksum mismatch/);
  // Identity is captured when admission is requested, even before the first read.
  const lazy={...correct,sha256:digest(alternative)};
  await assert.rejects(()=>consume(lazy,()=>{lazy.sha256=correct.sha256;},true),/checksum mismatch/);
  // Conversely, mutating the caller after a legitimate request cannot invalidate it.
  const valid={...correct};
  const result=await consume(valid,()=>Object.assign(valid,{file:'other.ndjson',bytes:1,sha256:digest(alternative)}));
  assert.equal(result.bytes,actual.length);
  assert.ok(result.blocks>1);
  // The public NDJSON facade must pin before its lazy iterator advances too.
  const rowBytes=Buffer.from('{"a":1}\n'), otherRow=Buffer.from('{"a":2}\n');
  writeFileSync(join(dir,correct.file),rowBytes);
  const rowMeta={file:correct.file,bytes:rowBytes.length,sha256:digest(otherRow)};
  const rows=readCatalogueRows(dir,rowMeta);
  rowMeta.sha256=digest(rowBytes);
  await assert.rejects(async()=>{for await(const row of rows){assert.equal(row.a,1);}},/checksum mismatch/);
  // A pinned correct row stream remains valid despite later caller edits.
  const goodMeta={file:correct.file,bytes:rowBytes.length,sha256:digest(rowBytes)};
  const goodRows=readCatalogueRows(dir,goodMeta);
  goodMeta.sha256=digest(otherRow);
  const collected=[];
  for await(const row of goodRows)collected.push(row);
  assert.deepEqual(collected,[{a:1}]);
  console.log('CATALOGUE ADMISSION IDENTITY PASS: 4 substitution controls, 2 valid pinned identities');
}finally{rmSync(dir,{recursive:true,force:true});}
