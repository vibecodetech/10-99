# Terrain boundary ownership and dependencies

[Audit](r222-terrain-audit.md) · [Evidence](r222-validation-evidence.txt) · [Static consumers and imports](generated-file-map.md) · [R221 map](r221-map.md)

| Module | Physical lines | Governed lines | Candidate Git blob |
|---|---:|---:|---|
| [src/planet/architectureBake.ts](../../../../src/planet/architectureBake.ts) | 114 | 84 | 0af6a0264bf795316f1c537518d5e7bb142a6c20 |
| [src/planet/architectureCatalog.ts](../../../../src/planet/architectureCatalog.ts) | 51 | generated | af85c375041e70474a6d1759acbe5aa389c77f9f |
| [src/planet/localEnvironment.ts](../../../../src/planet/localEnvironment.ts) | 551 | 391 | 2d5d04233ec4d71a72427bd8ddb77dd98b45e9cf |
| [src/planet/localTerrainSurface.ts](../../../../src/planet/localTerrainSurface.ts) | 81 | 50 | b8c6044fc94947ed62026e885a9140223cff871c |
| [src/planet/microTerrainGeometry.ts](../../../../src/planet/microTerrainGeometry.ts) | 78 | 42 | 86bc863a9649851bf2b0c0de170c2c526c5a1686 |
| [src/planet/terrainBoundaryMesh.ts](../../../../src/planet/terrainBoundaryMesh.ts) | 153 | 99 | c194a5f5cdf03bbd162aefa876dbb300007e31d5 |
| [src/planet/terrainBoundarySubdivision.ts](../../../../src/planet/terrainBoundarySubdivision.ts) | 51 | 33 | 97659bb116ceff96a43c46c8596ccf23c4398811 |
| [src/world/coastlineSnapshots.ts](../../../../src/world/coastlineSnapshots.ts) | 23 | generated | 0b74d2c396a6c8faaf4c058ae2a77b74f29bd529 |
| [src/world/coastlineSourcePolicy.ts](../../../../src/world/coastlineSourcePolicy.ts) | 74 | 43 | 815fe8a8a9c1695d6d61ec00327fc9e22e251b92 |
| [src/world/narcoHydrology.ts](../../../../src/world/narcoHydrology.ts) | 333 | 219 | e31076597d9fb0af1469bca6d673b5c04f2fcf36 |
| [tests/coastal-building-ground.ts](../../../../tests/coastal-building-ground.ts) | 212 | 169 | efa5dd9278c23df8dfcdd4286e62a9d5dd0398ac |
| [tests/local-patch-publication.ts](../../../../tests/local-patch-publication.ts) | 81 | 59 | 01e892eb512ebb51cb899b7bc505123d01f3060d |
| [tests/local-terrain-surface.ts](../../../../tests/local-terrain-surface.ts) | 110 | 86 | 4ca0c38e97bac760efe3048eae04a62b6d34723b |
| [tests/terrain-boundary-mesh.ts](../../../../tests/terrain-boundary-mesh.ts) | 123 | 102 | 30a4795f7cb2fe2d5b34375106daa084511d519a |

The inventory recomputes literal imports, dynamic literal imports and named declarations for these paths. Reverse consumers are updated from the prior map. No full semantic or native rescan. The manager and LocalEnvironment remain below 500 governed lines. Keep subdivision and mesh construction separate from lifecycle code. Generated snapshots and catalog are data.

```mermaid
flowchart TD
  A[Archived coastlines] --> B[CoastCoverage.register]
  B --> C[NarcoHydrologyIndex.queryCoastline]
  C --> D[Terrain sample]
  D --> E[Base grid and ownership]
  E --> F[Shared subdivision and crossings]
  F --> G[Visible geometry]
  F --> H[Dry triangle BVH]
  D --> I[Architecture v2 bake]
  I --> J[Catalog and mirror]
```

* Source snapshots come from the [southern](../../../../public/narco-world/regions/belize/chunk_packs/pack_r8_c5.json) and [northern](../../../../public/narco-world/regions/belize/chunk_packs/pack_r9_c5.json) packs. Each entry includes its exact feature ID. Protected by coastal-building-ground.ts. Hydration changes revision and invalidates consumers of [terrainSampleCore](../../../../src/geospatial/terrainSampleCore.ts).
* LocalEnvironment owns rebuild and disposal. Its stable chart also feeds native review. terrainVertex applies the same [water stage](../../../../src/world/legacyTerrainSupport.ts) and support callbacks to both grids. subdivideBoundaries shares midpoint indices, refineTerrainBoundaries owns crossing pairs, and LocalTerrainSurface builds the indirect BVH. [Local canal mask](../../../../src/planet/localCanalMask.ts) still gates the mesh and physical fallback. [Geometry runner](../../../../scripts/validateGeometry.mjs) invokes local-terrain-surface.ts, local-patch-publication.ts and coastal-building-ground.ts. The first imports terrain-boundary-mesh.ts.
* [Offline publisher](../../../../scripts/bakeArchitecture.ts) and [worker](../../../../src/planet/architecture.worker.ts) use architectureBake.ts. The v2 context bypasses old [mirror](../../../../src/planet/architectureStore.ts) keys. [Archive decoder](../../../../src/planet/architectureArchive.ts) reads the active catalog. The old binary files are retained for rollback. R222 adds the following content-addressed parts.

