# Stage 1 — world scaling and dimensional accuracy

**Current checkpoint:** [R138 continuation state](continuation-state.md) controls current status, open gates, source authority and next-task order. Earlier dated evidence is historical; do not treat prior validation as fresh R138 evidence.

## R114 — current native binary64 migration contract

The owner-approved seven-phase roadmap now controls sequencing, with global precision and physical scale audit first. Preserve all 15 earlier dimensional milestones and all 139 requirements / 118 aliases as historical acceptance scope. Native FP64 migration enables physical measurements but is not acceptance; historical quota/deployment status below is not current. Read [native renderer ADR](native-renderer64.md), [precision audit](numeric-precision-audit.md), [terrain storage](native-terrain64.md) and [controlling roadmap](physical-world-roadmap.md). Earlier revision-specific evidence below remains historical; it does not describe a compliant native game.

Status at 2026-11-29 Belize time. Equal-weight engineering checklist, **6/15 = 40%**; PASS refers to scoped engineering fixtures, not owner acceptance or worldwide survey. Production main `01661844ff4c6bcd1c0f06455bcd06f8f3cc5e6f` v0.1.36, 47/47 geometry; all three local browser suites failed. Earlier candidate `f4ddac11ae43cf2335802bcca0eff2afc8a6aa29` 48/48 geometry, startup latency issue #13. Remediation `7fdba89ff10d0d90167c9e8851e7f0c40b665c8e` full CI blocked by ci_quota_exceeded; MR !1 draft. New candidate v0.1.38 adds local settlement ground/occupancy; 49 geometry suites registered, not run. Separate MR !2 `d9882a505254e889d262d95614e9ce3f4b849df6` handoff guard remains unmerged and quota-blocked. Repair timer observed disabled; no schedule change.

| # | Milestone | Status / evidence and remaining gate |
|---|---|---|
| 1 | WGS84 local measurement | PASS scoped differential fixtures v0.1.34 |
| 2 | Detailed construction scaling | PASS scoped projection/width fixtures v0.1.34 |
| 3 | Collision measurement | PASS scoped geometry fixtures v0.1.34; gameplay outstanding |
| 4 | Camera obstruction | PASS scoped finite contact fixtures v0.1.34 |
| 5 | Character spawn/slope | PASS scoped physical offset fixtures v0.1.35 |
| 6 | Vehicle positioning/probes | PASS scoped physical offset fixtures v0.1.35 |
| 7 | Terrain dimensional accuracy | Partial; 47/47 prior geometry PASS; DEM datum, support and actual terrain fidelity open |
| 8 | Hydrology and waterways | Partial/blocked; 48/48 prior candidate PASS, startup latency and latest candidate CI quota unresolved |
| 9 | Legacy settlement scaling | Partial implementation; physical ground/occupancy chart wired, new fixture registered. Full validation, fallback mesh support, provisional layouts and shared atlas/minimap context open |
| 10 | Remaining projections | Open; atlas/minimap/overview and other consumers |
| 11 | Vertical datum reconciliation | Open; source-specific DEM/geoid provenance and conversion |
| 12 | Independent building dimensions | Open; measured reference assets and actual mesh comparison |
| 13 | Independent civil dimensions | Open; measured roads, crossings, bridge/channel geometry |
| 14 | Polar/antimeridian topology | Partial local chart and hydrology fixtures; global topology open |
| 15 | Physical/gameplay acceptance | Open; exact deployment, player/developer traversal and owner acceptance |

No scope deletion. Startup issue #13 remains a production integration blocker; do not bypass CI or merge candidate without appropriate validation. Independent bounded source work can continue on the existing engineering branch while quota is unavailable, with explicit NOT RUN status, no production change and no invented survey or test results. Next restore authorized validation capacity; run exact candidate engineering, startup traces and browser tests; address underlying latency and regressions. Atlas projection and other remaining work follow dependency order. See [geodesy-physics](geodesy-physics.md), [continuous repair](continuous-repair-loop.md), [unified construction](unified-construction.md), [validation](validation.md).

### v0.1.39 owner recording response
Cloudflare preview 9338004e-8216-4cc0-a87f-365735706b75 exact 85931506e54dc865410e8648e4e7aaeab4529c93 passed 49/49 geometry and deployed v0.1.38; owner recording shows unresolved performance and location fidelity. National DEM refresh slice advances milestone 7 but does not close it. 50th fixture registered, validation pending. See MS1129 recording register; 6/15 scoped PASS remains. GitLab quota blocked; Cloudflare preview independent; browser and owner acceptance open.

