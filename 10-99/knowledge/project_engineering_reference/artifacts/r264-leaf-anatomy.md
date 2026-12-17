# R264 — Botanical leaf attachment and anatomy candidate

Status: staged round 1 after R263. Baseline 84e949283d1dbc064c44b6f0f093553bccf1f9de, 0.1.179-alpha, Cloudflare build 6e93aad6-46c4-4766-a30d-49fa12988da0 success. Live release.json confirms same SHA, 104 world files, 196 production files, unchanged world manifest a1cf73202d364beb3e5824bafd7a06a698b34f42471ac67dc1dba0c5c39b4137.

## Root cause and scope

The owner supplied a Belize mangrove diagnostic illustration (Library image(20261217-164403).webp). R263 compact canopy shoots made 10 four-triangle folded silhouettes without individual petioles; fertile shoots had partial anatomy, and the Earth LOD directly emitted oversized generic sprays. All these paths now use species profiles and actual twig-relative nodes and direction frames. Capped petioles coincide with upper lamina bases. Compact and detailed leaves have differently colored lower faces; they include shaped apex, curved blade and highlighted midrib. White and buttonwood have raised paired glands; red terminal shoots have stipules. Detailed leaves add vein marks and stylized visible red cork dots/black salt flecks. The underside coloration approximates black mangrove hairs; individual hairs, leaf physiology, physically fused leaf/twig topology and surveyed exact dimensions are not implemented. Lower-detail leaf geometry approximates the outline. Existing static exports are unchanged. Species profiles are representative rather than site measurements.

The canopy has four leaves per compact shoot and retains every other existing seeded shoot transform. Detailed flowering shoots retain eight leaves. This change trades canopy density for anatomical shape within the existing forest triangle budget; visual and LOD acceptance open. Branch random sequence preserved. Earth LOD places clusters directly on real fork segments. Native geometry uses no new libraries.

## Sources

- Owner reference supplied December 17 2026, Library ID libfile_a77f4167056881919d27fd229a310994.
- USDA Forest Service, Guide to the Ecological Systems of Puerto Rico (red/black opposite leaves, underside and glands): https://data.fs.usda.gov/research/pubs/iitf/iitf_gtr_35.pdf
- UF/IFAS red mangrove: https://edis.ifas.ufl.edu/publication/FR460
- UF/IFAS black mangrove: https://edis.ifas.ufl.edu/publication/FR321
- UF/IFAS white mangrove: https://edis.ifas.ufl.edu/publication/FR325
- UF/IFAS buttonwood: https://edis.ifas.ufl.edu/publication/ST179

## Dependency and validation map

[Leaf anatomy](../../../../src/botany/leafAnatomy.ts) depends on [habitat](../../../../src/botany/habitat.ts), uses [PlantMesh](../../../../src/botany/plantMesh.ts) as type-only writer, consumed by plantMesh and [tree](../../../../src/botany/tree.ts). Tree consumers: Pocket forest generator, Earth biome foliage layer, asset placement. [Test](../../../../tests/leaf-anatomy.ts) wired into [package unit gate](../../../../package.json). [Prior audit](r263-woody-paths.md) · [Blade audit](r262-blades.md) · [Hub](../README.md).

Local scoped strict TypeScript PASS; 48 independent attachment/geometry checks (fixtures), 12 shoot builds and invalid paired count PASS; 36 woody trunk fixtures PASS; eight blade connectivity fixtures PASS; Pocket botany four coastal profiles/six other asset classes/Earth overlay PASS. Default forest 2,850,176 triangles vs R263 2,384,328 (+19.54%), below hard existing 3,200,000. Full exact checkout hosted build NOT RUN for candidate, visual and frame-time acceptance NOT VERIFIED. CPU integration used recovered R256 consumer tree and exact R263 changed botanical source. No production release or changelog bump until authorized commit.

## Smoke and open items

Regenerate each specimen. Inspect paired or alternate petioles, underside, apex, glands and branch attachments from multiple angles. Compare foliage coverage and frame time in Pocket and Earth. Verify export snapshot and reimport. Red/black microsurface features and precise real-world leaf measurements pending. Woody Boolean fork union and collision remain open. All previous geographic defects remain governed by the historical Master Repair Register; no closure claimed.

## Owner-authorized release checkpoint

Explicit commit requested after R264. Verified all six recovery-package SHA-256 entries and byte equality with working copy; reran 48 anatomy fixtures, 12 shoot builds, Pocket botany (2,850,176 triangles), 36 trunk fixtures, eight blade fixtures and scoped strict TypeScript: PASS. Synchronize version 0.1.180-alpha, package lock, bundled notes and all three changelogs without dependency updates. Hosted build and runtime acceptance remain pending at publication. [Tracker](https://github.com/vibecodetech/10-99/issues/37).
