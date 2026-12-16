# Starter registry contracts

This directory owns the curated registry and shared fixture contract used by
the Go CLI and `@klozon-ai/create-site`. It is not a public template marketplace.

```sh
pnpm --dir registry test
pnpm --dir registry verify:http
```

`templates.json` has schema version 1 and is limited to 64 KiB and 32 curated
entries. `default` names the initially selected entry. Interactive selection and
`klz starter list` expose only the curated entries and a synthetic `Other`
choice. `Other` is not a JSON entry and has no version or integrity of its own;
it prompts for an npm identifier or explicit HTTPS tarball. Other resolution
does not fetch `templates.json`. Explicit HTTPS artifacts require an integrity
value supplied by the caller, while npm resolution obtains it from registry
metadata.

The curated `source` is an explicit HTTPS `.tgz` URL pinned by `sha256-...`
integrity (version-pinned `npm:` identifiers remain accepted for compatibility).
Because the digest pins the tarball bytes, `source` can be swapped to any HTTPS
host (GitHub raw, Releases, CDN, OSS, etc.) without changing client verification.
HTTP fixture entries may use a relative tarball URL so the same contract can be
served locally. Run `node scripts/pack.ts --all` to update `artifacts/` and `templates.json`
only after verifying all packages.

`fixtures.mjs` packs the official starter and deterministically creates a valid
archive, a same-size integrity mismatch, a `../` traversal entry, a symbolic
link, an incompatible engine range, and a registry entry without integrity.
`manifest.json` records the expected error and applies every artifact case to
both `featured` and `Other`. It also records the curated-only duplicate ID,
unknown schema version, and oversized-registry cases. Generated artifacts stay
in temporary directories; consumers should use the generator or manifest rather
than checking executable fixture payloads into source control.