### Latest validated engineering baseline
v0.1.39 SHA cd582c978f0addb2fabdb88fecdfe6f3b3e69338: Cloudflare 50/50 geometry PASS and preview deploy; national DEM cache, actual Macal shared provisional stage fixture pass. v0.1.38 settlement fixture included in successful gate. Milestones 7–9 and 11 remain partial (source resolution, survey, datum, physical parity and latency). 1–6 scoped PASS unchanged, 6/15 = 40%; 10,12,13,15 open, 14 partial. v0.1.40 height/atlas equivalence fixture registered; validation pending. No change to geographic accuracy or owner acceptance claims.

### v0.1.42 owner scale and road appearance
Source candidate adds explicit customary source length normalization and a dedicated unpaved-road render path with identical physical support. 52 geometry suites registered; exact Cloudflare validation pending. Existing source packs remain immutable. Official historical 92.1-mile Belize City–Santa Elena distance and Mile 92 chainage, BNSDI map and acre contract recorded in world-reconstruction.md. No route graph distance, surveyed parcel, marker placement, global geometry or owner acceptance established. 6/15 scoped checklist remains unchanged.

### v0.1.45 candidate
v0.1.43 and v0.1.44 Cloudflare exact previews validated (53/53 and 54/54 geometry); v0.1.44 immutable https://7e6e84d8-10-99.10-99.workers.dev. v0.1.45 long road grade spacing and continuous paint phase improve physical road/terrain continuity, 55 suites registered, exact validation pending. No new survey, cadastral/milepost import or owner acceptance; 6/15 scoped PASS remains 40%. All 15 milestone gates retained.

### v0.1.46 candidate
v0.1.45 exact Cloudflare 55/55 geometry and preview PASS. Shared building/compound ground datum, checked alternate ordinary doorway and denser bounded interior terrain probes improve milestones 7 and 12 without closing survey or gameplay gates. 56 suites registered, exact validation pending. 6/15 scoped PASS unchanged; no source data import or owner acceptance.

### v0.1.47 owner smoke
v0.1.46 Cloudflare build 23f8eb1f-2b73-43ad-b74b-e0fb389c6bd9 succeeded, owner recording MS1424 FAIL visual and source fidelity. v0.1.47 finite street frontage and median crossing cuts improve 9/12/13 but do not close milestone gates. 57 suites registered, exact validation pending; 6/15 scoped PASS remains 40%. No owner acceptance or source pack update.

### v0.1.48 candidate
v0.1.47 exact Cloudflare success and preview https://ae19509d-10-99.10-99.workers.dev. v0.1.48 bounded connected-storey search and wet mask edge correction advance 7/12/13; 58 suites registered, validation pending. 6/15 scoped PASS remains unchanged; no new survey, actual owner acceptance or complete overlap/holes closure.

### v0.1.49 comparison candidate
v0.1.48 exact Cloudflare PASS 58/58, preview https://72b06510-10-99.10-99.workers.dev. Owner comparison of v0.1.47 FAIL; MS1453 retained. v0.1.49 explicit concrete road material and reviewed library frontage only. 59 suites registered, exact validation pending. Stage 1 scoped 6/15 remains 40%; no survey, full code-map or owner acceptance.

### v0.1.50 candidate
v0.1.49 exact FAIL 55/59, material-batch probe repairs and reference-backed missing-width defaults in v0.1.50; 60 suites pending. Scoped 6/15 (40%) unchanged. No measured library dimensions, acquired parcel polygons or visual acceptance.

### v0.1.51 candidate
Historical four-lane corridor semantics and exact observed canal end physical candidate; 61 suites registered, exact validation pending. 6/15 scoped PASS unchanged. Source parcel/road widths and actual owner acceptance remain open.

### v0.1.52 candidate
v0.1.51 Cloudflare 61/61 PASS. Owner supplied imagery measurements; new finite pavement, false median removal and support candidate; 62 suites pending. Stage 1 scoped 6/15 unchanged; no cadastral or owner acceptance.

### v0.1.53 candidate
v0.1.52 exact Cloudflare FAIL (typecheck); other gates NOT RUN. v0.1.53 fixes apron coordinate contract. 62 suites pending; 6/15 scoped PASS unchanged.

