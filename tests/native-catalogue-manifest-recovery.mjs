/**
 * File: tests/native-catalogue-manifest-recovery.mjs — manifest exact-byte recovery.
 * Engineering-only; consumes scripts/narco/recoverNativeCatalogueManifest.mjs.
 * Uses controlled JSON and exact independent hash; no raw geographical source or
 * runtime writes. Temporary directories only; mismatch, malformed contract,
 * existing-output and preservation controls; throws on failure.
 * Units UTF-8 bytes and SHA-256. See retained-corridor-evidence.md, R130 register.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {recoverManifest} from '../scripts/narco/recoverNativeCatalogueManifest.mjs';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const root = fs.mkdtempSync(path.join(os.tmpdir(), '10-99-manifest-recovery-'));
try {
  // Test the exact original compact writer bytes, including Unicode and ordering.
  const canonical = Buffer.from('{"schema":1,"kind":"native-source-catalogue","source":{"sha256":"'+'a'.repeat(64)+'","byteSize":7,"license":"©"}}');
  const pretty = Buffer.from(JSON.stringify(JSON.parse(canonical), null, 2)+'\n');
  const source = path.join(root, 'source.json'), output = path.join(root, 'original.json');
  fs.writeFileSync(source, pretty);
  const result = recoverManifest(source, hash(canonical), output);
  assert.equal(result.sha256, hash(canonical));
  assert.equal(result.source_copy_sha256, hash(pretty));
  assert.deepEqual(fs.readFileSync(output), canonical);
  assert.deepEqual(fs.readFileSync(source), pretty);
  // The tool must not overwrite an existing output, even for matching bytes.
  assert.throws(()=>recoverManifest(source, hash(canonical), output), /EEXIST/);
  assert.deepEqual(fs.readFileSync(output), canonical);
  const invalid = path.join(root, 'invalid.json');
  assert.throws(()=>recoverManifest(source, 'b'.repeat(64), invalid), /digest mismatch/);
  assert.equal(fs.existsSync(invalid), false);
  fs.writeFileSync(source, '{}');
  assert.throws(()=>recoverManifest(source, hash(canonical), invalid), /manifest contract/);
  assert.equal(fs.existsSync(invalid), false);
  console.log('Native catalogue manifest exact-byte recovery PASS: identity, immutable source, existing-output, wrong digest and malformed contract');
} finally {
  fs.rmSync(root, {recursive:true,force:true});
}
