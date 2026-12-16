import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import {
  REGISTRY_MAX_BYTES,
  REGISTRY_MAX_STARTERS,
  REGISTRY_SCHEMA_VERSION,
  parseStarterRegistry,
  validIdentifier,
} from "./contract.mjs";
import { loadStarterRegistry } from "./fixtures.mjs";

/**
 * Cross-repository drift guard.
 *
 * The curated registry is consumed by three independent implementations: this
 * module, the Go engine (`internal/starter/remote`) and `@klozon-ai/create-site`.
 * Nothing in the type system links them, so a silent divergence means an entry
 * is accepted here but rejected by `klz init` or `npm create` (or the reverse).
 *
 * These assertions read the sibling checkouts when they are available and skip
 * otherwise, so the published repository stays testable standalone. Set
 * KLZ_ENGINE_REPO / KLZ_SDK_REPO to point at explicit checkouts.
 */

const registryDirectory = dirname(fileURLToPath(import.meta.url));
// registry/ -> klozon-templates/ -> GolandProjects/ -> sibling checkouts.
const defaultEngineRepo = resolve(registryDirectory, "../../klozon");
const defaultSdkRepo = resolve(registryDirectory, "../../klozon-sdk");

const engineRepo = process.env.KLZ_ENGINE_REPO ?? defaultEngineRepo;
const sdkRepo = process.env.KLZ_SDK_REPO ?? defaultSdkRepo;

function readIfPresent(path) {
  return existsSync(path) ? readFileSync(path, "utf8") : null;
}

test("registry limits match the engine catalog limits", (context) => {
  const registrySource = readIfPresent(resolve(engineRepo, "engine/internal/starter/remote/registry.go"));
  const configSource = readIfPresent(resolve(engineRepo, "engine/internal/config/config.yaml"));
  if (registrySource === null || configSource === null) {
    context.skip("klozon engine checkout not available");
    return;
  }

  // `len(catalog.Starters) > 32` in the engine's Featured().
  assert.match(registrySource, new RegExp(`len\\(catalog\\.Starters\\) > ${REGISTRY_MAX_STARTERS}\\b`));
  // `starter.maxCatalogBytes` default in config.yaml.
  assert.match(configSource, new RegExp(`maxCatalogBytes:\\s*${REGISTRY_MAX_BYTES}\\b`));
  // `catalog.SchemaVersion != 1`
  assert.match(registrySource, new RegExp(`catalog\\.SchemaVersion != ${REGISTRY_SCHEMA_VERSION}\\b`));
});

test("declarative-name rule matches the engine's naming package", (context) => {
  const namingSource = readIfPresent(resolve(engineRepo, "engine/internal/naming/naming.go"));
  if (namingSource === null) {
    context.skip("klozon engine checkout not available");
    return;
  }

  const pattern = namingSource.match(/regexp\.MustCompile\(`([^`]+)`\)/)?.[1];
  assert.ok(pattern, "engine naming.go must declare an identifier pattern");
  const engineIdentifier = new RegExp(pattern);

  for (const name of ["astro", "leadForm", "ai-support", "member_portal", "a", "A1", "1bad", "", "astro-", "astro x"]) {
    const expected = engineIdentifier.test(name) && name.length > 0 && name.length <= 64;
    assert.equal(validIdentifier(name), expected, JSON.stringify(name));
  }
});

test("registry limits and name rule match @klozon-ai/create-site", (context) => {
  const registrySource = readIfPresent(resolve(sdkRepo, "packages/create-site/src/registry.ts"));
  const compatSource = readIfPresent(resolve(sdkRepo, "packages/create-site/src/compat.ts"));
  if (registrySource === null || compatSource === null) {
    context.skip("klozon-sdk checkout not available");
    return;
  }

  // create-site may write the limit as a literal or as `64 * 1024`.
  assert.match(
    registrySource,
    new RegExp(`MAX_STARTERS_BYTES = (?:${REGISTRY_MAX_BYTES}|${REGISTRY_MAX_BYTES / 1024} \\* 1024)\\b`),
  );
  assert.match(registrySource, new RegExp(`MAX_FEATURED_STARTERS = ${REGISTRY_MAX_STARTERS}\\b`));

  const pattern = compatSource.match(/const IDENTIFIER = \/([^/]+)\/;/)?.[1];
  assert.ok(pattern, "create-site compat.ts must declare an identifier pattern");
  const sdkIdentifier = new RegExp(pattern);

  for (const name of ["astro", "leadForm", "ai-support", "member_portal", "1bad", "", "astro-", "astro x"]) {
    assert.equal(validIdentifier(name), sdkIdentifier.test(name) && name.length > 0 && name.length <= 64, JSON.stringify(name));
  }
});

test("the generated or fallback curated registry passes every shared rule", () => {
  const registry = parseStarterRegistry(loadStarterRegistry().raw);
  const starter = registry.starters[0];

  assert.ok(starter.frameworks.length > 0, "engine requires a non-empty frameworks array");
  assert.ok(starter.engine.length > 0 && starter.sdk.length > 0, "engine requires engine and sdk ranges");
  for (const framework of starter.frameworks) assert.equal(validIdentifier(framework), true, framework);
  for (const capability of Object.keys(starter.capabilities)) assert.equal(validIdentifier(capability), true, capability);
});
