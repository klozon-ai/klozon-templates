# klozon-templates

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
