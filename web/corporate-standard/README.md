# @klozon-ai/starter-corporate-standard

The official self-contained Corporate Standard starter. The npm tarball contains
the complete Astro frontend, content schemas, site presets, named SQL views,
style tokens, template field contract, and engine/SDK compatibility metadata.
Consumers must validate the archive before copying it into a workspace.

Alongside the marketing schemas (`page`, `product`, `category`, `news`, `lead`,
`site_config`) this starter ships the content types and views that support an
agent team loop: `task`, `feedback` and `goal`, plus the `task_board` and
`audit_trail` views. See `docs/agent-team-loop.md` for the event wiring,
state model, agent responsibilities and permissions.

```sh
pnpm pack
```

For a generated frontend, work inside `astro/` and configure `KLOZON_BASE_URL`,
`KLOZON_SITE`, and optionally `KLOZON_MEDIA_BASE_URL` and `PUBLIC_SITE_URL`.
Normal dependency installation and `pnpm dev`, `pnpm typecheck`, or `pnpm build`
do not require the starter registry. See [`astro/README.md`](astro/README.md) for
routes, section/template conventions, and frontend directory layout.

`template.yaml` declares `leadForm` and `aiSupport` as required capabilities.
These declarations only drive compatibility checks and UI rendering; they never
enable backend features or grant permissions. Run `node scripts/pack.ts --all`
in the `klozon-ai/klozon-templates` repository to package and refresh `templates.json`.
