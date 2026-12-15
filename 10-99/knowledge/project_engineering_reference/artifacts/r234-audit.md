# R234 — Continuous land sheet and engineered canal ownership

[Hub](../README.md) · [R233](r233-audit.md) · [R232](r232-audit.md) · [Roadmap](physical-world-roadmap.md) · [Tracker](quality-register.md) · [Evidence](r234-validation-evidence.txt) · [Register](milestone-1-master-repair-register-r234.txt) · [Map](generated-file-map.md) · [Changelog](../../../../CHANGELOG.md) · [Open visual issue #35](https://github.com/vibecodetech/10-99/issues/35)

## Baseline and video
R233 HEAD 4ce9e9df812ea109549afbf7c5c30bde192c7bcb; 0.1.161-alpha. Owner recording 2026-12-15 171640, 254.933313 s, 1918x952, 30 fps. 32 sampled frames reviewed at approximately eight-second intervals. Repeated green downward triangular terrain artifacts beside engineered canals and approaches; interrupted banks, exposed foundations, irregular crossings and shorelines. Free-flight sequences do not establish grounded collision failure. R233 canal geometry, coping and CPU walking evidence remain historical; visual acceptance is open.

## Root cause and repair
The local heightfield sampled carved canal beds before its shader discarded fragments within the constructed-canal mask. Hidden lowered vertices can deform visible triangles outside the mask at 4.84375/9.6875 m grid pitch. This is a reproducible source-level mechanism, not proof that all video artifacts have this single cause.

- [channelTerrainProfile.ts](../../../../src/world/channelTerrainProfile.ts): shared channelForTerrainPatch policy suppresses canal carving only when a constructed canal mask owns the sampled vertex.
- [terrainSampleCore.ts](../../../../src/geospatial/terrainSampleCore.ts) and [geospatialPipeline.ts](../../../../src/geospatial/geospatialPipeline.ts): opt-in local presentation policy; default sampling and physical terrain remain unchanged.
- [microTerrainGeometry.ts](../../../../src/planet/microTerrainGeometry.ts) and [localEnvironment.ts](../../../../src/planet/localEnvironment.ts): pass immutable local chart coordinates through base and boundary probes; mask lookup is consistent with rendering. Existing bed, source elevations and natural waterways are not replaced.
- [canal-terrain-cutout.ts](../../../../tests/canal-terrain-cutout.ts), [terrain-physical-projection.ts](../../../../tests/terrain-physical-projection.ts), [micro-terrain-seating.ts](../../../../tests/micro-terrain-seating.ts), [validateGeometry.mjs](../../../../scripts/validateGeometry.mjs): targeted regression and integration checks.

## Clay-like terrain architecture
Target: a continuous editable height surface with constraint-preserving local deformation, smooth transitions and explicit retaining-wall/shoreline boundaries; common render/collision surface authority; deterministic versioned L2 deformation records, LOD seam continuity and independent collision measurements. Do not smooth away real cliffs, engineered kerbs, canal beds or surveyed terrain. R234 only removes one destructive interaction in the current local terrain pipeline, not a finished sculpting engine. A native continuous deformation solver, persistence, LOD validation and interactive tools remain planned.

## Gates
Standalone pure regression and helper strict typecheck passed; complete application typecheck, full geometry suites, browser/GPU validation, deployed SHA and owner acceptance not verified. Local clone unavailable due to DNS; connector-based edits used. Full map regeneration not run. Original private video not uploaded to GitHub; digest and findings retained in evidence. No closure of existing geometry/road/building/shoreline defects. Release candidate only; existing hosted build gates retained.