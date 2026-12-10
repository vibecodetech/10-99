# R148 affected dependency delta

Partially implemented; scoped verification only. The complete repository graph is not reconstructed. Paths refer to intended integrated repository paths, not the archive's `ui-proposal/` staging prefix.

| Producer/owner | Consumers | Contract/tests |
|---|---|---|
| `src/releaseNotes.json` | `scripts/validateReleaseNotes.mjs`, `src/ui/hudController.ts` (imports), `src/ui/titleChangelogView.ts` (receives records) | Canonical pretty UTF-8, final LF; contiguous newest-first history through 0.1.131-alpha; `tests/release-notes.mjs` and both title browser fixtures |
| `scripts/validateReleaseNotes.mjs` | `scripts/validateReleaseVersion.mjs`, `tests/release-notes.mjs` | Read-only fatal decoder, history retention, exact dates/categories; production preflight uses fixed floor; test override isolated |
| `CHANGELOG.md` | `scripts/validateReleaseVersion.mjs`, `scripts/validateReleaseNotes.mjs` | Canonical version headings, no bracketed Unreleased; published identity/history |
| `tests/release-notes.mjs` | `package.json` test:unit | 27 rejection, four positive, real baked version |

Existing UI, catalogue and source dependencies remain as R145–R147; no new runtime imports or packages. [R147 dependencies](r147-dependency-delta.md) · [R145 dependencies](r145-dependency-delta.md) · [Audit](r148-release-history-audit.md) · [Evidence](r148-validation-evidence.txt).
