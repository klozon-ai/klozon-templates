import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { integrityFor, parseStarterRegistry } from "./contract.mjs";
import { loadStarterRegistry, packStarter, readTarEntries } from "./fixtures.mjs";

const { fromDist, raw } = loadStarterRegistry();
const registry = parseStarterRegistry(raw);

function assertCommonContract(starter, entries) {
  for (const entry of entries) {
    assert.match(entry.name, /^package\//, entry.name);
    assert.ok(!entry.name.split("/").includes(".."), entry.name);
    assert.ok(["0", "\0", "5"].includes(entry.type), `${entry.type}: ${entry.name}`);
    assert.ok(!entry.name.includes("node_modules/"), entry.name);
    assert.ok(!entry.name.includes("/dist/"), entry.name);
    assert.ok(!entry.name.includes("/.astro/"), entry.name);
  }

  const byName = new Map(entries.map((entry) => [entry.name, entry]));
  for (const required of [
    "package/package.json",
    "package/template.yaml",
    "package/template.manifest.json",
  ]) {
    assert.ok(byName.has(required), `${starter.id}: missing ${required}`);
  }

  const rootManifestText = byName.get("package/template.manifest.json").content.toString("utf8");
  const rootManifest = JSON.parse(rootManifestText);
  const pkg = JSON.parse(byName.get("package/package.json").content.toString("utf8"));
  const template = byName.get("package/template.yaml").content.toString("utf8");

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
    if (byName.has(manifestPath)) {
      assert.equal(byName.get(manifestPath).content.toString("utf8"), rootManifestText);
    }
    const frameworkPkgPath = `package/${framework}/package.json`;
    if (byName.has(frameworkPkgPath)) {
      const frameworkPkg = JSON.parse(byName.get(frameworkPkgPath).content.toString("utf8"));
      assert.equal(frameworkPkg.version, starter.version);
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
      const names = new Set(entries.map((entry) => entry.name));
      for (const required of [
        "package/astro/template.manifest.json",
        "package/astro/package.json",
        "package/astro/astro.config.mjs",
        "package/astro/src/styles/global.css",
        "package/astro/src/styles/tokens.css",
        "package/industries/corporate/industry.yaml",
        "package/industries/corporate/schemas/site_config.yaml",
        "package/industries/corporate/presets/corporate-showcase.yaml",
        "package/industries/corporate/views/top_products.sqlite.sql",
        "package/styles/editorial-light.yaml",
        "package/styles/minimal-light.yaml",
        "package/styles/corporate-blue.yaml",
      ]) {
        assert.ok(names.has(required), required);
      }

      const template = entries.find((entry) => entry.name === "package/template.yaml").content.toString("utf8");
      assert.match(template, /engine: ">=0\.1\.0 <1\.0\.0"/);
      assert.match(template, /sdk: "0\.1\.0"/);
      assert.match(template, /leadForm: true/);
    }
  });
}
