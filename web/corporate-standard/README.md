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

From the generated site root run `klz doctor --intent build` and `klz dev`.
Run `klz template check --manifest template/template.manifest.json` and
`klz check --profile release` after changes. See [the Astro guide](template/astro/README.md).

`template.yaml` requires `leadForm`. The `aiSupport` capability is optional.
These declarations only drive compatibility checks and UI rendering; they never
enable backend features or grant permissions. Run `node scripts/pack.ts --all`
in the `klozon-ai/klozon-templates` repository to package and refresh `templates.json`.
