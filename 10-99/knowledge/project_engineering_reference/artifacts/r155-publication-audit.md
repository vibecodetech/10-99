# R155 — owner-authorized repository publication and homepage synchronization

**Status: Partially Implemented; v0.1.135-alpha source checkpoint.** 2026-12-10 America/Belize. Owner requests updating the stale GitHub repository homepage and explicitly authorizes an early commit of R153–R154.

## Baseline and cause

Authoritative engineering head 0947e81c1be8c84f64a832d245d7e443cce6c7b8, v0.1.134-alpha. R154 exact staged tree 5826dc49dd2ec05b68f56fc98e1c62fb70c52df3 recovered, 1,299 blobs, nontruncated. Default main head bf400bd5c6d4179794dce8751c7c1605ebd12ba2 contains only README.md; original GitHub release v0.1.0-alpha still listed, description 10-99, website absent. GitHub homepage is reading main, not the engineering source. Cloudflare independently confirmed engineering-only auto builds, preview disabled, primary workers.dev enabled and preview URLs disabled. R152 exact primary build bd39bf69-fd0e-4c10-9466-1ef11b9dcf40 success, 211/211 geometry, 5382 chunk records, owner manifest/title evidence in R154; these are baseline results, not fresh R155 validation.

## Publication and verification contract

Publish accumulated R153–R154 configuration and evidence with synchronized package, lock root, game version, three changelogs and bundled release notes. Add canonical game, manifest, engineering source, knowledge and changelog links to README. Exact retrieved validator function bodies using decoded text and an in-memory fs adapter: R154 metadata 0.1.134-alpha PASS; R155 0.1.135-alpha PASS. Four existing bundled release records preserved; dependency graph unchanged except version. Wrangler JSONC restricted comment stripping/JSON parse and exact field assertions PASS (workers_dev true, preview_urls false, no previews block, dist, genuine asset 404). Not full Node byte-level preflight or Wrangler execution. No gameplay, native or permanent world asset change. Hosted full build and served version must be verified separately.

Owner-requested default-branch synchronization: preserve old main commit as first parent and new engineering commit as second parent, with exactly the engineering tree. No force push, no changes to Cloudflare deployment branch, no independent main development or second build pipeline. Verify both refs and identical trees after publication. Treat main as a publication snapshot, not an engineering writer. Prefer making engineering the default branch if owner chooses to change repository settings; no connector action for repository metadata/default branch or GitHub Release creation/tagging is available. Do not invent a tag or claim Release listing updated. Existing old release preserved. Future homepage snapshots must follow authorized publications, or eliminate duplication by selecting engineering as default. Do not change billing, credentials or activate CI.

## Open gates

Full fresh local application, native, and browser validation NOT RUN; exact hosted build and actual served identity separate. Prior primary R152 full application pass and owner title/manifest acceptance retained. Strict binary64 failure and physical reconstruction remain open. Historical 8/139 partial, 0/139 formal, 118 aliases retained. No extra milestone credit; no ETA. Reset cadence upon successful engineering ref update; next five uncommitted rounds then cumulative commit. Existing hourly reporting remains read-only.

[R154 hosting audit](r154-hosting-audit.md) · [R154 evidence](r154-hosting-evidence.txt) · [R155 validation evidence](r155-publication-evidence.txt) · [Complete register](milestone-1-master-repair-register-r155.txt) · [Current handoff](continuation-state.md) · [README](../../../../README.md).
