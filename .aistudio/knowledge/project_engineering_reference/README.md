# 10-99 engineering knowledge base

Source snapshot: [dfb744a](https://github.com/vibecodetech/10-99/commit/dfb744ae8c83d0e5069704bdc4325d4807a86c3f). This is an initial documentation baseline, not a claim of complete documentation or gameplay acceptance. Canonical knowledge remains under .aistudio/knowledge; preserve and reconcile existing items.

| Subject | Navigable reference |
|---|---|
| Governance, standardized headers, comments, hourly reporting | [Engineering constitution](artifacts/governance.md) |
| Runtime, construction and proposed backend | [Architecture](artifacts/architecture.md) |
| Gameplay, controls, state and tests | [Gameplay](artifacts/gameplay.md) |
| Verified core file relationships | [Core dependency map](artifacts/core-dependencies.md) |
| Complete snapshot tracked-file catalog | [Repository catalog](artifacts/repository-catalog.md) |
| Regenerate full static file map | [Generator](../../../scripts/generateKnowledgeMap.mjs) |
| Existing remediation | [Audit status](../audit_remediation/artifacts/status.md) · [Plan](../remediation-plan.md) · [Historical status](../remediation-status.md) |
| Existing reconstruction | [Belize City research](../belize_city_reference_reconstruction/artifacts/research.md) · [Road ownership](../road-ownership.md) |
| Existing operations | [Browser smoke](../../../docs/browser-smoke.md) · [Cloudflare](../../../docs/cloudflare-pages.md) |

Run `node scripts/generateKnowledgeMap.mjs` after npm ci in a checked-out repository to create artifacts/generated-file-map.md. Inspect and commit the output when applicable. A dedicated [knowledge-map workflow](../../../.github/workflows/knowledge-map.yml) runs on branch pushes and pull requests and publishes the generated map as an artifact. The generated file is not automatically committed; review before persisting. First workflow execution remains unverified at creation. Document runtime edges separately; imports cannot prove state ownership or execution. Add subsystem ADRs, schemas/ERDs, symbol references, measured performance charts and verified gameplay specs incrementally. Update existing records rather than duplicating them.
