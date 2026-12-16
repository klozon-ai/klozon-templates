import assert from "node:assert/strict";
import test from "node:test";
import { integrityFor, parseStarterRegistry, starterChoices, validIdentifier } from "./contract.mjs";
import { loadStarterRegistry } from "./fixtures.mjs";

const source = loadStarterRegistry().raw;

test("curated registry exposes the curated starters and synthetic Other", () => {
  const registry = parseStarterRegistry(source);
  assert.deepEqual(starterChoices(registry), [
    ...registry.starters.map((starter) => ({
      id: starter.id,
      version: starter.version,
      default: starter.id === registry.default,
    })),
    { id: "Other", default: false },
  ]);
  assert.equal(registry.starters.some((starter) => starter.id === "Other"), false);
});

test("registry rejects payloads over the shared size limit", () => {
  const oversized = `${source.slice(0, -1)},"padding":"${"x".repeat(64 * 1024)}"}`;
  assert.throws(() => parseStarterRegistry(oversized), { code: "REGISTRY_TOO_LARGE" });
});

test("registry rejects duplicate IDs", () => {
  const registry = JSON.parse(source);
  registry.starters.push(registry.starters[0]);
  assert.throws(() => parseStarterRegistry(JSON.stringify(registry)), { code: "DUPLICATE_STARTER_ID" });
});

test("registry rejects unknown schema versions", () => {
  const registry = JSON.parse(source);
  registry.schemaVersion = 2;
  assert.throws(() => parseStarterRegistry(JSON.stringify(registry)), { code: "UNSUPPORTED_SCHEMA_VERSION" });
});

test("curated sources are version-pinned npm identifiers or HTTPS tarball URLs", () => {
  const registry = parseStarterRegistry(source);
  const httpsPattern = /^https:\/\/[^\s]+\.tgz$/;
  for (const entry of registry.starters) {
    const escaped = entry.version.replace(/\./g, "\\.");
    const npmPattern = new RegExp(`^npm:@klozon-ai/starter-${entry.id}@${escaped}$`);
    assert.ok(
      npmPattern.test(entry.source) || httpsPattern.test(entry.source),
      `expected npm: or https://*.tgz source for ${entry.id}, got ${entry.source}`,
    );
  }
  assert.equal(integrityFor("test"), "sha256-n4bQgYhMfWWaL+qgxVrQFaO/TxsrC4Is0V1sFbDwCgg=");
});

test("validIdentifier mirrors the engine's declarative-name rule", () => {
  for (const name of ["astro", "leadForm", "ai-support", "member_portal", "a", "A1"]) {
    assert.equal(validIdentifier(name), true, name);
  }
  for (const name of ["", "1astro", "-astro", "astro-", "astro--x", "astro-", "a".repeat(65), "astro x", "astro.x", "ast/ro"]) {
    assert.equal(validIdentifier(name), false, JSON.stringify(name));
  }
  assert.equal(validIdentifier(undefined), false);
  assert.equal(validIdentifier(42), false);
});

test("registry rejects invalid framework names", () => {
  const registry = JSON.parse(source);
  registry.starters[0].frameworks = ["astro", "1bad"];
  assert.throws(() => parseStarterRegistry(JSON.stringify(registry)), { code: "INVALID_FRAMEWORK" });
});

test("registry rejects invalid capability names", () => {
  const registry = JSON.parse(source);
  registry.starters[0].capabilities = { ...registry.starters[0].capabilities, "bad name": true };
  assert.throws(() => parseStarterRegistry(JSON.stringify(registry)), { code: "INVALID_CAPABILITY" });
});

test("registry accepts unknown but well-formed capability names", () => {
  // Capability names are data: a new name must pass without an engine change.
  const registry = JSON.parse(source);
  registry.starters[0].capabilities = { ...registry.starters[0].capabilities, booking: true };
  const parsed = parseStarterRegistry(JSON.stringify(registry));
  assert.equal(parsed.starters[0].capabilities.booking, true);
});
