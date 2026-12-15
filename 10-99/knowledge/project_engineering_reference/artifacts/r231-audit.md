# R231 · Canal footbridge grades and water continuity

[Hub](../README.md) · [R230](r230-audit.md) · [Roadmap](physical-world-roadmap.md) · [Tracker](quality-register.md) · [Changelog](../../../../CHANGELOG.md) · [Recording and baseline](https://github.com/vibecodetech/10-99/issues/35) · [Road conflicts](https://github.com/vibecodetech/10-99/issues/34)

## R231 · 0.1.159-alpha · 15 December 2026 · Belize

Explicit Repair & Commit request supersedes staging. Connected canal footbridges now follow both approach heights. Open water and bed ribbons share compatible bend sections. The three recorded spans passed 774 two-way CPU support queries. Player, bank and parcel acceptance remains open. R232 and R233 are the next staged rounds before R234 unless explicitly superseded.

[Audit](r231-audit.md) · [Evidence](r231-validation-evidence.txt) · [Full register](milestone-1-master-repair-register-r231.txt) · [Code map](generated-file-map.md)

### Decision and code paths

The 11:25 recording shows excessive footbridge heights at 00:45 and 03:27. [Road construction](../../../../src/planet/chunkRoadBuilder.ts) supplies resolved approaches through [bridge context](../../../../src/planet/chunkBridgeBuilder.ts). The prior generic 5.35 m highway clearance produced 314% and 279% slopes. [Canal grade](../../../../src/planet/canalFootbridgeGrade.ts) checks a finite transverse open channel, the absence of a crossing ground vehicle axis and exact pedestrian keys on both banks. The linear chord minimizes peak grade while preserving these heights. [Pedestrian geometry](../../../../src/planet/chunkPedestrianBridge.ts) uses the same stations for mesh, rail barriers and deck support and omits unverified highway columns on admitted spans. River grades, integrated walkways and the dedicated highway profile retain priority. Missing context retains the old profile and requires review. No changes to input controls, datasets, external calls or persistent ownership. Ground axis checks do not certify full vehicle envelopes.

[Channel construction](../../../../src/planet/chunkChannelGeometry.ts) previously ended adjacent quads on independent normals and height samples. [Section planning](../../../../src/planet/channelRibbonJoins.ts) shares a curvature-adjusted datum and miter between compatible equal-width oriented open segments within one way. The 49% run bound prevents adjacent miters consuming the full length. Ambiguous branches, sharp bends, covers, unequal stages and natural rivers retain existing geometry. No arbitrary terminal fill. Wall corners and terrain masks are independent. Planning uses a transient endpoint index linear in segment count. Crossing tests scan local segments per pedestrian bridge. No frame timing claim.

### Evidence and next work

[Runner](../../../../scripts/validateGeometry.mjs) executes [recorded crossing regression](../../../../tests/canal-footbridge.ts) and [water and bed regression](../../../../tests/channel-ribbon-joins.ts) as subprocesses. The first test verifies emitted center vertices, triangle height, registry selection, two-way support at 10 cm spacing and the highway control. North Front has a 2.98 mm higher sidewalk at one shared endpoint. The initial single-height assumption failed there. Separate deck and highest reachable triangle assertions retain 1 mm precision and check the landing step independently below 1 cm. The second verifies corner identity, floor placement, winding, order and rejection controls. The static map covers literal imports. The runner relationship is dynamic. Sizes in the map include comments. chunkRoadBuilder.ts has 438 nonblank noncomment lines. Extract its bridge pass before expansion.

Walk each span from both paths with flight disabled. Check both edges, railing contacts and approach continuity. Inspect water bends at low altitude and after reloading. The earlier cloud browser lacked WebGL 2. No interactive or owner acceptance inferred. Use the issue timeline for deployed evidence. Revert the release as a unit to roll back. No persisted migration.

R231-D1 · Footbridge height. CPU verified, player pending. See #35 and tests/canal-footbridge.ts. Preserved vehicle and inland river branches.
R231-D2 · Open bend water and bed seams. Synthetic geometry verified. Mortuary Lane ends, wall corners, foundations, terrain and runtime transitions remain open.
R231-G1 · #34 reproduced 3,992 misses on 57 ways. Three isolated service records and 69 clearance decisions remain under review. No parcel edits.
R231-V1 · Test North Front and both Eve crossings on foot, inspect Daly Street and Hydes Lane from water level. Verify rail contact and clearances.
R231-V2 · Recheck Colón coverage and post-teleport water after settling. No source expansion in this change.
Inherited 139 requirements, 118 aliases, 8 partial, zero formally accepted. No ETA or measured milestone percentage.
