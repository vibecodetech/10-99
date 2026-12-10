# Cloudflare deployment — canonical development policy

**Current authority:** [continuation handoff](../.aistudio/knowledge/project_engineering_reference/artifacts/continuation-state.md) and [R154 cutover audit](../.aistudio/knowledge/project_engineering_reference/artifacts/r154-hosting-audit.md). Sole target https://10-99.10-99.workers.dev/; exact release identity /release.json must be checked separately from build success. Cloudflare tracks engineering/smoke-remediation, npm run build:pages, npx wrangler deploy --assets ./dist --name 10-99. Exact primary build/deployment and owner title/manifest verified; Workers Builds previews and workers.dev preview/version URLs disabled. External negative routing probe remains unverified. Preserve previous Worker versions for rollback, not separate live previews. No GitHub Actions/GitLab CI, main merge or physical acceptance implied. The following original records are historical; do not execute superseded procedures.

# Current deployment continuity — GitLab and Cloudflare Workers (2026-11-29)

**Current checkpoint:** [R127 continuation state](../.aistudio/knowledge/project_engineering_reference/artifacts/continuation-state.md) controls current status, open gates, source authority and next-task order. Earlier dated evidence is historical; do not treat prior validation as fresh R127 evidence.

## R114 active policy — GitHub source / Cloudflare legacy web preview

Authoritative source `vibecodetech/10-99` branch `engineering/smoke-remediation`; GitLab backup only. Cloudflare automatic build `npm run build:pages` and engineering preview remain for the legacy browser game. R109 exact SHA `493b1867d26970083170f63d0dc2bac8660fd583` build `a4df85ec-178e-459f-b87b-21162dfd222a` succeeded. Cloudflare may distribute native assets/releases in future; no native desktop hosting, package or signed distribution implemented. No production promotion or CI activation. Older instructions below (including GitLab-only, production deploy and no-GitHub commands) are superseded historical evidence; do not execute them. See [operations](../.aistudio/knowledge/project_engineering_reference/artifacts/operations.md) and [native ADR](../.aistudio/knowledge/project_engineering_reference/artifacts/native-renderer64.md).

## Historical execution policy — Cloudflare only (2026-11-29; source authority superseded)

Owner directed Cloudflare-only development execution. GitLab project 89599650 remains the private source repository, knowledge and defect tracker, not a CI runner. All future engineering builds, validation and deployment evidence must come from Cloudflare. Branch pushes trigger Workers Previews; protected main remains production, do not promote without applicable acceptance. Never launch, retry or depend on GitLab pipelines, or access GitHub. Historical GitLab CI definitions and evidence remain retained for provenance and possible migration; the engineering branch workflow rejects pipeline creation. Project-wide CI/CD toggle is still enabled at inspection and requires owner UI action (Settings > General > Visibility, project features, permissions > Repository > CI/CD off); the connector cannot edit project settings. No merge or production changes.

Exact prior candidate 1dc57e12f97b198323eb2ecc01438c88e8844bf5 v0.1.40-alpha: Cloudflare build e43dac79-648d-40cf-8568-6b537ec97248 succeeded, 51/51 geometry and release preflight PASS, preview https://cd28e070-10-99.10-99.workers.dev. GitLab pipeline 3128520677 (cd582c97) had eight ci_quota_exceeded jobs, none started. These are infrastructure failures, not source test failures. Cloudflare npm run build:pages retains typecheck, unit, world, geometry, build and release preflight. Migration byte-audit, knowledge generation, browser smoke and handoff migration to Cloudflare remain outstanding; do not claim those gates passed or remove their acceptance requirements. Retain all ten stages and 15 Stage 1 milestones, all defect records, draft MR !1, issue #13/#14; production v0.1.36 unchanged. Cloudflare Browser Run compatibility and costs not verified. No billing changes or credentials. This policy supersedes conflicting historical execution instructions below.

Existing Worker: `10-99`, production URL https://10-99.10-99.workers.dev. Canonical private source: GitLab `10-99-group/10-99` (89599650), protected `main`. No GitHub access. Keep production unchanged until acceptance gates are met.

## Native Cloudflare preview validation

Owner enabled and saved preview builds on 2026-11-29; connected Cloudflare API confirmed:
- GitLab production branch main and automatic builds enabled; previews enabled.
- Production and Previews Base build command: `npm run build:pages`, root `/`, NODE_VERSION=22.23.5, SKIP_DEPENDENCY_INSTALL=1.
- Production deploy command remains `npx wrangler deploy --assets ./dist --name 10-99`.
- Preview command: `npx wrangler preview`. Verify actual static-asset compatibility and preview result, not production deploy.
- Production build for 01661844ff4c6bcd1c0f06455bcd06f8f3cc5e6f (v0.1.36) succeeded. Candidate 0bc31cf1b65727450cbb77249d5f1ac3366cb7c5 (v0.1.38) remains draft MR !1, 49 registered geometry suites; GitLab CI blocked by exhausted quota.
- At verification, Cloudflare listed no existing previews. This documentation-only commit on engineering/smoke-remediation requests the native branch-push preview workflow; version unchanged. Record actual resulting build UUID, commit and preview URL after verification. Never invoke the production-build endpoint to test a candidate.

Cloudflare builds independently install pinned dependencies, run typecheck/unit/world/geometry/build and release preflight. GitLab migration byte-audit, knowledge regeneration, browser smoke and repair handoff are separate gates; Cloudflare build success alone does not establish them. Inspect actual build logs, compare preview /release.json to exact SHA and test gameplay. Browser Run compatibility and cost not verified. Issue #13 remains open; no automatic promotion or test weakening. No billing or runner changes. Repair timer remains disabled pending verified workflow/owner direction.

