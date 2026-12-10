# R147 affected dependency map — scoped, not full regenerated inventory

| Module | Depends on | Consumer / validation |
|---|---|---|
| `scripts/validateReleaseNotes.mjs` | Node fs, canonical `CHANGELOG.md`, `src/releaseNotes.json` | `scripts/validateReleaseVersion.mjs`, `tests/release-notes.mjs` |
| `scripts/validateReleaseVersion.mjs` | package/lock, `src/releaseVersion.ts`, CHANGELOG, `validateReleaseNotes.mjs` | `package.json` validate and `scripts/preparePagesRelease.mjs` |
| `src/ui/titleChangelogView.ts` | DOM, `ReleaseNote` interface including nullable historical date | `src/ui/hudController.ts`, isolated DOM/HUD wiring tests |
| `src/ui/hudController.ts` | existing dependencies plus `src/releaseNotes.json`, `titleChangelogView.ts` | `src/planet/earthSceneScript.ts`; `tests/browser/title_changelog_hud_wiring.py` |
| `index.html` | `src/ui/titleChangelog.css` | browser layout, isolated component |
| `tsconfig.json` | JSON resolution option | project compiler, full validation pending |
| `tests/release-notes.mjs` | Node stdlib, baked version, canonical changelog, release validator | `package.json` test:unit |
| `tests/browser/title_changelog_ui.py` | real component, releaseVersion, releaseNotes, CSS, TypeScript CLI, Playwright | separate UI gate |
| `tests/browser/title_changelog_hud_wiring.py` | actual HUD, changelog component, version, notes, CSS, CLI, Playwright; explicit fixture-only doubles | separate UI gate; no production graph changes |
| `ui-proposal/apply_title_changelog.py` | exact five preimages and seven new files | continuation operator; validates all preimages before edits |

```mermaid
flowchart TD
  C[Canonical CHANGELOG and version] --> V[Release version preflight]
  J[Bundled releaseNotes JSON] --> N[History validator]
  C --> N
  N --> V
  J --> H[HUD controller]
  H --> U[Title changelog view]
  U --> D[Native modal]
  H --> W[Scoped HUD DOM test]
  N --> T[Unit regressions]
```

Full static/dynamic maps and header remediation remain blocked; these are verified affected edges only, not complete runtime call graph. [Audit](r147-release-notes-audit.md) · [Prior source admission map](r145-dependency-delta.md) · [Hub](../README.md).