### v0.1.67 manual-to-hourly handoff (2026-11-29)
Validated v0.1.66 8f4cae9a5057d6fbc13304ddbb5f54b59a619779 Cloudflare fb4df52a-8741-4574-a736-39db05df4a5d PASS 73/73. Candidate v0.1.67 advances M13 civil continuity and M03 physical support; M01–M06 scoped PASS unchanged, 6/15 (40%); 74 registered pending. All 15 gates, ten stages and recording requirements retained. Manual and scheduled sessions refresh live HEAD and exact Cloudflare result before new writes; hourly report read-only. Cloudflare-only validation; GitLab source storage and commits only, no GitLab CI. Next: repair failed build first, otherwise variable-width median sections with real edge clearance and independent mesh/support tests, then curved sidewalk returns, terrain/drainage and remaining queue. No survey, generated map or owner acceptance; no production change.

### v0.1.68 handoff
v0.1.67 exact cb70f98e003810ace927238cd812796596a1ade2 Cloudflare 5f01a2ac-624c-4522-bdd6-6d699de39a47 PASS 74/74 preview https://c6d56098-10-99.10-99.workers.dev. Candidate v0.1.68 bounded narrow varying widths advances M13/M03; 75 registered pending. 6/15 scoped PASS unchanged, all ten stages and 15 gates retained. Next verify exact Cloudflare, repair any failure first; then prioritize real curved sidewalk returns and junction openings or actual mitered median edge clearance. Preserve wide approved median, continue terrain/drainage, performance, architecture and underground queue. No owner acceptance, full generated mapping or survey. Cloudflare-only validation; GitLab source/commit only; no production change.

### v0.1.69 handoff
v0.1.68 exact ea3f7bbdb28eb93bc0a4cb8181934a216e51b96d Cloudflare 6fa4a523-18db-4ba0-9f8c-f4736fd43597 75/75 PASS; exact https://8665b4bb-10-99.10-99.workers.dev. v0.1.69 finite tangent sidewalk corner return candidate advances M13/M03; 76 registered pending; M01–M06 scoped PASS unchanged, 6/15 (40%). All ten stages and gates retained. Owner combined playtest target v0.1.73 (five releases after .68), not guaranteed closure. Next verify exact Cloudflare, repair any failure before further writes; then natural roadway intersection geometry, remaining median/roundabout continuity, terrain/drainage/canal integration, combined regression repairs, subject to evidence. Remaining architecture, performance, underground and full inventory retained. Cloudflare only validation; GitLab source storage only; no production change.

### v0.1.70 handoff
v0.1.69 exact 7857816559406e0d55014bd74b6f123270e32120 Cloudflare 26a4d68e-1fec-4d23-9fb1-3e6ca5349f47 PASS 76/76, preview https://c80cc7db-10-99.10-99.workers.dev. Candidate .70 advances M13/M03 finite road apron, 77 registered pending. 6/15 scoped PASS unchanged; all ten stages retained. Owner .73 combined playtest target, 2/5 commits since .68. Next validate .70; repair failures first; remaining median/roundabout continuity and corner obstacle broad-phase optimization, terrain/drainage/canal, integration as evidence permits. No survey/owner acceptance/full map; Cloudflare only validation, GitLab source/commit only, production unchanged.

### v0.1.71 handoff
.70 cbf8c6f89659c6fa43a8cc236a6cf8acc17d40e6 Cloudflare 716d21ab-e17a-4d0c-a2d9-6784a8fd0437 PASS 77/77, https://65ef6018-10-99.10-99.workers.dev. Owner .69 MS212549 visual FAIL; issue #14 note 4351679324, audit in recording register. .71 candidate finite measured-ring approach sidewalk recovery plus actual archived route regression; 78 registered pending. 6/15 scoped PASS unchanged. All 10 stages/15 gates remain. Next verify exact .71 Cloudflare; failures first; actual route median/splitter gaps and roundabout perimeter connections, then terrain/drainage/canal integration and combined regression/performance. .73 playtest target provisional, no claim of visual acceptance. No survey/full generated mapping/production change. Cloudflare only validation.

