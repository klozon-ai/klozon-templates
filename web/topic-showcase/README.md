# @klozon-ai/starter-topic-showcase

Self-contained Topic & Feature Showcase starter for Klozon (Astro).

The default site omits project collaboration contracts. With the packaged template,
use `klz new demo --template topic-showcase --industry topic-team` to include
`task`, `feedback`, `goal`, the reader-level `task_board` and the auditor-level
`audit_trail`. This grants no additional permissions.

## Highlights

- Full-bleed editorial Hero banner with transparent-to-solid sticky header
- Sticky in-page chapter navigation bar with active section indicator
- Multi-layered content layout: editorial overview & metrics, featured lead story, 3-column story cards, numbered highlights, FAQ accordion, and CTA
- Dedicated `/stories`, `/stories/[slug]`, `/highlights`, and dynamic `/[slug]` routes
- Built-in `/sitemap.xml`, `/llms.txt`, and `/api/inquiry` endpoints

## Package Structure

- `astro/` — Astro SSR frontend implementation (see [`astro/README.md`](astro/README.md) for routes, rendering conventions, and source layout)
- `industries/` — Industry content schemas, seed presets, and named SQL views
- `styles/` — Theme tokens and style presets
- `template.yaml` & `template.manifest.json` — Starter capabilities, compatibility, and schema field contract