- [public/architecture/42452138f884080962151a144c0cd3185a8b4a60253fea4f38237d957d0358a7.bin](../../../../public/architecture/42452138f884080962151a144c0cd3185a8b4a60253fea4f38237d957d0358a7.bin)
- [public/architecture/341e25ced5f146e7132da5c4c1501976e895fc64cce3774fae480737f032bf7a.bin](../../../../public/architecture/341e25ced5f146e7132da5c4c1501976e895fc64cce3774fae480737f032bf7a.bin)
- [public/architecture/6bc0ef253fe4a56eb53a93b95e3d80eb806b4fe4baade2f3709598c52e7b7d0a.bin](../../../../public/architecture/6bc0ef253fe4a56eb53a93b95e3d80eb806b4fe4baade2f3709598c52e7b7d0a.bin)
- [public/architecture/85259b983ef5548e8cee66829117e73638fe1bcc2ab74a224ca30681a5683baf.bin](../../../../public/architecture/85259b983ef5548e8cee66829117e73638fe1bcc2ab74a224ca30681a5683baf.bin)
- [public/architecture/d2df8279dd93f51367c6a6a389879b942b1a79e4d673be90dc14f9c539bfe209.bin](../../../../public/architecture/d2df8279dd93f51367c6a6a389879b942b1a79e4d673be90dc14f9c539bfe209.bin)
- [public/architecture/20c5bad72e43bab17025628a812786252f45e861e4878468879911777a284956.bin](../../../../public/architecture/20c5bad72e43bab17025628a812786252f45e861e4878468879911777a284956.bin)
- [public/architecture/f6fd3081cb2fed63d460c39e795b0a96058924cfb5ec001802c0411d8f3320ce.bin](../../../../public/architecture/f6fd3081cb2fed63d460c39e795b0a96058924cfb5ec001802c0411d8f3320ce.bin)
- [public/architecture/d88f1ef6b70afb4e2abfb6e6b15035045d182080ed453384d1a8952870a06f39.bin](../../../../public/architecture/d88f1ef6b70afb4e2abfb6e6b15035045d182080ed453384d1a8952870a06f39.bin)
- [public/architecture/2794f499c138edde06e3cf30483a14f92c3abffda518f157f29b325538c87b04.bin](../../../../public/architecture/2794f499c138edde06e3cf30483a14f92c3abffda518f157f29b325538c87b04.bin)
- [public/architecture/8405e13420feb6294e40dc79490c3c6e0915facee0af44829a195a1676ceffeb.bin](../../../../public/architecture/8405e13420feb6294e40dc79490c3c6e0915facee0af44829a195a1676ceffeb.bin)
- [public/architecture/312d8b84e8ffdf5357807cd3258cdc6897eec57853f052a56441070ad945f71d.bin](../../../../public/architecture/312d8b84e8ffdf5357807cd3258cdc6897eec57853f052a56441070ad945f71d.bin)
- [public/architecture/13d75ce0f65450d72b97e838c51ad6fb8c2c2693381acbcfe36b5e64ffe4976d.bin](../../../../public/architecture/13d75ce0f65450d72b97e838c51ad6fb8c2c2693381acbcfe36b5e64ffe4976d.bin)
- [public/architecture/5f83a62bd18c1be9480af9072b2497e1b24cefa187955f4c554ec304bcaeab6d.bin](../../../../public/architecture/5f83a62bd18c1be9480af9072b2497e1b24cefa187955f4c554ec304bcaeab6d.bin)
- [public/architecture/d9a07b4127a1cbb20eda1365342eab40f5c31f7900754d22d7bf0c31b7ed9408.bin](../../../../public/architecture/d9a07b4127a1cbb20eda1365342eab40f5c31f7900754d22d7bf0c31b7ed9408.bin)
- [public/architecture/b195a4a97290ef66d2d984d3a3048553336570a7c7c730d6bf6dd9b7e3c7c6fe.bin](../../../../public/architecture/b195a4a97290ef66d2d984d3a3048553336570a7c7c730d6bf6dd9b7e3c7c6fe.bin)
- [public/architecture/7b69604673297907c1a28c6b342027eecf0f0e42ecd9185e3dbcd79d06f02b7b.bin](../../../../public/architecture/7b69604673297907c1a28c6b342027eecf0f0e42ecd9185e3dbcd79d06f02b7b.bin)
- [public/architecture/a08eb7baa4a013c3764f256341cd8a42115e5d05093fbf59a056faf46994f79b.bin](../../../../public/architecture/a08eb7baa4a013c3764f256341cd8a42115e5d05093fbf59a056faf46994f79b.bin)
- [public/architecture/09b2c5ddbdbde343b25140b34ef1a98eb7aa1ab1f60664a8dad80f4d6ce86abe.bin](../../../../public/architecture/09b2c5ddbdbde343b25140b34ef1a98eb7aa1ab1f60664a8dad80f4d6ce86abe.bin)
