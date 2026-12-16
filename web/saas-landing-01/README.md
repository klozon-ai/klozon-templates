# @klozon-ai/starter-saas-landing-01

Klozon developer-experience SaaS landing starter for Klozon. A dark-first,
Resend-inspired single-page marketing site with a built-in dark/light theme
toggle, bilingual Chinese / English content, lead intake, and the shared
agent team loop schemas (`task`, `feedback`, `goal`).

## Package Structure

- `astro/` — Astro SSR frontend implementation (see [`astro/README.md`](astro/README.md) for routes, rendering conventions, and source layout)
- `industries/` — Industry content schemas, seed presets, and named SQL views
- `styles/` — Theme tokens and style presets (`klozon-dark`)
- `template.yaml` & `template.manifest.json` — Starter capabilities, compatibility, and schema field contract

## Highlights

- **Dark / light mode** — dual token sets in `astro/src/styles/tokens.css`, a flicker-free inline theme init script, and a persistent toggle (`localStorage`) in the header
- **Bilingual by default** — full zh-CN / en routing, localized fallback content, and a language switcher
- **Klozon branding** — product name, demo data, seed preset, and footer copy all use the Klozon brand out of the box
