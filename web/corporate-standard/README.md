# @klozon-ai/starter-corporate-standard

The official self-contained Corporate Standard starter. The npm tarball contains
the complete Astro frontend, content schemas, site presets, named SQL views,
style tokens, template field contract, and engine/SDK compatibility metadata.
Consumers must validate the archive before copying it into a workspace.

The default site omits project collaboration contracts. With the packaged template,
use `klz new demo --template corporate-standard --industry corporate-team` to include
`task`, `feedback`, `goal`, the reader-level `task_board` and the auditor-level
`audit_trail`. This grants no additional permissions.

From the templates repository root run

```sh
node scripts/pack.ts corporate-standard
```

For a generated frontend, work inside `astro/` and configure `KLOZON_BASE_URL`,
`KLOZON_SITE`, and optionally `KLOZON_MEDIA_BASE_URL` and `PUBLIC_SITE_URL`.
Normal dependency installation and `pnpm dev`, `pnpm typecheck`, or `pnpm build`
do not require the starter registry. See [`astro/README.md`](astro/README.md) for
routes, section/template conventions, and frontend directory layout.

`template.yaml` requires `leadForm`. The `aiSupport` capability is optional.
These declarations only drive compatibility checks and UI rendering; they never
enable backend features or grant permissions. Run `node scripts/pack.ts --all`
in the `klozon-ai/klozon-templates` repository to package and refresh `templates.json`.
