import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { integrityFor, parseStarterRegistry } from "./contract.mjs";
import { loadStarterRegistry, packStarter, readTarEntries } from "./fixtures.mjs";
import { nextSemver, parseCliArgs, syncTemplateVersions } from "../scripts/pack.ts";

const { fromDist, raw } = loadStarterRegistry();
const registry = parseStarterRegistry(raw);

test("template bump synchronizes metadata from the root package version", () => {
  const root = mkdtempSync(join(tmpdir(), "klozon-template-version-"));
  const packageDir = join(root, "sample");
  const templateDir = join(packageDir, "template");
  const astroDir = join(templateDir, "astro");
  mkdirSync(astroDir, { recursive: true });

  const packagePath = join(packageDir, "package.json");
  const templatePath = join(templateDir, "template.yaml");
  const manifestPath = join(templateDir, "template.manifest.json");
  const frameworkPackagePath = join(astroDir, "package.json");

  writeFileSync(packagePath, JSON.stringify({ name: "sample", version: "1.2.3" }));
  writeFileSync(
    templatePath,
    [
      "schemaVersion: 1",
      "name: sample",
      "version: 1.2.3",
      "frameworks:",
      "  astro:",
      "    version: 1.2.3",
      "    directory: astro",
      '    engine: "=1.2.3"',
      "manifest: template.manifest.json",
      "",
    ].join("\n"),
  );
  writeFileSync(manifestPath, JSON.stringify({ name: "sample", version: "1.2.3", requires: {} }));
  writeFileSync(frameworkPackagePath, JSON.stringify({ name: "sample-astro", version: "1.2.3" }));

  try {
    assert.equal(nextSemver("1.2.3", "patch"), "1.2.4");
    assert.equal(nextSemver("1.2.3", "minor"), "1.3.0");
    assert.equal(nextSemver("1.2.3", "major"), "2.0.0");
    assert.equal(syncTemplateVersions(packageDir, "patch"), "1.2.4");

    assert.equal(JSON.parse(readFileSync(packagePath, "utf8")).version, "1.2.4");
    assert.equal(JSON.parse(readFileSync(manifestPath, "utf8")).version, "1.2.4");
    assert.equal(JSON.parse(readFileSync(frameworkPackagePath, "utf8")).version, "1.2.4");
    assert.match(readFileSync(templatePath, "utf8"), /engine: "=1\.2\.4"/);
    assert.match(readFileSync(templatePath, "utf8"), /^version: 1\.2\.4$/m);
    assert.match(readFileSync(templatePath, "utf8"), /^\s+version: 1\.2\.4$/m);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("version bumps require an explicit template or --all", () => {
  assert.equal(parseCliArgs(["agency-services", "--bump", "patch"], "/tmp").bump, "patch");
  assert.equal(parseCliArgs(["--", "agency-services", "--bump", "patch"], "/tmp").starterId, "agency-services");
  assert.equal(parseCliArgs(["--all", "--bump", "minor"], "/tmp").bump, "minor");
  assert.throws(() => parseCliArgs(["--bump", "patch"], "/tmp"), /requires a starter-id or explicit --all/);
  assert.throws(() => parseCliArgs(["sample", "--bump", "next"], "/tmp"), /must be patch, minor, or major/);
});

function assertRenderingContract(starter, byName, manifest) {
  const read = path => byName.get("package/astro/" + path).content.toString();
  const guide = read("README.md");
  assert.match(guide, /klz dev/);
  assert.match(guide, /klz template check --manifest template\/template\.manifest\.json/);
  assert.doesNotMatch(guide, /pnpm dev|KLOZON_SITE=default|--manifest \.\.\//);
  for (const [, path] of guide.matchAll(/`(src\/pages\/[^\x60]+)`/g)) {
    assert.ok(byName.has("package/astro/" + path), starter.id + ": " + path);
  }
  for (const [, route] of guide.matchAll(/`(\/[^/\x60]+\/\[slug\][^\x60]*)`/g)) {
    assert.ok(byName.has("package/astro/src/pages" + route + ".astro"), route);
  }
  for (const [type, contract] of Object.entries(manifest.requires)) {
    if (!["lead", "order_inquiry"].includes(type)) {
      assert.equal(contract.fields.i18n, "json", starter.id + "/" + type);
    }
  }
  for (const [name, file] of byName) {
    if (!name.startsWith("package/astro/src/") || !/\.(astro|ts)$/.test(name)) continue;
    const source = file.content.toString();
    for (const [, type] of source.matchAll(/(?:klz|getKlozonClient\(\))\.(?:list|get|singleton)\("([a-z_]+)"/g)) {
      assert.ok(manifest.requires[type], name + " reads " + type);
    }
    for (const [, target] of source.matchAll(/include:\s*\["([a-z_]+)"\]/g)) {
      assert.ok(manifest.requires[target]?.fields.title, name + " includes " + target);
    }
  }
}

function assertCommonContract(starter, entries) {
  for (const entry of entries) {
    assert.match(entry.name, /^package\//, entry.name);
    assert.ok(!entry.name.split("/").includes(".."), entry.name);
    assert.ok(["0", "\0", "5"].includes(entry.type), `${entry.type}: ${entry.name}`);
    assert.ok(!entry.name.includes("node_modules/"), entry.name);
    assert.ok(!entry.name.includes("/dist/"), entry.name);
    assert.ok(!entry.name.includes("/.astro/"), entry.name);
    assert.doesNotMatch(entry.name, /\/(?:\.env[^/]*|\.npmrc|\.logs|\.gitkeep)(?:\/|$)/);
    if (entry.name.endsWith("/industry.yaml") && !entry.name.endsWith("-team/industry.yaml")) {
      assert.doesNotMatch(entry.content.toString("utf8"), /(?:schemas\/(?:task|feedback|goal)|views\/(?:task_board|audit_trail))\./);
    }
    if (entry.name.endsWith("/template.yaml") || entry.name.includes("/presets/")) {
      assert.doesNotMatch(entry.content.toString("utf8"), /aiSupport:\s*true/);
    }
  }

  const byName = new Map(entries.map((entry) => [entry.name, entry]));
  const metadata = byName.get("package/template.yaml").content.toString();
  assert.match(metadata, /singleLocales: \[zh-CN, en\]/);
  assert.match(byName.get("package/astro/src/lib/i18n.ts").content.toString(), /PUBLIC_SINGLE_LOCALE/);
  for (const industry of entries.filter((e) => e.name.endsWith("/industry.yaml"))) {
    const text = industry.content.toString();
    const dir = industry.name.slice(0, -"industry.yaml".length);
    const viewFiles = [...text.matchAll(/^  - (views\/[^\n]+\.sqlite\.sql)$/gm)];
    assert.ok(viewFiles.length, industry.name);
    for (const [, sqlite] of viewFiles) {
      const expected = byName.get(dir + sqlite).content.toString().split("--- */")[0];
      assert.match(expected, /^output:$/m);
      for (const driver of ["sqlite", "mysql", "postgres"]) {
        const file = sqlite.replace(".sqlite.", "." + driver + ".");
        assert.ok(text.includes("  - " + file + "\n"), file);
        const sql = byName.get(dir + file).content.toString();
        assert.equal(sql.split("--- */")[0], expected, file);
        if (driver === "postgres") assert.doesNotMatch(sql, /\bpayload\s*->/, file);
        if (/\bAS (featured|highlighted)\b/.test(sql)) {
          assert.match(expected, /^  (featured|highlighted): boolean$/m, file);
        }
      }
    }
    const types = text.match(/^  types: \[([^\]]+)\]/m)?.[1].split(", ");
    assert.ok(types?.length, industry.name);
    const schemas = [...text.matchAll(/^-?\s*- schemas\/(\w+)\.yaml$/gm)].map((m) => m[1]);
    const business = schemas.filter((t) => !["site_config", "page", "lead", "order_inquiry", "task", "goal", "feedback"].includes(t));
    assert.deepEqual(types, business.sort(), industry.name);
    for (const type of types) {
      const records = JSON.parse(byName.get(dir + "content/" + type + ".json").content.toString());
      assert.ok(records.length > 0, type);
      assert.equal(new Set(records.map((r) => r.slug)).size, records.length);
      for (const row of records) {
        assert.ok(row.slug && row.status === "published" && row.i18n?.en, type);
      }
    }
    const preset = text.match(/^preset: (.+)$/m)[1];
    const seed = byName.get(dir + "presets/" + preset + ".yaml").content.toString();
    for (const slug of ["home", "contact", "privacy", "terms"]) {
      assert.ok(seed.includes("  - slug: " + slug + "\n"), preset + "/" + slug);
    }
  }

  const team = entries.find(e => e.name.endsWith("-team/industry.yaml"));
  assert.ok(team, starter.id);
  const root = team.name.slice(0, -"industry.yaml".length);
  const industry = root.split("/").at(-2);
  assert.ok(byName.get("package/template.yaml").content.toString().includes("  - " + industry + "\n"));
  for (const file of [
    ...["task", "feedback", "goal"].map(type => "schemas/" + type + ".yaml"),
    ...["task_board", "audit_trail"].flatMap(view => ["sqlite","mysql","postgres"].map(db => "views/" + view + "." + db + ".sql")),
  ]) {
    assert.ok(team.content.toString().includes("  - " + file + "\n"), file);
    assert.ok(byName.has(root + file), root + file);
  }
  assert.match(byName.get(root + "views/audit_trail.sqlite.sql").content.toString(), /^role: auditor$/m);
  for (const required of [
    "package/package.json",
    "package/template.yaml",
    "package/template.manifest.json",
  ]) {
    assert.ok(byName.has(required), `${starter.id}: missing ${required}`);
  }

  if (starter.id === "ecommerce-store") {
    const checkout = byName.get("package/astro/src/pages/api/checkout.ts").content.toString("utf8");
    assert.match(checkout, /process.env.SHOP_API_URL/);
    assert.doesNotMatch(checkout, /KLOZON_BASE_URL/);
    const inquiry = byName.get("package/industries/ecommerce/schemas/order_inquiry.yaml").content.toString("utf8");
    assert.match(inquiry, /^publicIntake: true$/m);
    assert.match(inquiry, /^intakeCapability: leadForm$/m);
  }
  const rootManifestText = byName.get("package/template.manifest.json").content.toString("utf8");
  const rootManifest = JSON.parse(rootManifestText);
  const pkg = JSON.parse(byName.get("package/package.json").content.toString("utf8"));
  const template = byName.get("package/template.yaml").content.toString("utf8");

  // Intake declarations must survive packing. Removing this bit silently turns
  // private submissions into ordinary publishable content.
  const forms = entries.filter(e => e.name.endsWith("/schemas/lead.yaml"));
  if (/^\s+leadForm:\s*true\s*$/m.test(template)) assert.ok(forms.length, starter.id);
  for (const entry of forms) {
    assert.match(entry.content.toString("utf8"), /^intakeCapability: leadForm$/m);
    assert.match(entry.content.toString("utf8"), /^publicIntake:\s*true\s*$/m, entry.name);
  }
  assert.equal(rootManifest.name, starter.id);
  // One version, declared everywhere. A stale copy ships a package whose
  // manifest or template disagrees with the curated entry.
  assert.equal(pkg.version, starter.version);
  assert.equal(rootManifest.version, starter.version);
  const escaped = starter.version.replace(/\./g, "\\.");
  assert.match(template, new RegExp(`^version: ${escaped}$`, "m"));
  assert.match(template, new RegExp(`^\\s+version: ${escaped}$`, "m"));

  for (const framework of starter.frameworks) {
    const manifestPath = `package/${framework}/template.manifest.json`;
    assert.ok(!byName.has(manifestPath), `${starter.id}: unexpected duplicate ${manifestPath}`);
    const frameworkPkgPath = `package/${framework}/package.json`;
    if (byName.has(frameworkPkgPath)) {
      const frameworkPkg = JSON.parse(byName.get(frameworkPkgPath).content.toString("utf8"));
      assert.equal(frameworkPkg.version, starter.version);
      if (framework === "astro") {
        assertRenderingContract(starter, byName, rootManifest);
        assert.ok(byName.has("package/astro/src/pages/sitemap.xml.ts"), starter.id);
        assert.ok(template.includes(`sdk: "${starter.sdk}"`), starter.id);
        const workspace = byName.get("package/astro/pnpm-workspace.yaml").content.toString();
        for (const name of ["@klozon-ai/astro", "@klozon-ai/core"]) {
          assert.equal(frameworkPkg.dependencies[name], starter.sdk, starter.id);
          assert.ok(workspace.includes(`'${name}@${starter.sdk}'`), starter.id);
        }
        const mount = byName.get("package/astro/src/components/AiChatMount.astro").content.toString();
        assert.match(mount, /PUBLIC_KLOZON_SUPPORT_ENDPOINT/);
        assert.doesNotMatch(mount, /\/api\/v1\/(?:support\/chat|workflows\/stream)/);
        const dep = frameworkPkg.dependencies["@klozon-ai/ai-chat"];
        assert.ok(typeof dep === "string" && (/^file:\.\/vendor\//.test(dep) || /^\^?\d+\.\d+\.\d+$/.test(dep)), `${starter.id}: invalid @klozon-ai/ai-chat dependency ${dep}`);
        if (dep.startsWith("file:./vendor/")) {
          assert.ok(byName.has("package/astro/" + dep.slice(7)));
        }
      }
    }
  }
}

for (const starter of registry.starters) {
  test(`published tarball for ${starter.id} is self-contained and matches curated integrity`, (context) => {
    const temporary = mkdtempSync(join(tmpdir(), `klozon-starter-${starter.id}-`));
    context.after(() => rmSync(temporary, { recursive: true, force: true }));
    const packed = packStarter(starter.id, temporary);
    if (fromDist) {
      assert.equal(integrityFor(packed.data), starter.integrity);
    }

    const entries = readTarEntries(packed.data);
    assertCommonContract(starter, entries);

    if (starter.id === "corporate-standard") {
      assert.ok(entries.length > 40);
      const industry = entries.find(e => e.name === "package/industries/corporate/industry.yaml");
      assert.match(industry.content.toString("utf8"), /schemas\/category\.yaml/);
      const names = new Set(entries.map((entry) => entry.name));
      for (const required of [
        "package/astro/package.json",
        "package/astro/astro.config.mjs",
        "package/astro/src/styles/global.css",
        "package/astro/pnpm-lock.yaml",
        "package/astro/src/styles/tokens.css",
        "package/industries/corporate/industry.yaml",
        "package/industries/corporate/schemas/site_config.yaml",
        "package/industries/corporate/schemas/category.yaml",
        "package/industries/corporate/presets/corporate-showcase.yaml",
        "package/industries/corporate/views/top_products.sqlite.sql",
        "package/styles/editorial-light.yaml",
        "package/styles/minimal-light.yaml",
        "package/styles/corporate-blue.yaml",
      ]) {
        assert.ok(names.has(required), required);
      }

      const template = entries.find((entry) => entry.name === "package/template.yaml").content.toString("utf8");
      assert.match(template, /engine: "=1\.3\.1"/);
      assert.match(template, /leadForm: true/);
    }
  });
}