### v0.1.72 handoff
Predecessor 104875848103f55c5cdf9baef6472852c86111c9 Cloudflare 13881357-48ae-4e7c-acf8-5b3a03cb3be3 PASS 78/78, https://8690c9fa-10-99.10-99.workers.dev. G08/G09 obstacle index candidate; exact validation pending. 6/15 unchanged, all stages and defects retained. Next verify exact build, then actual splitter/median and terrain repairs. Owner visual acceptance open.

### v0.1.73 G02 candidate
Predecessor 49f2746807e101165fbbc5a0dfba38408c9b01df, Cloudflare dab0cae3-09da-418f-87ec-56cadb1e6bb6 PASS 78/78, https://135847e5-10-99.10-99.workers.dev. Shallow narrow median taper candidate; exact build pending. 6/15 unchanged, all stages/gates/recording requirements retained. Next verify exact SHA, then actual recorded-route splitter/median geometry and owner smoke. No production change.

### v0.1.74 G02/G04 candidate
Predecessor 49ca904f3ceb74f99d23aac8e830afb36d4e587c, Cloudflare 5d653f36-4baa-4a47-b31e-5db4565ce433 PASS, https://e1509afb-10-99.10-99.workers.dev. Reject vertically incompatible inferred medians before sidewalk mutation; candidate validation pending. 6/15 unchanged; all ten stages, 118 requirements and defects retained. Next exact build, then recorded-route splitter construction and owner smoke.

### v0.1.75 manual-to-hourly handoff (2026-11-30 04:10 America/Belize)
.74 ae736a71bf9437b976851dc88bfec06aab5b2248 Cloudflare 70f5a4c8-0461-4d6a-9d9a-22da95887739 PASS 78/78, exact https://2f0137d0-10-99.10-99.workers.dev. Scheduled .72–.74 successful. Candidate .75 addresses M13/M03 and G02 via exact archived northern approach width precedence; 79 registered pending, 6/15 scoped PASS unchanged. .73 playtest target exceeded, .69 visual FAIL and newer owner acceptance NOT VERIFIED. Next exact .75 validation first; then actual finite exterior median/splitter recovery, including observed island/road boundary clearance, and terrain/drainage/canal defects. All ten stages, 15 gates, 118 requirements retained. No survey, full generated map, autonomous browser or production change. Cloudflare-only validation.

### v0.1.76 handoff
.75 exact c2ecac62b3585528718148cc90cd671b20051f2e Cloudflare c89f79d4-683f-4824-b3ef-8b02548ee220 PASS, https://fa454e97-10-99.10-99.workers.dev. Retrospective audit AUD-01–08 in world-reconstruction.md/recording-audit-register.md. Candidate .76 fixes explicit open-drain median conflict; 79 suites registered pending. 6/15 scoped PASS unchanged, all 10 stages/118 requirements retained. Next verify exact .76; if PASS prioritize AUD-02 grade consistency, then finite exterior splitters and other high findings with actual-route evidence. Owner .69 FAIL and newer visual acceptance NOT VERIFIED. Cloudflare-only validation, no production change, full dependency regeneration outstanding.

### v0.1.77 AUD-02
.76 a2acc8f27dc0f3619fc220e559cbc085b92833ed Cloudflare cc2818bc-06a9-4ba2-988a-82c4b6ec99b8 PASS 79/79, https://fd0ebed5-10-99.10-99.workers.dev. Before: horizontal-only approach median cuts. Candidate: shared finite grade compatibility including layer offsets preserves pedestrian geometry/support beside incompatible roads; same-grade cuts retained. Ground/overhead/collision ownership agrees through existing builder, constant endpoint work. Grade controls and archived route mesh/ray/support retained; exact validation pending. G01/G02/G09 open, owner acceptance unverified, 6/15 unchanged, ten stages/118 requirements retained. Next verify build, then AUD-03 or splitter repair. No new footage or survey.

### v0.1.78 AUD-03 candidate
Predecessor .77 f27fca256d93e169bd3bcf505c17ab04a382c678 Cloudflare 1705c2fa-49ba-43a5-8dd9-39ff329ede4b PASS 79/79, https://f9e1fd2f-10-99.10-99.workers.dev. G01/AUD-03: replace all-vertex grade rejection with finite triangle clipping to junction grade slab. Ground/overhead: subtract only locally compatible pavement; collision: identical residual triangles, no extra support under subtraction. Grade threshold provisional, road-road union/terrain grading still open; constant bounded clipping per indexed triangle. Added sloped mesh/ray/support positive and negative probes, exact validation pending. 6/15 unchanged; all ten stages, 118 requirements and owner acceptance remain open as previously recorded. Next verify exact build then address splitter islands/AUD-04. No new footage reviewed.

