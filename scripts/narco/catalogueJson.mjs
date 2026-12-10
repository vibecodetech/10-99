/**
 * File: scripts/narco/catalogueJson.mjs — canonical native catalogue reader.
 * L1/L2 offline admission. Owns UTF-8 and writer-owned JSON/NDJSON framing;
 * not general external JSON parsing, geometry, source authenticity or storage.
 * Depends on catalogueArtifactBytes.mjs and TextDecoder; consumer validateNativeSourceCatalogue.mjs.
 * Exports parseCatalogueJson, readCatalogueRows. Writer contract:
 * nativeSourceCatalogue.mjs emits JSON.stringify bytes, LF-terminated rows.
 * No geographic units; preserves represented numbers and source tags exactly.
 * Deterministic read-only streaming; buffers one row, not the entire table.
 * All rows provisional until same-stream digest verified at exhaustion.
 * Invalid UTF-8, duplicate keys, noncanonical spelling, or incomplete framing
 * fail explicitly. This is deliberately restricted to writer-owned schema 1.
 * Tests: tests/catalogue-json.mjs, tests/osm-pbf-extraction.mjs.
 * Knowledge: retained-corridor-evidence.md, r133-catalogue-audit.md, CHANGELOG.md.
 * R134: same-stream digest; see r134-source-identity-audit.md.
 * R143: pin admission identity before returning lazy rows; r143-admission-audit.md.
 * Status: implemented offline reader; original historical tables not accessible.
 */
import {verifiedArtifactBlocks} from './catalogueArtifactBytes.mjs';

/** The writer's exact serialization is an independent admission invariant.
 * A parsed duplicate key, overflow, or ambiguous spelling cannot round-trip. */
export function parseCatalogueJson(bytes, label) {
  try {
    // Do not silently replace invalid UTF-8 or strip a leading BOM.
    const text = new TextDecoder('utf-8', {fatal:true, ignoreBOM:true}).decode(bytes);
    const value = JSON.parse(text);
    if (JSON.stringify(value) !== text) throw new Error('writer round-trip mismatch');
    return value;
  } catch (error) {
    throw new Error(`Noncanonical catalogue JSON: ${label}`, {cause:error});
  }
}

/** Pin the request before returning lazy rows, using the shared byte verifier.
 * The file label is detached too so diagnostic identity remains stable. */
export function readCatalogueRows(root, meta) {
  const expected=meta&&{file:meta.file,bytes:meta.bytes,sha256:meta.sha256};
  const blocks=verifiedArtifactBlocks(root,expected);
  return parseRows(blocks,expected.file);
}

/** Split binary data at LF before decoding so invalid UTF-8 cannot disappear
 * in a stream's replacement-character handling. Retain at most one row. */
async function* parseRows(blocks, file) {
  let parts = [], row = 0;
  for await (const block of blocks) {
    let start = 0;
    // A block may finish several rows or contain only part of one row.
    for (let end = block.indexOf(10,start); end !== -1; end = block.indexOf(10,start)) {
      parts.push(block.subarray(start,end));
      const bytes = parts.length === 1 ? parts[0] : Buffer.concat(parts);
      row++;
      yield parseCatalogueJson(bytes, `${file}:${row}`);
      parts = [];
      start = end + 1;
    }
    if (start < block.length) parts.push(block.subarray(start));
  }
  // An empty table is valid; a nonempty final record must have its LF.
  if (parts.length) throw new Error(`Noncanonical catalogue JSON: ${file}:${row+1} missing LF`);
}
