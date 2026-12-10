/**
 * File: tests/release-heading-admission.mjs — cross-validator heading admission regression.
 * Owns disposable fixture ledgers and notes; no deployment or gameplay state.
 * Dependencies: node:assert/strict, node:fs, node:os, node:path,
 * scripts/validateReleaseNotes.mjs and scripts/validateReleaseLedgers.mjs.
 * Consumer: package.json test:unit. Deterministic UTF-8, version/date strings.
 * Failure propagates; temporary data removed in finally. No external dependencies.
 * Knowledge: .aistudio/knowledge/project_engineering_reference/artifacts/r151-continuity-audit.md.
 * Status: staged regression, not physical acceptance.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {validateReleaseNotes} from '../scripts/validateReleaseNotes.mjs';
import {validateReleaseLedgers} from '../scripts/validateReleaseLedgers.mjs';
const root=fs.mkdtempSync(path.join(os.tmpdir(),'release-heading-'));
const paths=Object.fromEntries(['canonical','backend','frontend'].map(k=>[k,path.join(root,k+'.md')]));
const notes=path.join(root,'notes.json');
const version='9.1.2-alpha', date='2026-12-10';
const current=`## [${version}] — ${date}\n`, stale='## [9.1.1-alpha] — 2026-12-09\n';
const record={version,date,backend:['A'],frontend:['No change'],limitations:['Open']};
const write=(key,value)=>fs.writeFileSync(paths[key],value);
const ledger=()=>validateReleaseLedgers(version,paths);
const bundled=()=>validateReleaseNotes(version,notes,paths.canonical,version);
try {
  fs.writeFileSync(notes,JSON.stringify({releases:[record]},null,2)+'\n');
  // Exact canonical heading with historical prose and staged headings remains accepted.
  for(const key of Object.keys(paths)) write(key,current+'\n## Unreleased\n\n'+stale);
  assert.equal(ledger(),version);assert.equal(bundled(),version);
  // These are valid Markdown headings but noncanonical release ledger syntax.
  // A stale heading before the expected heading cannot disappear from admission.
  for(const prefix of [' ','  ','   ']) {
    for(const key of Object.keys(paths)) {
      write(key,prefix+stale+current);
      assert.throws(ledger,undefined,`indented stale ${key}`);
      if(key==='canonical')assert.throws(bundled);
      write(key,current);
    }
  }
  // A current heading embedded in fenced example text must never mask a stale release.
  for(const fence of ['```','~~~','````']) {
    for(const key of Object.keys(paths)) {
      write(key,`${fence}md\n${current}${fence}\n${stale}`);
      assert.throws(ledger,undefined,`fenced current ${key}`);
      if(key==='canonical')assert.throws(bundled);
      write(key,current);
    }
  }
  // HTML comments and raw HTML can change rendering semantics; the release-ledger
  // contract deliberately rejects these constructs rather than guessing a parser state.
  for(const wrapper of ['<!--\n'+current+'-->\n','<div>\n'+current+'</div>\n']) {
    for(const key of Object.keys(paths)) {
      write(key,wrapper+stale);assert.throws(ledger);
      if(key==='canonical')assert.throws(bundled);
      write(key,current);
    }
  }
  // Positive fenced example without a release identity, and CRLF writer input.
  write('canonical','```text\nexample\n```\n'+current.replaceAll('\n','\r\n'));
  assert.equal(ledger(),version);assert.equal(bundled(),version);
  // Reject malformed UTF-8 in canonical prose rather than silently replacing it.
  write('canonical',Buffer.concat([Buffer.from(current),Buffer.from([255])]));
  assert.throws(ledger);assert.throws(bundled);
  console.log('R151 heading admission PASS: 34 rejection assertions, 4 positive assertions');
} finally {fs.rmSync(root,{recursive:true,force:true});}
