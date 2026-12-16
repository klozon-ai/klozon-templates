# @klozon-ai/starter-saas-landing

Official self-contained SaaS & AI Product Launch Astro starter for Klozon.
Includes content schemas for `feature`, `pricing_plan`, `changelog`, `faq`,
marketing pages, lead intake, and the shared agent team loop schemas
(`task`, `feedback`, `goal`).

## Package Structure

- `astro/` — Astro SSR frontend implementation (see [`astro/README.md`](astro/README.md) for routes, rendering conventions, and source layout)
- `industries/` — Industry content schemas, seed presets, and named SQL views
- `styles/` — Theme tokens and style presets
- `template.yaml` & `template.manifest.json` — Starter capabilities, compatibility, and schema field contract
