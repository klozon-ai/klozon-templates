import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { generateRegistryFixtures, packCorporateStandard } from "./fixtures.mjs";
import { integrityFor, parseStarterRegistry } from "./contract.mjs";

const temporary = mkdtempSync(join(tmpdir(), "klozon-registry-http-"));
let server;
try {
  const packed = packCorporateStandard(temporary);
  const fixtures = join(temporary, "fixtures");
  const manifest = generateRegistryFixtures(fixtures, packed.path);
  const types = { ".json": "application/json", ".tgz": "application/gzip" };
  server = createServer((request, response) => {
    const name = new URL(request.url, "http://localhost").pathname.slice(1);
    if (!["starters.json", "valid.tgz"].includes(name)) {
      response.writeHead(404).end();
      return;
    }
    const data = readFileSync(join(fixtures, name));
    response.writeHead(200, { "content-type": types[extname(name)], "content-length": data.length });
    response.end(data);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const registryResponse = await fetch(`${base}/starters.json`);
  assert.equal(registryResponse.status, 200);
  const registry = parseStarterRegistry(Buffer.from(await registryResponse.arrayBuffer()));
  const artifactResponse = await fetch(new URL(registry.starters[0].source, `${base}/`));
  assert.equal(artifactResponse.status, 200);
  const artifact = Buffer.from(await artifactResponse.arrayBuffer());
  assert.equal(integrityFor(artifact), registry.starters[0].integrity);
  assert.equal(integrityFor(artifact), manifest.validIntegrity);
  console.log(JSON.stringify({
    ok: true,
    package: packed.filename,
    registry: `${base}/starters.json`,
    tarball: `${base}/valid.tgz`,
    status: artifactResponse.status,
    bytes: artifact.length,
    integrity: manifest.validIntegrity,
  }, null, 2));
} finally {
  if (server) await new Promise((resolve) => server.close(resolve));
  rmSync(temporary, { recursive: true, force: true });
}
