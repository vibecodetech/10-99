/**
 * File: tests/catalogue-json.mjs — independent canonical reader controls.
 * Offline engineering tests; depends on scripts/narco/catalogueJson.mjs,
 * node assert/fs/os/path. Consumer scripts/validateGeometry.mjs; R133 audit.
 * Owns disposable bytes only; no geographic units or source authority claims.
 * Exact JSON spelling, UTF-8, LF and multi-block record boundaries; deterministic.
 * Fails on unexpected admission or rejection; temp files removed on all paths.
 * Docs: r133-catalogue-audit.md, r134-source-identity-audit.md, r143-admission-audit.md.
 * Runs catalogue-admission-identity.mjs and catalogue-file-admission.mjs for pinned
 * identity, descriptor admission and cleanup; r145-file-admission-audit.md.
 * R146 imports catalogue-manifest-admission.mjs for bounded bootstrap policy;
 * r146-manifest-admission-audit.md. R147 imports catalogue-construction-options.mjs;
 * r147-catalogue-pin-audit.md.
 * Status: implemented synthetic test.
 */
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {parseCatalogueJson,readCatalogueRows} from '../scripts/narco/catalogueJson.mjs';
import {readVerifiedArtifact} from '../scripts/narco/catalogueArtifactBytes.mjs';

// A nested duplicate, overflow, alternate numeric spelling or invalid byte
// must not be accepted just because JSON.parse can return a value.
for (const text of ['{"x":1,"x":2}','{"x":{"a":1,"a":1}}','{"x":1e999}','{"x":-0}','{"x":1.0}',' {"x":1}','\ufeff{"x":1}']) {
  assert.throws(()=>parseCatalogueJson(Buffer.from(text),'fixture'),/Noncanonical catalogue JSON/);
}
assert.throws(()=>parseCatalogueJson(Buffer.from([34,255,34]),'bad UTF-8'),/Noncanonical catalogue JSON/);
const row={id:'a',name:'Belizé 🌎',data:'x'.repeat(65530)};
assert.deepEqual(parseCatalogueJson(Buffer.from(JSON.stringify(row)),'valid'),row);
const dir=mkdtempSync(join(tmpdir(),'catalogue-json-'));
try {
  const file=join(dir,'rows.ndjson');
  // Expected digest comes from the fixture, not from the production verifier.
  const metadata=()=>{const bytes=readFileSync(file);return {file:'rows.ndjson',bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')};};
  const collect=async(meta=metadata())=>{const out=[];for await(const value of readCatalogueRows(dir,meta))out.push(value);return out;};
  // Exercise a row longer than the stream block and a split UTF-8 character.
  const split='x'.repeat(65534)+'é';
  writeFileSync(file,JSON.stringify(split)+'\n'+JSON.stringify(row)+'\n');
  assert.deepEqual(await collect(),[split,row]);
  // Correctly framed replacement bytes must fail at the final hash boundary.
  writeFileSync(file,'{"a":1}\n');const original=metadata();
  writeFileSync(file,'{"a":2}\n');await assert.rejects(()=>collect(original),/checksum mismatch/);
  assert.throws(()=>readVerifiedArtifact(dir,original),/checksum mismatch/);
  writeFileSync(file,'{"a":1}\n{}\n');await assert.rejects(()=>collect(original),/checksum mismatch/);
  writeFileSync(file,'');await assert.rejects(()=>collect(original),/checksum mismatch/);
  assert.deepEqual(await collect(),[]);
  for(const bad of ['{}','{}\r\n','{}\n\n','{"x":1,"x":2}\n']) {
    writeFileSync(file,bad);await assert.rejects(collect,/Noncanonical catalogue JSON/);
  }
} finally {rmSync(dir,{recursive:true,force:true});}
console.log('Catalogue JSON PASS: 8 malformed byte/value controls, 4 framing controls, canonical multi-block UTF-8, empty table and four exact-byte mismatch controls');

// Retain the focused R143 regression in the existing registered test entry.
await import('./catalogue-admission-identity.mjs');

// R145: run descriptor-bound source admission and cancellation controls.
await import('./catalogue-file-admission.mjs');

// R146: enforce the same bounded manifest contract in reader and writer.
await import('./catalogue-manifest-admission.mjs');

// R147: construction CLI must supply a separately retained manifest identity.
await import('./catalogue-construction-options.mjs');
