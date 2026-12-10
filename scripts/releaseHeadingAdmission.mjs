/**
 * File: scripts/releaseHeadingAdmission.mjs — canonical release heading admission.
 * Responsibility: read strict UTF-8 ledger bytes and admit unique top-level version
 * headings; not a general Markdown renderer, release date policy or publication tool.
 * Layer: engineering/release preflight; owns no persistent state.
 * Dependencies: node:fs. Consumers: scripts/validateReleaseVersion.mjs,
 * scripts/validateReleaseNotes.mjs, scripts/validateReleaseLedgers.mjs.
 * Export: readReleaseHeadings(file) -> ordered {version,suffix} records.
 * Units: UTF-8 text, semantic release strings; deterministic read-only operation.
 * Contract: canonical version headings start at column zero, with one ASCII space;
 * fenced examples are not release authority. Raw HTML blocks/comments and unterminated
 * fences are unsupported; fail explicitly. Not a complete CommonMark parser.
 * Tests: tests/release-heading-admission.mjs, tests/release-ledgers.mjs,
 * tests/release-notes.mjs. Knowledge: artifacts/r151-continuity-audit.md.
 * Status: staged; no runtime or physical geometry change.
 */
import fs from 'node:fs';

/** Read the same restricted ledger syntax for all release validation consumers. */
export function readReleaseHeadings(file) {
  const source=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(fs.readFileSync(file));
  const seen=new Set(), headings=[];
  let fence=null;
  // Bare CR and BOM can produce differing line/heading interpretations; reject.
  if(source.startsWith('\uFEFF') || /\r(?!\n)/.test(source)) throw Error('Invalid release ledger encoding: '+file);
  for(const line of source.split(/\r?\n/)) {
    // Common top-level fenced examples may use backticks or tildes of length >=3.
    const marker=/^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if(fence) {
      // A closing marker must match its delimiter and meet its opening length.
      if(marker && marker[1][0]===fence[0] && marker[1].length>=fence.length && /^[ \t]*$/.test(marker[2])) fence=null;
      continue;
    }
    if(marker) {
      if(marker[1][0]==='`' && marker[2].includes('`')) throw Error('Invalid release ledger fence: '+file);
      fence=marker[1];continue;
    }
    // Restrict raw HTML block syntax because it can conceal otherwise plain headings.
    if(line.includes('<!--') || /^ {0,3}<(?:\/?[A-Za-z][A-Za-z0-9-]*(?:[\s/>]|$)|[!?])/.test(line)) throw Error('Unsupported release ledger HTML: '+file);
    // Indented or noncanonically spaced level-two headings must not vanish silently.
    if(!/^[ \t]*##[ \t]+\[/.test(line)) continue;
    const match=/^## \[(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\](?: — (.+))?$/.exec(line);
    if(!match) throw Error('Malformed canonical release heading: '+file);
    if(seen.has(match[1])) throw Error('Invalid or duplicate canonical release version: '+file);
    seen.add(match[1]);headings.push({version:match[1],suffix:match[2]??''});
  }
  if(fence) throw Error('Unterminated release ledger fence: '+file);
  return headings;
}
