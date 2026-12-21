# @klozon-ai/starter-docs-blog

Official self-contained Documentation, Knowledge Base & Blog Astro starter for
Klozon. Includes schemas for `doc_page`, `article`, `author`, `tag`, plus lead
intake.

The default site omits project collaboration contracts. With the packaged template,
use `klz new demo --template docs-blog --industry docs-team` to include
`task`, `feedback`, `goal`, the reader-level `task_board` and the auditor-level
`audit_trail`. This grants no additional permissions.

## Package Structure

- `astro/` — Astro SSR frontend implementation (see [`astro/README.md`](astro/README.md) for routes, rendering conventions, and source layout)
- `industries/` — Industry content schemas, seed presets, and named SQL views
- `styles/` — Theme tokens and style presets
- `template.yaml` & `template.manifest.json` — Starter capabilities, compatibility, and schema field contract
