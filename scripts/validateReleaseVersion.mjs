/**
 * File: scripts/validateReleaseVersion.mjs — release identity consistency gate.
 * Responsibilities: read canonical version declaration, package/lock metadata and changelog.
 * Non-responsibilities: build, deploy or mutate files. Release tooling, stateless.
 * Depends on: node:fs, src/releaseVersion.ts, package.json, package-lock.json, CHANGELOG.md,
 * validateReleaseNotes.mjs, validateReleaseLedgers.mjs, releaseHeadingAdmission.mjs, src/releaseNotes.json,
 * CHANGELOG_BACKEND.md and CHANGELOG_FRONTEND.md. Notes gate: tests/release-notes.mjs; ordered canonical history.
 * Consumers: package.json validate (first gate), scripts/preparePagesRelease.mjs
 * (final release gate); standalone invocation.
 * Contract: throw on malformed or mismatched semantic prerelease version; return exact value.
 * Units: semantic version string. Deterministic reads; no network or writes.
 * Tests: release preflight and tests/browser/run_smoke.py visible version checks.
 * Knowledge: artifacts/operations.md and CHANGELOG.md. Status: implemented;
 * R151 staged: use shared heading admission before lint/tests and packaging.
 */
import fs from 'node:fs';
import {validateReleaseNotes} from './validateReleaseNotes.mjs';
import {validateReleaseLedgers} from './validateReleaseLedgers.mjs';
import {readReleaseHeadings} from './releaseHeadingAdmission.mjs';
import {pathToFileURL} from 'node:url';
export function validateReleaseVersion(){
  // Require exactly the authored literal, not a runtime or inferred value.
  const source=fs.readFileSync('src/releaseVersion.ts','utf8');
  const match=source.match(/^export const GAME_VERSION = '([^']+)';$/m);
  if(!match||!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(match[1]))throw Error('Invalid game version declaration');
  const version=match[1];
  const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
  const lock=JSON.parse(fs.readFileSync('package-lock.json','utf8'));
  const latest=readReleaseHeadings('CHANGELOG.md')[0]?.version;
  // Every release surface must describe the same game update.
  for(const [label,value] of Object.entries({package:pkg.version,lock:lock.version,lockRoot:lock.packages?.['']?.version,changelog:latest})){
    if(value!==version)throw Error('Game version mismatch: '+label+'='+value+' expected '+version);
  }
  // Do not build a title changelog for a stale release.
  validateReleaseNotes(version);
  // Neither specialized ledger may silently lag the canonical release.
  validateReleaseLedgers(version);
  return version;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log('Release version PASS: '+validateReleaseVersion());
