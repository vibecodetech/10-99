# R151 — affected dependency map (scoped, static)

- [releaseHeadingAdmission.mjs](../../../../scripts/releaseHeadingAdmission.mjs) imports node:fs and reads ledger files passed by its consumers; reverse consumers: [validateReleaseVersion.mjs](../../../../scripts/validateReleaseVersion.mjs), [validateReleaseNotes.mjs](../../../../scripts/validateReleaseNotes.mjs), [validateReleaseLedgers.mjs](../../../../scripts/validateReleaseLedgers.mjs). Owns ordered UTF-8 heading admission, not date policy or publication.
- [validateReleaseNotes.mjs](../../../../scripts/validateReleaseNotes.mjs) retains JSON/date/history-floor ownership; [validateReleaseLedgers.mjs](../../../../scripts/validateReleaseLedgers.mjs) retains latest-version/date parity; [validateReleaseVersion.mjs](../../../../scripts/validateReleaseVersion.mjs) retains package/lock/game identity and orchestrates both gates.
- [package.json](../../../../package.json) test:unit adds [release-heading-admission.mjs](../../../../tests/release-heading-admission.mjs), which exercises both gate modules using temporary files. Inherited [release-ledgers.mjs](../../../../tests/release-ledgers.mjs) passes. [release-notes.mjs](../../../../tests/release-notes.mjs) unchanged, not rerun.
- Existing final release consumer [preparePagesRelease.mjs](../../../../scripts/preparePagesRelease.mjs) remains linked through validateReleaseVersion. No application runtime import added.
- Source delta only; [generated map](generated-file-map.md) remains historical until complete candidate recovery and regeneration. No semantic graph completeness claim.

[Audit](r151-continuity-audit.md) · [Evidence](r151-validation-evidence.txt).
