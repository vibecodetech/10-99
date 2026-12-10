/**
 * File: tests/catalogue-construction-options.mjs — construction CLI pin contract.
 * Offline deterministic fixture; no source reads, network, geometry or writes.
 * Depends on node:assert/strict, node:path, catalogueConstructionOptions.mjs;
 * consumer catalogue-json.mjs via validateGeometry.mjs. Tests valid pair and
 * default route plus malformed, missing, duplicate and incompatible options.
 * Units absolute path and lowercase SHA-256; any failed assertion fails suite.
 * Docs r147-catalogue-pin-audit.md, CHANGELOG_BACKEND.md; implemented fixture.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import {parseCatalogueConstructionOptions as parse} from '../scripts/narco/catalogueConstructionOptions.mjs';
const source='--native-source-catalogue=example',pin='--native-source-catalogue-sha256='+'a'.repeat(64);
// Existing non-catalogue acquisition route remains unchanged.
assert.equal(parse(['--force-download']),null);
assert.deepEqual(parse([pin,source,'--staging-dir=test']),{root:path.resolve('example'),expectedManifestSha256:'a'.repeat(64)});
// No invocation can silently fall back when a pin or catalogue flag is malformed.
for(const args of [[source],[pin],[source,pin,pin],[source,source,pin],[source,pin,'--force-download'],['--native-source-catalogue',pin],['--native-source-catalogue=',pin],[source,'--native-source-catalogue-sha256'],[source,'--native-source-catalogue-sha256='],[source,'--native-source-catalogue-sha256='+'A'.repeat(64)]])assert.throws(()=>parse(args));
console.log('CATALOGUE CONSTRUCTION OPTIONS PASS: 10 rejection controls, 2 valid routes');
