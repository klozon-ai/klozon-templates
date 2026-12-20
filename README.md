# klozon-templates

The industry manifest selects which schemas and views a new site receives. AI support is opt-in. Install the support module and configure the model on the server when needed. Basic answers require no workflow token.

These templates target operation contract 3. Every schema with `publicIntake: true` must declare `intakeCapability`. The site must enable that capability. For ecommerce-store, configure the server-side `SHOP_API_URL` for a separately deployed klz-shop. The content endpoint does not handle checkout.

Official industry templates for Klozon, organized by target platform morphology:

- `web/` — Web templates (each template places its template payload under `template/`, holding framework implementations such as `astro/`, `nextjs/`, etc., alongside `industries/`, `styles/`, `template.yaml`, and `template.manifest.json`)
- `app/` — Mobile / desktop app templates (reserved)
- `miniprogram/` — Mini-program templates (reserved)

## Commands

```bash
pnpm test
node scripts/pack.ts --all
```

`web/<template>/package.json` is the canonical template version. Packing syncs it into `template.yaml`, framework package manifests, `template.manifest.json`, and `templates.json`. To bump and repack one template:

```bash
pnpm run pack:template -- agency-services --bump patch
```

Use `--all` to bump and repack every template:

```bash
pnpm run pack:template -- --all --bump patch
```

## Release readiness

Inspect the actual site schema and view set. Optional project task and goal schemas do not replace delegated task leases. Keep publicIntake types out of public lists, related projections, published seeds and search. Never strip their privacy declaration to make a build pass.

Use `klz version --format json` to verify operationContract 3. Validate a generated workspace using `klz doctor --intent build`, `klz check --profile release` on reviewed code and `klz doctor --intent deploy` on the target. Verify actual page bindings after deployment. For automation, use the runner identity and a separate operation readiness check.

## Contract impact

Use a CLI with features.impact 1. Run `klz change plan --gate --format json` in a generated site before release. Every relation target must be supplied by the site. Each schema file contains exactly one YAML document. Unknown keys, including field-level default, fail validation. Supply initial values explicitly in site-owned writes.
