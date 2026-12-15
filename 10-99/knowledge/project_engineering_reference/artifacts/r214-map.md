# R214 dependency delta
[Audit](r214-release-audit.md) · [Evidence](r214-validation-evidence.txt) · [R213 map](r213-map.md)

- [architectureBake.ts](../../../../src/planet/architectureBake.ts) exports architectureContextKey, architecturePacketKey; uses architectureStore.ts and narcoIndexedDb.ts; runtime worker and offline bake share identity.
- [architectureArchiveDisk.mjs](../../../../scripts/architectureArchiveDisk.mjs) uses node fs/path/crypto/zlib; consumers bakeArchitecture.ts, prepareArchitectureArchives.mjs, preparePagesRelease.mjs, [disk test](../../../../tests/architecture-archive-disk.mjs).
- [bakeArchitecture.ts](../../../../scripts/bakeArchitecture.ts) uses world archive, hydrology, elevation, demand, exact identity, archive framing and native disk admission. Publishes immutable binary parts and generated catalogue only after successful batch.
- [prepareArchitectureArchives.mjs](../../../../scripts/prepareArchitectureArchives.mjs) uses [context data](../../../../scripts/architectureArchiveContexts.json), child process, disk catalogue; invoked from package prebuild, emits recovery JSON.
- [preparePagesRelease.mjs](../../../../scripts/preparePagesRelease.mjs) verifies copied architecture alongside raw world assets. Release identity includes architecture catalogue SHA-256.
- package.json test:unit registers new exact local disk test. package.json, package-lock.json, releaseVersion.ts, releaseNotes.json and three changelogs aligned to candidate version.
- Full generated static inventory still historical; hosted knowledge-map workflow required. No claim of full semantic/runtime graph.
