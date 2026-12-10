# R146 — affected source and tests

[Static map](generated-file-map.md) · [Audit](r146-manifest-admission-audit.md) · [Evidence](r146-validation-evidence.txt).

- [catalogueArtifactBytes](../../../../scripts/narco/catalogueArtifactBytes.mjs): shared resident exact-extent/EOF reader and bounded bootstrap; existing descriptor and digest consumers preserved.
- [catalogueManifest](../../../../scripts/narco/catalogueManifest.mjs): imports bounded reader and canonical parser; owns metadata filename, byte limit, observed hash and exclusive staging writer.
- [nativeSourceCatalogue](../../../../scripts/narco/nativeSourceCatalogue.mjs): consumes writer. [validateNativeSourceCatalogue](../../../../scripts/narco/validateNativeSourceCatalogue.mjs): consumes bounded reader; no trust claim.
- [catalogue-json](../../../../tests/catalogue-json.mjs) registers [catalogue-manifest-admission](../../../../tests/catalogue-manifest-admission.mjs); actual [PBF integration](../../../../tests/osm-pbf-extraction.mjs) consumes the validator and writer.
- Static inventory regenerated for 879 authored files; manual runtime/native/linkage coverage remains incomplete. No new packages.
