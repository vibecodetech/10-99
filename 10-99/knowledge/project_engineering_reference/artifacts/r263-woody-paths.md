# R263 woody bend continuity

Owner screenshot of 0.1.178-alpha shows rim steps and openings along the bole and a lateral limb. R262 corrected blade indexing; it left the independent two-ring woody segments in place. Adjacent pieces chose different frames and restarted their taper. Tree construction now sweeps each full trunk, main limb, curved root and prop-root fork through shared cross-sections. One radius and frame at each bend replaces separate segment rims.

[Tree generator](../../../../src/botany/tree.ts) → [batch writer](../../../../src/botany/plantMesh.ts) → [transported sweep](../../../../src/geometry/continuousSweep.ts). Existing seeded branch coordinates and shoot transforms remain the construction inputs. Independent woody paths intersect at forks. Fused branching solids, collision and owner close-up acceptance remain open. Previously exported static meshes retain their original vertices.

[Production regression](../../../../tests/woody-paths.ts) PASS on six species × two detail levels × three seeds. The test finds the emitted base cap and walks actual mesh adjacency to the crown, checking two incident faces per trunk edge. Strict scoped TypeScript, leaf connectivity and Pocket botany integration PASS. Default forest 2,384,328 triangles versus 2,376,770 previously. Performance timing and visual acceptance pending. Smoke a regenerated tree from the screenshot angle, especially the trunk bends and left limb.

[Parent audit](r262-blades.md) · [Sweep validation](r261-versioned-build.md) · [Hub](../README.md) · [Changelog](../../../../CHANGELOG.md)
