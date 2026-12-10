/**
 * File: scripts/narco/recoverNativeCatalogueManifest.mjs — exact catalogue manifest recovery.
 * L1/L2 engineering recovery only. Owns reconstructed manifest bytes and exclusive
 * publication; no PBF acquisition, feature-table recovery, geometry or runtime state.
 * Depends on Node fs/path/crypto/url and compact JSON serialization contract in
 * nativeSourceCatalogue.mjs; consumers tests/native-catalogue-manifest-recovery.mjs
 * and R130 source-readiness process. Public recoverManifest(copy,expectedSha,output).
 * UTF-8 JSON and lowercase SHA-256; numeric metadata is retained as represented by
 * the original JS writer. Expected digest must come from independent recorded evidence.
 * Never changes source or overwrites output; temp file/link publication; throws on
 * format, digest, filesystem or existing-output conflict. No survey certification.
 * See retained-corridor-evidence.md and R130 register. Status: implemented tool.
 */
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

/** Reconstruct the writer's original compact UTF-8 bytes, then verify identity. */
export function recoverManifest(copy, expectedSha, output) {
  if (!/^[0-9a-f]{64}$/.test(expectedSha ?? '')) throw Error('Expected original catalogue SHA-256 is required');
  const raw = fs.readFileSync(copy);
  const manifest = JSON.parse(raw.toString('utf8'));
  if (manifest?.schema !== 1 || manifest?.kind !== 'native-source-catalogue' ||
      !/^[0-9a-f]{64}$/.test(manifest?.source?.sha256 ?? '') ||
      !Number.isSafeInteger(manifest?.source?.byteSize) || manifest.source.byteSize <= 0)
    throw Error('Invalid native catalogue manifest contract');
  // Match nativeSourceCatalogue.writeJson exactly, without a newline or formatting.
  const original = Buffer.from(JSON.stringify(manifest));
  const digest = createHash('sha256').update(original).digest('hex');
  if (digest !== expectedSha) throw Error('Reconstructed manifest digest mismatch');
  // Publish only verified bytes. The hard link refuses an existing destination.
  const destination = path.resolve(output);
  const temporary = fs.mkdtempSync(path.join(path.dirname(destination), '.manifest-recovery-'));
  try {
    const staged = path.join(temporary, 'manifest.json');
    fs.writeFileSync(staged, original, {flag:'wx'});
    fs.linkSync(staged, destination);
  } finally {
    fs.rmSync(temporary, {recursive:true,force:true});
  }
  return {source_copy_sha256:createHash('sha256').update(raw).digest('hex'), sha256:digest, bytes:original.length};
}

// CLI is an explicit construction-time operation, never invoked by gameplay.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [copy, expectedSha, output, ...extra] = process.argv.slice(2);
  if (!copy || !expectedSha || !output || extra.length) throw Error('Usage: recoverNativeCatalogueManifest.mjs COPY EXPECTED_SHA256 NEW_OUTPUT');
  console.log(JSON.stringify(recoverManifest(copy, expectedSha, output)));
}
