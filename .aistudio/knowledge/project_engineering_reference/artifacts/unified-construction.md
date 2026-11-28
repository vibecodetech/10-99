# Unified world construction — owner directive MS06
Status: target architecture; building policy partial (v0.1.30). No universal completion claim.

## Confirmed source paths
- Detailed buildings: chunkBuildingBuilder.ts -> buildingConstructionPolicy.ts -> existing storey/room planners and geometry emitters. Before v0.1.30 corrected Albert buildings and Princess hotel were explicitly excluded from storey/room plans. Corrected frontage now shares ordinary eligibility; actual grade, overlap and staircase checks remain.
- Princess compound: src/world/princessHotelMassing.ts exact source guard -> chunkBuildingBuilder.ts early continue -> raisedBuildingMass.ts. The latter is a solid proxy, not an occupied wing. Parent hotel pilot retains explicit compound-unresolved status. Must replace with reconciled common vertical datum, connected podium/wing plans, shaft/landing/slab openings, real rooms and collision; never remove duplicate-ground-wall safeguards.
- Ground-only buildings: entry/threshold, grade, level evidence, footprint overlap and stair-fit constraints can decline construction. Inspector now carries typed status/reason, represented and constructed levels, partitioned levels. “levels-constructed” is not an acceptance or interior furnishing claim.
- Procedural settlementBuilder.ts is a separate visual fallback with ownership toggled by localEnvironment.ts; not equivalent to detailed physical world. Migrate to canonical assemblies, separate render-only LOD from playable assets.
- Roads: chunkCorridorTopology.ts resolves local corridors; chunkRoadBuilder.ts emits roads/junctions; bridge, roundabout, sidewalk, canal and settlement paths have specialized construction. Shared topology exists but not yet one canonical persistent corridor assembly. Do not collapse these into one large file.

## Required domain contracts
Every building, road, bridge, waterway, vegetation/prop and future gameplay entity must have one canonical identity, dimensional/evidence inputs, versioned construction rules, validated assembly, explicit status and dependencies. Special cases supply evidence or select specialized implementations using the same contracts; they must not bypass common physical invariants. Use SRP sibling modules, not a god module. Shared systems updates propagate to every applicable assembly through explicit schema/version invalidation and rebuild; L2 permanent raw evidence retained; L3 LOD, collision and visuals derived from same assembly. No gameplay-time geographic API.

## Migration priorities
1. Building outcome contract and minimum usable headroom (implemented source v0.1.30). Add full resident and offline L2 coverage reports including skipped source records; reason counts, source IDs, assembly versions; do not call unresolved buildings complete.
2. Compound building shared assembly and actual hotel access, then general room programs, stairs, elevators and furnishing. Verify real floor connectivity; retain evidence distinctions.
3. Resolve independent settlement fallback and distant LOD ownership; never spawn physical player on render-only proxy.
4. Road corridor assembly: common physical width, grade, junctions, raised crossings, sidewalk/curb/drainage and bridge contracts; source-specific evidence remains input. Avoid arbitrary widening.
5. Apply same versioned contracts to other entities; persist constructed assemblies with migration and validation, not just raw footprints. Test old/new versions, restart, eviction, geometry/collider parity and actual traversal.
6. Performance: bounded staging and profiling, especially large building/road batches. Baseline local core startup and flight teleport timeout; no speedup claim.

Related: [World reconstruction](world-reconstruction.md), [Architectural reference standard](architectural-reference-standard.md), [Quality register](quality-register.md), [Dependency map](core-dependencies.md), [MS06 recording](recording-audit-register.md).
