import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { gunzipSync } from "node:zlib";
import { integrityFor, parseStarterRegistry } from "./contract.mjs";
import {
  generateRegistryFixtures,
  packCorporateStandard,
  readTarEntries,
  snapshotDirectory,
} from "./fixtures.mjs";

test("shared deterministic fixtures cover curated and Other sources", (context) => {
  const temporary = mkdtempSync(join(tmpdir(), "klozon-registry-fixtures-"));
  context.after(() => rmSync(temporary, { recursive: true, force: true }));
  const packed = packCorporateStandard(temporary);
  const first = join(temporary, "first");
  const second = join(temporary, "second");
  const manifest = generateRegistryFixtures(first, packed.path);
  generateRegistryFixtures(second, packed.path);

  assert.deepEqual(snapshotDirectory(first), snapshotDirectory(second));
  assert.deepEqual(
    manifest.cases.map((fixture) => fixture.id),
    ["valid", "tampered", "traversal", "symlink", "incompatible", "missing-integrity"],
  );
  for (const fixture of manifest.cases) {
    assert.deepEqual(fixture.sources, ["featured", "Other"], fixture.id);
  }
  assert.equal(integrityFor(readFileSync(join(first, "valid.tgz"))), manifest.validIntegrity);
  assert.notEqual(integrityFor(readFileSync(join(first, "tampered.tgz"))), manifest.validIntegrity);
  assert.ok(readTarEntries(readFileSync(join(first, "traversal.tgz"))).some((entry) => entry.name.includes("../")));
  assert.ok(readTarEntries(readFileSync(join(first, "symlink.tgz"))).some((entry) => entry.type === "2"));
  const incompatible = readTarEntries(readFileSync(join(first, "incompatible.tgz")))
    .find((entry) => entry.name === "package/template.yaml");
  assert.match(incompatible.content.toString("utf8"), /engine: ">=9\.0\.0 <9\.1\.0"/);

  const featured = parseStarterRegistry(readFileSync(join(first, "starters.json")));
  assert.equal(featured.starters[0].integrity, manifest.validIntegrity);
  assert.equal(JSON.parse(readFileSync(join(first, "missing-integrity.json"))).starters[0].integrity, undefined);
  assert.throws(
    () => parseStarterRegistry(readFileSync(join(first, "missing-integrity.json"))),
    { code: "MISSING_INTEGRITY" },
  );
  assert.equal(gunzipSync(readFileSync(join(first, "valid.tgz"))).length > 0, true);
});
