# R208 deployment receipt

14 December 2026, 17:48:16 America/Belize. [R208 source](https://github.com/vibecodetech/10-99/commit/8462b964022af97e29a85c16854c18a98f951445) on engineering/smoke-remediation. Public [release.json](https://10-99.10-99.workers.dev/release.json) matched 8462b964022af97e29a85c16854c18a98f951445 and v0.1.151-alpha. 104 world files, 157 production files, largest 13232156 bytes. Manifest a1cf73202d364beb3e5824bafd7a06a698b34f42471ac67dc1dba0c5c39b4137.

Cloudflare build, state, outcome, UTC timestamps, deployment, version allocation and UTC activation
```
[
  "6a7f8794-466b-4fcd-8067-ce3b1a2ef1c7",
  "stopped",
  "success",
  "2026-12-14T23:39:21.458Z",
  "2026-12-14T23:48:16.088Z",
  "e01f0ae2-2eee-4b8c-9a73-d9f45d1b9517",
  [
    {
      "version_id": "e3677849-ea79-4bed-a68c-0b442a8942c5",
      "percentage": 100
    }
  ],
  "2026-12-14T23:48:13.625736Z"
]
```

Hosted validation and deployment excerpts
```
Success: Finished initializing build environment
Release version PASS: 0.1.151-alpha
Verified packaged world: 6 artifact files, 5382 chunk records; failures=0
MESH_QUAD_NORMAL_PARITY_PASS 14 fixture triangles, 96 tapered panel triangles
MESH_BOX_BUFFER_PARITY_PASS {"cases":4099,"exact":1623204,"physical":55}
MESH_DISK_NORMAL_PARITY_PASS {"cases":144,"faces":2700,"exact":44820,"sloped":108,"flat":36,"maxLegacyError":63.434948822922394,"flatCapVertices":48,"degenerateControls":2}
PLANET_MESH_SCALE_PASS {"rootFaces":6,"detailTiles":3,"vertices":3969,"maxResidualM":0.18773751678988204,"equatorialDiameterM":12756274,"polarDiameterM":12713504.628490359,"equatorialCircumferenceM":40075016.68557849}
Geometry regressions: 244/244 passed
Success: Build command completed
Deployed 10-99 triggers (0.36 sec)
Current Version ID: e3677849-ea79-4bed-a68c-0b442a8942c5
Success: Deploy command completed
```

GitHub push workflow query returned no runs. The public game page reported WebGL 2 unavailable on the cloud browser at startup and on Retry startup. Player, developer, FPS, entry timing and visual acceptance blocked on this client. No assumption about owner hardware. Local Mesa probes only cover two normal samples. Next smoke must exercise a WebGL 2 context.

[Audit](r208-release-audit.md) · [Local evidence](r208-validation-evidence.txt) · [Register](milestone-1-master-repair-register-r208.txt)
