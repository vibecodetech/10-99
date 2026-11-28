# Alpha remediation plan

The baseline is the 182-file cleaned v0.1.0-alpha release. Its 64 files under src implement the WGS84 frontend, analytic collision, chunk mesh generators, locomotion, Atlas and diagnostics. The supplied source contains no Knowledge Items, changelog or test suite. The original authoring archive contains a historical implementation plan. Prior smoke evidence includes an independent mesh raycast at Swing Bridge. Preserve raw regional coordinates and physical units.

1. Re-run the baseline type check and inventory package, generator, registry and authored-file dependencies. Keep the verified release available for comparison and rollback.
2. ST03, ST01, ST02, ST14, ST15. Compare actual rendered triangles, collision supports and the character's selected support. Exercise positive and deliberately broken fixtures before accepting independent verification. Correct deck/sidewalk dimensions, vertical reach, horizontal barriers and support transitions in shared generators and physics code.
3. ST13, ST05. Establish ownership across active chunks without deleting legitimate connected road segments. Resolve exact spawn only after the necessary region is ready and record intended versus actual coordinates.
4. ST04, ST11. Put a capability/error screen ahead of renderer initialization. Test success, failure and restoration paths. Remove external font dependencies.
5. ST06–ST08, ST12. Audit every Belize pack and the generator. Rebuild typed feature search and common location metadata. Preserve evidence and unknown values for building dimensions. Avoid fabricated heights or places.
6. ST09, ST10, ST16. Bound simulation catch-up and instrument discarded time. Exercise synthetic 1–120 FPS schedules, software WebGL and actual hardware only when available.
7. Version affected assets, migrate stale caches and check repeatability. Run independent coordinate fixtures, type and production checks, player smoke and negative controls. Publish a review branch, defect-by-defect register and reproducible commands. Record limits for any unavailable input, site, or device.