References: https://developers.cloudflare.com/workers/ci-cd/builds/ and https://developers.cloudflare.com/workers/previews/ . Historical procedures below are retained for provenance only and are not instructions to execute.

### First native preview result (2026-11-29)
Build 7b79c1b4-7396-49ed-954c-f3dfa7f63a1d exact SHA 4b9b4b7362e567efec09b49069730df06f756c9f: build command SUCCESS, 49/49 geometry PASS, Vite compilation and release preflight PASS (156 files, 104 world files). Preview deployment FAIL because Wrangler 4.169.1 requires a `previews` block. Added empty `previews` block to wrangler.jsonc; top-level assets/production configuration unchanged, per https://developers.cloudflare.com/workers/previews/configuration/#wrangler-configuration-file . New automatic preview validation pending; no gameplay version change. Startup issue #13, full browser validation, GitLab-specific gates and full Stage 1 acceptance remain open. Production deployment eef07c70-2185-4fec-9a19-d49bdce40d0f preserved.

---

# 10-99 — Automatic preview deployment

Use the existing engineering/smoke-remediation branch. No new branch, external API token or manual ZIP upload is required for Cloudflare Pages Git integration.

1. Sign in to https://dash.cloudflare.com/ and go to Workers & Pages.
2. Create a **Pages** project using **Connect to Git** (not a Worker or Direct Upload).
3. Authorize GitHub access to vibecodetech/10-99 only.
4. Set project name to 10-99 (or an available alternative), production branch to engineering/smoke-remediation, framework preset None, build command npm run build:pages, output directory dist, and root directory to the repository root.
5. Set production build environment variables NODE_VERSION=22.23.5 and SKIP_DEPENDENCY_INSTALL=1. The build command uses npm ci against the committed lockfile.
6. Save and deploy. Disable builds for other branches if not needed.
7. Open the assigned pages.dev URL and /release.json. Compare commit to the deployment log and the engineering branch. Test the actual game using a WebGL-capable browser.

Every subsequent push to the production branch triggers Cloudflare to rebuild and run the existing validation suite before publishing. GitHub Actions independently runs the same regression gates and release compatibility check. Cloudflare Git integration builds its own copy; it does not consume the GitHub Actions artifact. Neither pipeline is a substitute for interactive acceptance testing.

The release preflight rejects missing or changed production world files and assets exceeding the current free Pages limits (20,000 files and 25 MiB per asset). Mutable world URLs request cache revalidation. /release.json identifies the source commit and world manifest digest.

If a deployment fails, inspect the Cloudflare build log. Keep the previously successful deployment live; roll back in the Cloudflare dashboard if necessary. Do not alter the main branch or bypass validation.

References:
- https://developers.cloudflare.com/pages/get-started/git-integration/
- https://developers.cloudflare.com/pages/configuration/build-image/
- https://developers.cloudflare.com/pages/platform/limits/

Status: GitHub configuration prepared; Cloudflare authorization and first live deployment require the account owner.

## Existing Cloudflare Workers project (alternative to Pages)

The 10-99 Worker uses the committed `wrangler.jsonc` static-assets configuration. Keep Git repository `vibecodetech/10-99`, production branch `engineering/smoke-remediation`, root `/`, build command `npm run build:pages`, and deploy command `npx wrangler deploy --assets ./dist --name 10-99`. Set the build variables above. Enable production builds and keep preview builds optional. Cloudflare manages the deployment API token; replace it if unavailable. Never share its secret.

If a build reports missing `package.json`, inspect the build's source branch and commit. The README-only main branch is not the game source. Trigger a fresh build from the engineering branch rather than retrying an old main-branch commit. Workers release metadata uses WORKERS_CI_COMMIT_SHA and WORKERS_CI_BRANCH. Live deployment and automatic redeployment must be verified separately.


## Public smoke preflight 1010 (2026-11-28)
Run 46116477740 artifact 15251791619 records 403, Cloudflare, ray a6174bf978e299c2-SEA, body error code 1010. Python urllib default client can be rejected on workers.dev. Cloudflare documents descriptive application User-Agent as supported resolution: https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-1xxx-errors/error-1010/. Harness now identifies itself as 10-99-GitHub-Smoke/1.0; no browser impersonation, access-token leakage, or security rule change. If still denied, preserve response evidence and inspect authorized Worker custom domain or Access policy with owner; do not bypass. Actual deployed SHA and browser reachability pending.


## Release lag observed 2026-11-28
GitHub run 46119580237 deployed suites initially saw v0.1.16-alpha (8be12998), last logged at 07:09:04–06 UTC, then independently verified exact 91c06b57fbdea7576d82358f647b533c51dc0572 v0.1.17-alpha and visible title. All three deployed startup click cases still FAIL. Owner screenshot displaying v0.1.16-alpha is valid older-client evidence; exact local browser cache vs deployment timing not established. Existing public URL https://10-99.10-99.workers.dev and /release.json remain authoritative. v0.1.18 changes public/_headers to no-store/no-cache/must-revalidate for mutable entry documents and release metadata only; no CDN purge, deployment credentials, hosting rule bypass or guarantee. Use Ctrl+F5 or reopen once manifest has exact SHA. CI must record current exact SHA before owner smoke.