### v0.1.79 handoff
.78 exact d02921c467f16c2a0d7c4b47d923cfc4efdcb759 Cloudflare 9d6ca59f-cb1a-4b1f-b213-a99a64bc1e6e PASS 79/79, https://210aef20-10-99.10-99.workers.dev. AUD-01–03 automated PASS, .79 AUD-04 candidate full-width/grade/final-cut containment; 79 registered pending. 6/15 scoped PASS unchanged; 10 stages/118 requirements retained. Next exact .79 validation first, then AUD-05–08 and actual splitter/terrain/roundabout work, architecture decomposition and actual-route evidence. No owner acceptance, full mapping, survey or production change. Cloudflare only validation.

### v0.1.80 handoff
.79 exact 659f8298e12595762c550f5acd5878cad31b994e Cloudflare cc746124-62bc-4a09-8331-7354c1ec3e1a PASS 79/79, https://802b5962-10-99.10-99.workers.dev. AUD-01–04 automated PASS. .80 candidate AUD-05/09/12 finite actual road footprint, local grade and taper-aware cut; 80 suites pending. 6/15 scoped PASS unchanged; ten stages/118 requirements retained. Follow-up audit #14 note 4355355618 recorded; AUD-06/07/08/10/11/13, ARCH-01–03, QA-01 open. Verify exact .80 first; repair any failure without weakening tests. Then roundabout full footprint, bounded recovery, final ownership and actual route splitters/terrain. No owner acceptance/full map/production change; Cloudflare only validation.


## R128 — bounded shared road corridor admission

R128 audits the exact R127 archive/tree and prior orientation/civil behavior; no new defect reproduced in that tested numerical scope. Within active Phase 1, replace isolated-strip-only admission with shared `validateGridFootprint` for finite explicit road corridors. `buildStrip` delegates to the same single-band path; private `stripConstruction.hpp` draft is only consumed by the single-strip and corridor constructors, and cannot be published before final admission. `corridor.hpp/.cpp` accept station-major WGS84 boundaries with explicit ellipsoid heights, ordered semantic bands, feature/source key and digest, role and bounded total IDs/triangles/edge/radius/sweep policy. Validate actual ECEF cross-band seams, all positive common-chart faces and the complete perimeter including terminal intermediate vertices. Owner divided-road policy requires equal opposing groups of >=2 supplied lanes per side, contiguous lane groups, one distinct median; reject interior sidewalks and missing/invalid lanes rather than widening or inventing source data. Direction ordering is independent of driving side. The archived Central American Boulevard fixture uses records w_375406276 and w_25981989 (both stored width 7 m), interpolated source centrelines and controlled derived 3.5 m lanes, 1.5 m sidewalks, 2 m ellipsoid height and visual-only median role, not surveyed widths/grades or real median classification. All 28 faces/24 vertices compared to independent ECEF oracle; 14 visible probes, 12 solid probes, 2 visual-only physical misses, 12 cross-band seam cells. Measured carriageway widths 7.0000021925–7.0000021960 m, derived median gap 3.3153906652–3.4874530119 m. Independent translated strip is individually admissible but rejected as an inconsistent corridor; 17 negative controls, undivided lane, exact terminal uint64 ID, five synthetic 3+3 dateline fixtures with reverse direction ordering PASS. All 18 GCC/Clang/nonrecovering ASan+UBSan configurations across renderer, terrain, support, civil, orientation and corridor PASS; 407304 orientation checks, 9 source-only geometry, 3 dependency-free unit, 5382 world records, release consistency, precision inventory controls and synthetic recovery PASS. Strict precision FAIL; locked web/typecheck/build, browser, GPU and actor acceptance NOT RUN. This is an experimental reference constructor, not real-world lane reconstruction or live browser repair. No source assets, lockfile, release or deployment changes. Cross-feature topology/closed rings, grade-separated junctions, actual source boundary acquisition, curb walls, traffic, role-aware persistence and actor contact remain open. No formal phase advancement.

[Complete R128 register](milestone-1-master-repair-register-r128.txt) · [Current handoff](continuation-state.md).
