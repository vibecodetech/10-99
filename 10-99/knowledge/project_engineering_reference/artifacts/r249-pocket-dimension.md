# R249 — Pocket Dimension creative workspace foundation

16 December 2026 America/Belize. Parent 1570db7c052483985714fae4ef5ef902d33f0767 R248. Owner expressly authorized one-shot implementation and commit. Candidate 0.1.171-alpha. [Hub](../README.md) · [R248](r248-breakline-audit.md) · [Changelog](../../../../CHANGELOG.md).

## Baseline and architecture
Read pinned branch startup, title HUD, scene lifecycle, network guard, architecture bake, package and release gates. Parent workflow query returned no runs and combined-status query returned no statuses; do not infer PASS. Historical R248 evidence records R247 deployed and terrain precision acceptance open. Full local Git checkout is blocked by github.com DNS; no claim of full baseline or new browser validation. No permanent geographical data, runtime cache, collision or terrain changes.

Mode query `?mode=pocket` enters isolated desktop Three.js scene before Earth repository init/XR; return navigates to ordinary title. Reuse current Three.js dependency, metric local frame and materials. No runtime geographical requests. This is a local-only authoring surface, not authenticated admin authority. Only explicit future validated deployment may write shared Earth.

## Implemented candidate
- Independent named asset/environment workspaces, revisioned saves, reload, copy, delete confirmation, portable validated JSON import/export.
- Box, sphere, cylinder, cone and thin ground slab; orbit/pan/zoom, click selection, numerical position/rotation/dimensions, color/roughness/metalness, wireframe, frame, duplicate, delete and 50 object-history undo steps.
- Local immutable versioned library snapshots, reopen copy, GLB export of authored geometry/materials excluding view helpers.
- Validated schema, finite numeric ranges, limits 500 objects/40 workspaces/80 snapshots, explicit stale save and quota errors, unsaved navigation protection. Browser-local storage is quota-limited and not a cloud backup or transactional cross-tab lock.
- Primitive scale is in metres; right-handed Y-up, XYZ Euler degrees; no claim of real-world reconstruction accuracy.

## Boundary and roadmap
Planned: authenticated roles/server storage, import existing Earth feature or arbitrary GLB, full mesh/vertex editing, transform gizmos, terrain sculpting, lights/textures, physical player/vehicle simulation, collision/LOD generation, versioned project-controlled asset registry, georeferenced WGS84/ECEF placement and rollback with independent mesh/collision acceptance. Local snapshot publication is not world deployment. No direct Earth mutation until an approved version passes construction validation. Preserve existing world streaming and source provenance. No new dependency.

## Bidirectional dependency delta
- [index.ts](../../../../src/index.ts) consumes [pocketStudio.ts](../../../../src/pocket/pocketStudio.ts) via lazy mode entry; [hudController.ts](../../../../src/ui/hudController.ts) navigates to that entry.
- [pocketStudio.ts](../../../../src/pocket/pocketStudio.ts) owns UI/draft and consumes [pocketModel.ts](../../../../src/pocket/pocketModel.ts), [pocketStore.ts](../../../../src/pocket/pocketStore.ts), [pocketViewport.ts](../../../../src/pocket/pocketViewport.ts), [pocketStudio.css](../../../../src/pocket/pocketStudio.css) and release version.
- Model consumed by store, viewport, studio and [tests/pocket-dimension.ts](../../../../tests/pocket-dimension.ts). Store consumed by studio/tests, viewport consumed by studio; external Three.js OrbitControls/GLTFExporter only.
- [package.json](../../../../package.json) registers regression within existing unit gate; no existing test removed. Release version, lock, notes and ledgers advanced together.
- Full generated inventory regeneration not run locally; scoped dependency delta is explicit, not a substitute for full graph.

## Acceptance / smoke
Registered CPU regressions: schema, duplicate identities, invalid numbers/materials, count limits, persistence reload, independent saves, stale revisions, immutable snapshots, copy identity, quota and corrupt-data failures, deletion preserving snapshots. Exact model/store/test blobs independently reconstructed and Git hashes verified: 2e22fc5975200391e2fb888492687459043cb892, 9208234ba5296c3fdb01fb56d72e45f0c3775c76, dd2c63d04ac37c844b5af7ea82edd7a4142bea5e. Local tsc 5.8.3 strict noEmit target es2022 nodenext passed on model/store. Node 22.16.0 experimental native type stripping/transform ran the registered test successfully (exit 0). Full typecheck/build, CI/deployment, real WebGL and owner acceptance remain unverified. Final UI audit preserved focused field DOM on object changes to avoid losing pending clicks; browser verification pending. On desktop: title -> Pocket Dimension -> new asset -> add box, resize/rotate/color -> orbit -> save -> reload -> verify; create environment and verify isolation; undo/redo; publish v1, edit/save/publish v2 and reopen v1 copy; export JSON/GLB, reimport JSON; return to Earth and verify original geographical state. Test quota, invalid import, concurrent tab and unsupported renderer separately. No owner acceptance credit until real evidence.
