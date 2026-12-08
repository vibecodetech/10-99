# Owner architectural reference standard — 2026-11-28

**Current checkpoint:** [R130 continuation state](continuation-state.md) controls current status, open gates, source authority and next-task order. Earlier dated evidence is historical; do not treat prior validation as fresh R130 evidence.

## R114 — current native binary64 migration contract

Physical building dimensions and placements must be reconstructed using a canonical binary64 geometry and collision contract; native visibility alone does not certify architecture, doorway access or source dimensions. R110/R111 conflict inventory and all reference standards remain open. No arbitrary shrink/move or source invention. Read [native renderer ADR](native-renderer64.md), [precision audit](numeric-precision-audit.md), [terrain storage](native-terrain64.md) and [controlling roadmap](physical-world-roadmap.md). Earlier revision-specific evidence below remains historical; it does not describe a compliant native game.

[Knowledge hub](../README.md) · [World reconstruction](world-reconstruction.md) · [Quality register](quality-register.md) · [Validation](validation.md)

Status: normative owner direction; implementation partial. These are generic design/engineering examples, not surveyed plans of named Belize properties. Image bytes remain owner conversation uploads; repository stores exact identities and analysis, not unlicensed third-party copies.

| Source filename | SHA-256 | Observed reference |
|---|---|---|
| image(20261128-155433).png | 1e3086b5e8c0a177fb68caa69f59b12fdafb2a20ba303eb8eca44a512a0fd4aa | Hotel double rooms, BOH, lift lobby, service lifts, corridor, atrium, stairs; legend and drawing labels not entirely consistent. |
| image(20261128-155441).png | c9f8f1ac23c81bab554d5c54f7b1f7a9f78975a1aed344f8655db44e221befa1 | Occupied multi-level commercial cutaway, slab/beam, stair, glazing, furnished spaces and light. |
| image(20261128-155451).png | 76b26f3ccf53950d0c9c1d061c4c435a2e4171e8f0d5cbd46ed29456d692c053 | Furnished dwelling cutaway, distinct domestic rooms, garage, laundry and exterior paths. |
| image(20261128-155500).png | 222391071a37de95d933be6933d0517e6eab8899735346b9fc6838107f6f0739 | Timber-frame section: footing, foundation, pier, floor joist, wall studs, header, sill, ridge, rafters, soffit, ventilation. |
| image(20261128-155506).png | 06d721f8b6a6631c22c156a6eb61424d1f45dd819fe44e3ae4aa619c7c896a07 | Flat roof/parapet section, layered deck, membrane and roof drain. |
| image(20261128-155514).png | 2ca904af551910cd332c323b4a6bfbc319241286ada81fc8ca890fdf13a09d2d | Timber roof framing, ridges, valleys, rafters and real supporting walls. |
| image(20261128-155526).png | 0e22bdf22f372b95096621875a133f405d87f7baf94f23ed04720bec63649356 | Aerial intersection, asphalt, curb extensions, ramps, markings and islands. |
| image(20261128-155529).png | 6a65f7f487e5dca93b9a3ea8f151d4b5267de8d696f6956918f17a0220309997 | Road crown, sidewalk, gutter and pavement/subgrade section; example dimensions not universal Belize standards. |
| image(20261128-155605).png | 33c6718598927610b472221145f573e2c5d53c6f233c0fbd78995eba4e1a6a0c | Exploded timber-frame assembly. |
| image(20261128-155610).png | b58e849178ccc60736a362c1550a403689d6aac11cf9a5b56c1c2668f7d5eb0a | Multi-level section with stair core, elevations and foundation. |
| download.svg | 4a65ecc739fac257b80262b93512e169748417415d6ba279b9cf87c903666d05 | Conceptual ground slab/foundation. |
| download(2).svg | 35da5769bf440ea49b5d3ad6ac54d176d401a408865b29657f23f8b88f40705a | Conceptual connected full building section. |
| download(3).svg | 66e8a85210e540f7ea3f84307d8e5e118e2e33714ec147cb8d7646068c1421e2 | Conceptual roof gap repair. |
| download(4).svg | 3c73b14c596da8ac642f6acbd2ba9bf5acbe63eb344fe620d4ba779ec59bdb9d | Conceptual physical multi-storey transition. |

## Acceptance and architecture
- Maintain WGS84 coordinates and true distances. Georeferenced map/satellite measurements constrain the envelope, but cannot alone establish elevation, interior plans, actual wall thickness, material or source-specific construction. Archive measured, source-reported, inferred and unknown values separately. Never treat generic references as surveys or enlarge a building to fit a template.
- L1: collect licensed source plans, imagery, survey, DEM, street-level evidence and dated provenance. L2: validate and persist stable per-building assemblies (site, foundation datum, structural system, floor intervals, rooms, apertures, circulation, roof, material/fixtures), and per-corridor assemblies (pavement, sidewalks, gutters, junctions, ramps, markings). L3: stream representations of the same assembly, not independently random visual geometry. This is target architecture, not fully implemented.
- Require closed physical envelope and support relationships from terrain to footing/foundation to floor to walls/slabs to roof. Ground floors begin at the finished foundation-supported datum; preserve roof height and real room clearance.
- Every functional door/window/stair/lift has corresponding geometry and state/collision. Distinguish fixed glazing from operable windows. Test each floor's connected access, positive and negative contacts, stair/shaft voids and floor headroom. No fake openings or invisible supports.
- Use building-specific room programs, furniture, fixtures, finishes and illumination with clearance. Real site evidence takes priority; inferred layout must remain labeled. Unresolved structures are not accepted.
- Streets: actual junction boundaries, connected curbs and ramps, asphalt beneath painted crossings, crown/crossfall, drainage, grade separation, clearances and surface parity. Do not assume the example intersection's design or road dimensions apply universally.
- Validation: independent projected dimensions, mesh-ray/physical support, door traversal, storey reachability, collision clearance, road/junction traversal, persistence/residency and representative owner video. Record source/revision and status separately. No 10/10 claim without evidence.

## Implementation sequence
1. Restore green regression gates and source-specific roof profiles; v0.1.28 gable/hip ridge planner is a bounded first step.
2. Generalize persistent architectural assembly and room/circulation planning, using evidence-specific hotel/residential reference fixtures.
3. Extend staircase and elevator systems; support all real storeys, room access and physical foundations.
4. Implement roof structural thickness, soffits, drainage and complex ridge/valley forms; real roof profiles.
5. Replace circular junction approximations with measured connected road boundaries and grade-aware crossings.
6. Add furnishing, material and illumination fidelity; measure runtime performance and maintain LOD/residency parity.

All stages except the bounded existing pilots remain partial/planned. No source-wide or real building acceptance.
