/**
 * File: tests/release-ledgers.mjs — specialized ledger identity controls.
 * Owns temporary release fixtures; no application state, deployment or network.
 * Depends on node assert/fs/os/path and scripts/validateReleaseLedgers.mjs.
 * Consumer package.json test:unit. Exact version/date strings, deterministic;
 * mismatch throws; fixture directory removed on success or failure.
 * Knowledge: artifacts/r150-release-audit.md; status staged regression.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {validateReleaseLedgers} from '../scripts/validateReleaseLedgers.mjs';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'release-ledgers-'));
const paths=Object.fromEntries(['canonical','backend','frontend'].map(key=>[key,path.join(dir,key+'.md')]));
const version='9.1.2-alpha', date='2026-12-10';
const heading=`## [${version}] — ${date}`;
const write=(key,value)=>fs.writeFileSync(paths[key],value);
try {
  // Check both positive formats, including an explicitly unchanged category.
  write('canonical',heading+'\n');write('backend',heading+' (R1–R2)\n');write('frontend',heading+'\n\nNo visible changes.\n');
  assert.equal(validateReleaseLedgers(version,paths),version);
  for(const key of ['backend','frontend']) {
    // A stale or absent ledger must not pass merely because the other ledger is correct.
    for(const bad of [heading.replace(version,'9.1.1-alpha'),heading.replace(date,'2026-12-09'),'## Unreleased',heading+'\n'+heading,heading+' incorrect',heading+' (unclosed',Buffer.from([255])]) {
      write(key,bad);assert.throws(()=>validateReleaseLedgers(version,paths));
    }
    write(key,heading+'\n');
  }
  // Preserve exact release date parity even if the canonical file is malformed.
  write('canonical',heading.replace(date,'2026-02-30'));assert.throws(()=>validateReleaseLedgers(version,paths));
  write('canonical',heading);assert.equal(validateReleaseLedgers(version,paths),version);
  // The real release gate is evaluated separately by validateReleaseVersion.mjs.
  console.log('Release ledger PASS: 15 rejection controls, 2 positive controls');
} finally {fs.rmSync(dir,{recursive:true,force:true});}
