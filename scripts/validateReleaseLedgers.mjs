/**
 * File: scripts/validateReleaseLedgers.mjs — specialized changelog identity gate.
 * Release tooling; owns exact version/date parity for the backend and frontend ledgers,
 * not their factual content, release publication, or gameplay state.
 * Depends on node:fs, CHANGELOG.md, CHANGELOG_BACKEND.md, CHANGELOG_FRONTEND.md.
 * Consumer: scripts/validateReleaseVersion.mjs; tests/release-ledgers.mjs.
 * Public contract: validateReleaseLedgers(version, paths?) returns version or throws.
 * Units: semantic release versions and ISO dates. Deterministic read-only; fatal UTF-8;
 * missing, malformed, duplicate or stale version headings reject the build.
 * Knowledge: artifacts/r150-release-audit.md, operations.md; implementation staged.
 */
import fs from 'node:fs';

/** Read versioned headings, excluding staged unversioned sections and legacy prose. */
function headings(file) {
  const source = new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(fs.readFileSync(file));
  const seen = new Set();
  return source.split(/\r?\n/).filter(line=>line.startsWith('## [')).map(line=>{
    const match = /^## \[(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\](?: — (.+))?$/.exec(line);
    if (!match || seen.has(match[1])) throw Error('Malformed or duplicate release heading: '+file);
    seen.add(match[1]);
    return {version:match[1],suffix:match[2]??''};
  });
}

/** The specialized ledgers may include a parenthesized round range after the date. */
export function validateReleaseLedgers(version, paths={canonical:'CHANGELOG.md',backend:'CHANGELOG_BACKEND.md',frontend:'CHANGELOG_FRONTEND.md'}) {
  const latest=headings(paths.canonical)[0];
  // The canonical ledger's current heading is the source of the publication date.
  if(latest?.version!==version || !/^\d{4}-\d{2}-\d{2}$/.test(latest.suffix) || !Number.isFinite(Date.parse(latest.suffix)) || new Date(latest.suffix).toISOString().slice(0,10)!==latest.suffix) throw Error('Canonical release ledger identity mismatch');
  for(const key of ['backend','frontend']) {
    const entry=headings(paths[key])[0];
    // A dated heading is required even if that release has no changes in this category.
    if(entry?.version!==version || !(entry.suffix===latest.suffix || (entry.suffix.startsWith(latest.suffix+' (') && /^\([^\r\n()]+\)$/.test(entry.suffix.slice(latest.suffix.length+1))))) throw Error('Release ledger identity mismatch: '+key);
  }
  return version;
}
