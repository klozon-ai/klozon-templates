# klozon-templates

The industry manifest selects which schemas and views a new site receives. AI support is opt-in. Install the support module and configure the model on the server when needed. Basic answers require no workflow token.

These templates target operation contract 3. Every schema with `publicIntake: true` must declare `intakeCapability`. The site must enable that capability. For ecommerce-store, see the [payment guide](web/ecommerce-store/README.md) for commerce 1.2.0 and the optional WeChat Pay and Alipay adapters. SHOP_API_URL is for legacy deployments only.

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

### Server-side module actions

Template installation does not enable any action. Review the selection from `klz module inspect` in the site workspace, apply the reviewed migration and validate with `klz route check`. Keep the Agent credential on the server. Bind the route ID and method in server code. Derive subject from a verified session and retain the request key and review credential with the server-side intent. Discard incoming Authorization, Klz-Subject, Klz-Confirm, Klz-Dry-Run and Idempotency-Key headers. Keep private responses out of public page caches.

The current ecommerce-store template continues using its existing storefront until an explicit transaction cutover. Run `node --test scripts/checkout.test.mjs` with Node 24 to verify the checkout handler discards untrusted control headers.

For an independently approved module write, the server retains the reviewed difference and approval digest with the pending intent. The reviewer uses a separate authorized identity. Strip Klz-Approve-Digest from incoming browser headers along with the confirmation and subject headers. Automatic writes use the exact site-selected machine identity.

### Optional third-party module queries

The site's backend can install a module generated from business, data, query, transaction, workflow or script templates. Adopt content schemas and workflows through the site review flow, preview required migrations and copy the reviewed action selection into the site's routes directory. Templates may use the core SDK's named view method for selected queries. Use privateView and requireComplete in server-side restricted calls, with a scoped Agent credential. Public page construction should consume only data intended for public exposure.

### Official business module adoption

Official module trial actions remain compatible with their pinned packages. Persisted CRM, analytics, revenue and page review actions require explicit module source, migration review, selected routes/views and scoped permissions. Keep public pages independent of private business data. The site's CRM write ownership must be selected before activating local or external synchronization. Use server-side private view calls for authorized operational data and keep outreach and budget decisions within their reviewed workflows.

### Basic AI answers without a support module

When a site opts in to basic chat, merge the site's explicit ai.chat configuration into the workspace configuration and enable its named capability. POST /api/v1/ai/chat accepts message, lang and short previous context; JSON and SSE use the site's grounded sources. No support module, workflow Agent or browser widget is required. For the older getAiContext operation, explicitly bind ai.context.capability in the site configuration. Existing support workflow integrations retain their existing endpoint.

Keep model settings on the backend. For Cloudflare Containers, deploy the current container-env.mjs helper with the Worker so KLZ_LLM_PROVIDER and KLZ_LLM_TOOLS reach the container. Keep these bindings out of Pages. Render citations from the current response, including the case where all file sources have been disabled.

### Collaboration and chat in packaged templates

Run `node scripts/pack.ts --all` at the repository root. The packer derives the
optional `<industry>-team` variant from each base industry's contracts. For local
testing unpack the archive and point `klz new` at its `package` directory with
`--from-dir`. The default selection stays lean. For example, `--industry corporate-team`
adds task, feedback and goal schemas and both restricted views. Keep private
records in draft. Grant permissions separately.

The packer checks the pinned ai-chat archive in artifacts/sdk and uses a local
file dependency in each shipped Astro project. To update it, build and pack
packages/ai-chat in klozon-sdk, verify its integrity manifest, review the digest
in scripts/pack.ts and repack. No registry publication is required for these builds.
For support mode, enable aiSupport and set PUBLIC_KLOZON_SUPPORT_ENDPOINT to a
same-origin proxy path that accepts message, lang and previous. Bind the workflow
and its scoped credential on the server. Never point the widget directly at a
bearer-protected workflow. Existing 2.1 clients use a separate site adapter.
