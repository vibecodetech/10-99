/**
 * File: scripts/validateReleaseNotes.mjs — build-time bundled notes admission.
 * Release tooling; owns record shape, exact release identity and historical order,
 * not publication, factual verification or deployment. Depends on node:fs,
 * CHANGELOG.md and src/releaseNotes.json; consumer validateReleaseVersion.mjs.
 * Exports validateReleaseNotes(version, source, changelog, earliestRetained).
 * Units: version/date strings. Production retention begins at 0.1.131-alpha;
 * callers may backfill earlier releases but may not drop the retained prefix.
 * Deterministic read-only; throws on missing, stale, duplicate or unlisted notes.
 * Dates must agree with dated canonical headings; undated legacy headings admit null.
 * Tests tests/release-notes.mjs; docs r147-release-notes-audit.md and CHANGELOG.md.
 * R148: fatal UTF-8, canonical pretty JSON and retention-floor admission.
 * Tests/evidence: r148-release-history-audit.md; isolated integration only.
 * Status: integrated; R149 full locked validation passed, deployed UI unverified.
 */
import fs from 'node:fs';
const versionPattern = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
// Established R146/R147 initial published history, not a moving version counter.
const earliestRetainedRelease = '0.1.131-alpha';

/** Admit only the writer-owned UTF-8 serialization. Round-tripping rejects
 * duplicate keys (including escaped aliases), invalid byte sequences and
 * ambiguous JSON representations before Vite can import the same file. */
function readReleaseNotes(source) {
  const text = new TextDecoder('utf-8', {fatal:true, ignoreBOM:true}).decode(fs.readFileSync(source));
  const data = JSON.parse(text);
  if (JSON.stringify(data, null, 2) + '\n' !== text) throw Error('Noncanonical release notes JSON');
  return data;
}

/** Recover exact ordered publication identities without inventing legacy dates. */
function canonicalHistory(changelog) {
  const headings = fs.readFileSync(changelog, 'utf8').split(/\r?\n/).filter(line => line.startsWith('## ['));
  const seen = new Set();
  return headings.map(line => {
    const heading = line.match(/^## \[([^\]]+)\](?: — ([^\r\n]+))?$/);
    if (!heading) throw Error('Malformed canonical release heading');
    const [, version, suffix] = heading;
    if (!versionPattern.test(version) || seen.has(version)) throw Error('Invalid or duplicate canonical release version');
    seen.add(version);
    const date = datePattern.test(suffix ?? '') ? suffix : null;
    if (date !== null && !validDate(date)) throw Error('Invalid canonical release date');
    return {version, date};
  });
}

/** Reject calendar overflow rather than relying on Date.parse normalization. */
function validDate(date) {
  return typeof date === 'string' && datePattern.test(date) && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
}

export function validateReleaseNotes(version, source='src/releaseNotes.json', changelog='CHANGELOG.md', earliestRetained=earliestRetainedRelease) {
  // Override the retention floor only for independent synthetic fixtures.
  // The production preflight passes no override and uses the fixed floor.
  const data = readReleaseNotes(source);
  const history = canonicalHistory(changelog);
  if (!Array.isArray(data?.releases) || data.releases[0]?.version !== version || history[0]?.version !== version) throw Error('Changelog release version mismatch');
  if (history[0].date === null) throw Error('Latest canonical release date missing');
  // Require every release from the permanent retention floor to today's build.
  // A shorter valid prefix must not silently erase existing player-visible notes.
  const floorIndex = history.findIndex(entry => entry.version === earliestRetained);
  if (floorIndex < 0) throw Error('Canonical changelog retention floor missing');
  if (data.releases.length <= floorIndex) throw Error('Changelog retained history truncated');
  // The bundled list is a contiguous newest-first prefix of the canonical release history.
  // Do not admit future, skipped, reordered or invented historical identities.
  for (const [index, note] of data.releases.entries()) {
    const canonical = history[index];
    if (!note || !canonical || note.version !== canonical.version) throw Error('Changelog history mismatch at index ' + index);
    // For historical headings without a date, explicitly display unknown instead of guessing.
    if (note.date !== canonical.date) throw Error('Changelog date mismatch for ' + note.version);
    for (const key of ['backend','frontend','limitations']) {
      if (!Array.isArray(note[key]) || !note[key].length || note[key].some(x=>typeof x!=='string'||!x.trim())) throw Error('Invalid changelog category '+key);
    }
  }
  return version;
}
