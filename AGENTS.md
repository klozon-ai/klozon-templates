## Official 1.3.5 installation

For a web workspace require Node.js 22.14+ (22.x) or 24.x, pnpm 10.28.2, and klz v1.3.5 on PATH. Verify the executable, version and operation contract before creating a site. A missing release is a blocker. Do not fall back to latest, a local template, an engine checkout, an old archive or a hand-written wrapper. Keep the official lockfile and use frozen dependency installs. Docker and database credentials are unnecessary for a default SQLite preview.

The CLI resolves @klozon-ai/starter@1.3.5 for base and blank and reads the v1.3.5 templates.json catalog for industry sites. The SDK has an independent version. Use the four Skills together for cross-role work. When only one is installed, ask for the missing role before following a cross-role reference. Do not substitute a relative path outside the installed skill set.

## Live preview and release checks

Use the installed klz 1.3.5. The CLI supplies KLOZON_FRONTEND_PHASE to isolate dev, typecheck and build dependency caches. Preserve the template's phase-specific Vite cacheDir. With dev running, run checks and a build, then open a fresh browser context. Verify the page graphics, actual controls, console and resource responses. An HTTP 200 alone does not validate hydration.

Check features.retrievalModes before AI operations. For multilingual documentation, ai.retrieval.localizedKnowledgeOnly restricts language-qualified retrieval to tagged knowledge. Keep unqualified content queries separate. Verify reverse style lookups, long parameter combinations and numbered citations. Exercise the direct chat SDK and site proxy separately. Reject missing or mismatched terminal IDs, blank answers and interrupted streams without replaying a billed request.

When using a custom pnpm store, set the same absolute npm_config_store_dir for dependency installation and klz change check. Populate both lockfiles in a trusted workspace. The isolated install uses frozen dependencies offline and fails on a cache miss. Never forward registry tokens to a candidate.
