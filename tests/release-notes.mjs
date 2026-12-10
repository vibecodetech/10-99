/**
 * File: tests/release-notes.mjs — bundled release identity and history regressions.
 * Release tooling; owns temporary fixture files, not deployment. Depends on node:assert,
 * fs/os/path, ../scripts/validateReleaseNotes.mjs, src/releaseVersion.ts and CHANGELOG.md.
 * Consumer package.json test:unit; version/date strings; deterministic, read-only production.
 * Failures propagate; fixture cleanup guaranteed. Docs r147-release-notes-audit.md.
 * R148: history retention, exact UTF-8 and writer-owned pretty JSON controls.
 * Status: staged integration; includes next-release synthetic control.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {validateReleaseNotes} from '../scripts/validateReleaseNotes.mjs';
const dir = fs.mkdtempSync(path.join(os.tmpdir(),'release-notes-'));
const file = path.join(dir,'notes.json'), changelog = path.join(dir,'CHANGELOG.md');
const current = {version:'2.0.0-alpha',date:'2026-12-09',backend:['A'],frontend:['No change'],limitations:['Open']};
const older = {...current,version:'1.0.0-alpha',date:'2026-12-08'};
const legacy = {...current,version:'0.1.0-alpha',date:null};
const headings = '# Changelog\n\n## [2.0.0-alpha] — 2026-12-09\n\n## [1.0.0-alpha] — 2026-12-08\n\n## [0.1.0-alpha] — legacy release\n';
try {
  // Fixture versions deliberately do not track the next real release.
  fs.writeFileSync(changelog,headings);
  const check = (entries,version=current.version) => {
    fs.writeFileSync(file,JSON.stringify({releases:entries},null,2)+'\n');
    return validateReleaseNotes(version,file,changelog,older.version);
  };
  assert.equal(check([current,older]),current.version);
  assert.throws(()=>check([current]),/retained history truncated/);
  assert.equal(check([current,older,legacy]),current.version);
  const invalid = [[],[older],[current,current],[{...current,date:'2026-02-30'}],
    [{...current,frontend:[]}],[{...current,backend:[' ']}],[{...current,limitations:null}],
    [current,{...older,version:'99.0.0-alpha'}],[current,legacy],[current,legacy,older],
    [current,{...older,date:'2026-12-07'}],[current,older,{...legacy,date:'2026-01-01'}],
    [current,older,legacy,{...legacy,version:'0.0.0'}]];
  for (const entries of invalid) assert.throws(()=>check(entries));
  // Reject ambiguity in the canonical history, even beyond the bundled prefix.
  fs.appendFileSync(changelog,'\n## [1.0.0-alpha] — 2026-12-08\n');
  assert.throws(()=>check([current,older]),/duplicate canonical/);
  fs.writeFileSync(changelog,headings.replace('2026-12-09','2026-02-30'));
  assert.throws(()=>check([current,older]),/Invalid canonical release date/);
  fs.writeFileSync(changelog,headings.replace('## [1.0.0-alpha] — 2026-12-08','## [1.0.0-alpha] extra malformed heading'));
  assert.throws(()=>check([current,older]),/Malformed canonical release heading/);
  fs.writeFileSync(changelog,headings.replace('2026-12-09','undated current release'));
  assert.throws(()=>check([current,older]),/Latest canonical release date missing/);
  // A release bump must work with the same unchanged test source.
  const next = {...current,version:'2.0.1-alpha',date:'2026-12-10'};
  fs.writeFileSync(changelog,'## [2.0.1-alpha] — 2026-12-10\n'+headings);
  assert.equal(check([next,current,older,legacy],next.version),next.version);
  assert.throws(()=>check([current,older],next.version));
  assert.throws(()=>check([next,current],next.version),/retained history truncated/);
  // Removing the anchor from the canonical history cannot lower the retention floor.
  fs.writeFileSync(changelog,headings.replace('## [1.0.0-alpha] — 2026-12-08\n',''));
  assert.throws(()=>check([current,legacy]),/retention floor missing/);
  fs.writeFileSync(changelog,headings);
  const canonical = JSON.stringify({releases:[current,older]},null,2)+'\n';
  const checkBytes = bytes => {
    fs.writeFileSync(file,bytes);
    return validateReleaseNotes(current.version,file,changelog,older.version);
  };
  // The JSON parser would otherwise silently retain the final duplicate value.
  assert.throws(()=>checkBytes(canonical.replace('  "releases": [','  "releases": [],\n  "releases": [')),/Noncanonical release notes JSON/);
  assert.throws(()=>checkBytes(canonical.replace('      "backend": [','      "backend": [],\n      "backend": [')),/Noncanonical release notes JSON/);
  assert.throws(()=>checkBytes(canonical.replace('      "backend": [','      "back\\u0065nd": [],\n      "backend": [')),/Noncanonical release notes JSON/);
  const invalidUtf8=Buffer.from(canonical);invalidUtf8[invalidUtf8.indexOf(Buffer.from('No change'))]=255;
  assert.throws(()=>checkBytes(invalidUtf8),/encoded data/);
  assert.throws(()=>checkBytes(Buffer.concat([Buffer.from([239,187,191]),Buffer.from(canonical)])),SyntaxError);
  assert.throws(()=>checkBytes(canonical.trimEnd()),/Noncanonical release notes JSON/);
  assert.equal(checkBytes(canonical),current.version);
  // Independently check the real baked release against the actual canonical changelog.
  const baked = fs.readFileSync('src/releaseVersion.ts','utf8').match(/^export const GAME_VERSION = '([^']+)';$/m)?.[1];
  assert.ok(baked,'Missing canonical baked version');
  assert.equal(validateReleaseNotes(baked),baked);
  console.log('RELEASE NOTES PASS: 27 negative controls, 4 positive controls, actual baked version');
} finally {fs.rmSync(dir,{recursive:true,force:true});}
