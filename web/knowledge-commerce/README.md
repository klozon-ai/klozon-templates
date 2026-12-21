# @klozon-ai/starter-knowledge-commerce

Self-contained Astro starter for paid knowledge platforms, online courses, creator academies, and membership communities powered by Klozon.

The default site omits project collaboration contracts. With the packaged template,
use `klz new demo --template knowledge-commerce --industry knowledge-team` to include
`task`, `feedback`, `goal`, the reader-level `task_board` and the auditor-level
`audit_trail`. This grants no additional permissions.

## Included

- `astro/` — Astro 5 + Tailwind v4 frontend (`course` catalog & syllabus, `membership_plan` tiers, `instructor` profiles, `article` free previews, `testimonial` reviews, FAQ, lead/trial intake, bilingual `zh-CN` / `en`)
- `industries/knowledge/` — `knowledge` industry contract, schemas, `knowledge-academy` preset, and SQL views
- `styles/` — `editorial-light`, `minimal-light`, `corporate-blue`, `tech-dark`
