import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync, gzipSync } from "node:zlib";
import { integrityFor, parseStarterRegistry } from "./contract.mjs";

const registryDirectory = dirname(fileURLToPath(import.meta.url));
const packagesDirectory = resolve(registryDirectory, "../web");
const templatesManifestPath = resolve(registryDirectory, "../templates.json");
const expectedErrors = {
  valid: null,
  tampered: "INTEGRITY_MISMATCH",
  traversal: "UNSAFE_ARCHIVE_PATH",
  symlink: "UNSAFE_ARCHIVE_LINK",
  incompatible: "INCOMPATIBLE_ENGINE",
  "missing-integrity": "MISSING_INTEGRITY",
};

const IGNORED_STAGE_ENTRIES = new Set([
  "node_modules",
  "dist",
  "build",
  "out",
  ".astro",
  ".logs",
  ".DS_Store",
]);

function resolveTemplateDir(starterDirectory) {
  const nested = join(starterDirectory, "template");
  return existsSync(join(nested, "template.yaml")) ? nested : starterDirectory;
}

export function packStarter(starterId, destination) {
  const starterDirectory = resolve(packagesDirectory, starterId);
  const nestedTemplateDir = join(starterDirectory, "template");
  let packCwd = starterDirectory;
  let stageTmp = null;

  if (existsSync(join(nestedTemplateDir, "template.yaml"))) {
    stageTmp = mkdtempSync(join(tmpdir(), "klozon-fixture-stage-"));
    const filter = (src) => !IGNORED_STAGE_ENTRIES.has(basename(src));
    const templateEntries = readdirSync(nestedTemplateDir);
    for (const entry of templateEntries) {
      if (IGNORED_STAGE_ENTRIES.has(entry)) continue;
      cpSync(join(nestedTemplateDir, entry), join(stageTmp, entry), { recursive: true, filter });
    }
    for (const rootEntry of ["README.md", "LICENSE", "docs"]) {
      const srcPath = join(starterDirectory, rootEntry);
      if (existsSync(srcPath)) {
        cpSync(srcPath, join(stageTmp, rootEntry), { recursive: true, filter });
      }
    }
    const pkg = JSON.parse(readFileSync(join(starterDirectory, "package.json"), "utf8"));
    if (Array.isArray(pkg.files)) {
      pkg.files = pkg.files.flatMap((entry) =>
        entry === "template" ? templateEntries.filter((e) => !IGNORED_STAGE_ENTRIES.has(e)) : [entry],
      );
    }
    writeFileSync(join(stageTmp, "package.json"), `${JSON.stringify(pkg, null, 2)}\n`, "utf8");
    packCwd = stageTmp;
  }

  try {
    const output = execFileSync(
      "pnpm",
      ["pack", "--pack-destination", destination],
      { cwd: packCwd, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
    );
    const filename = output.trim().split("\n").at(-1).trim();
    const tarball = resolve(destination, filename);
    return { filename, path: tarball, data: readFileSync(tarball) };
  } finally {
    if (stageTmp) {
      rmSync(stageTmp, { recursive: true, force: true });
    }
  }
}

export function packCorporateStandard(destination) {
  return packStarter("corporate-standard", destination);
}

// Reads templates.json when present; otherwise builds a fallback from web/ so tests pass before packing.
export function loadStarterRegistry() {
  if (existsSync(templatesManifestPath)) {
    const manifest = JSON.parse(readFileSync(templatesManifestPath, "utf8"));
    const entries = [...(manifest.web ?? []), ...(manifest.app ?? []), ...(manifest.miniprogram ?? [])];
    const starters = entries.map((item) => {
      const frameworkNames = Object.keys(item.frameworks ?? {});
      const firstFw = frameworkNames.length > 0 ? item.frameworks[frameworkNames[0]] : {};
      return {
        id: item.name,
        version: item.version,
        source: item.source,
        integrity: item.integrity,
        frameworks: frameworkNames,
        styles: item.styles ?? [],
        engine: firstFw?.engine ?? ">=1.0.0 <2.0.0",
        sdk: firstFw?.sdk ?? "1.0.0",
        capabilities: item.capabilities ?? {},
      };
    });
    const payload = {
      schemaVersion: manifest.schemaVersion ?? 1,
      default: manifest.default ?? starters[0]?.id ?? "corporate-standard",
      starters,
    };
    return { fromDist: true, raw: `${JSON.stringify(payload)}\n` };
  }
  const starters = readdirSync(packagesDirectory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && existsSync(join(packagesDirectory, entry.name, "package.json")))
    .map((entry) => {
      const id = entry.name;
      const pkg = JSON.parse(readFileSync(join(packagesDirectory, id, "package.json"), "utf8"));
      const yaml = readFileSync(join(resolveTemplateDir(join(packagesDirectory, id)), "template.yaml"), "utf8");
      const engine = yaml.match(/^\s+engine:\s*["']?([^"'\n]+)["']?/m)?.[1]?.trim() ?? ">=1.0.0 <2.0.0";
      const sdk = yaml.match(/^\s+sdk:\s*["']?([^"'\n]+)["']?/m)?.[1]?.trim() ?? "1.0.0";
      return {
        id,
        version: pkg.version,
        source: `https://raw.githubusercontent.com/klozon-ai/klozon-templates/main/artifacts/web/${id}-${pkg.version}.tgz`,
        integrity: integrityFor(id),
        frameworks: ["astro"],
        styles: ["editorial-light"],
        engine,
        sdk,
        capabilities: { auth: false, commerce: false, leadForm: true, aiSupport: true },
      };
    });
  starters.sort((a, b) => (a.id === "corporate-standard" ? -1 : b.id === "corporate-standard" ? 1 : a.id.localeCompare(b.id)));
  const payload = { schemaVersion: 1, default: starters[0]?.id ?? "corporate-standard", starters };
  return { fromDist: false, raw: `${JSON.stringify(payload)}\n` };
}

export function generateRegistryFixtures(outputDirectory, starterTarball) {
  mkdirSync(outputDirectory, { recursive: true });
  const valid = readFileSync(starterTarball);
  const integrity = integrityFor(valid);
  const parsedRegistry = parseStarterRegistry(loadStarterRegistry().raw);
  const template = parsedRegistry.starters.find((s) => s.id === "corporate-standard") ?? parsedRegistry.starters[0];
  const featured = {
    schemaVersion: 1,
    default: template.id,
    starters: [{ ...template, source: "valid.tgz", integrity }],
  };
  const missingIntegrity = structuredClone(featured);
  delete missingIntegrity.starters[0].integrity;

  const archives = {
    "valid.tgz": valid,
    "tampered.tgz": tamper(valid),
    "traversal.tgz": createTarball([
      fileEntry("package/template.yaml", "schemaVersion: 1\n"),
      fileEntry("package/../escape.txt", "do not extract\n"),
    ]),
    "symlink.tgz": createTarball([
      fileEntry("package/template.yaml", "schemaVersion: 1\n"),
      symlinkEntry("package/escape", "../../outside"),
    ]),
    "incompatible.tgz": replaceTarText(
      valid,
      "package/template.yaml",
      'engine: ">=1.0.0 <2.0.0"',
      'engine: ">=9.0.0 <9.1.0"',
    ),
  };

  writeFileSync(join(outputDirectory, "starters.json"), `${JSON.stringify(featured, null, 2)}\n`);
  writeFileSync(join(outputDirectory, "missing-integrity.json"), `${JSON.stringify(missingIntegrity, null, 2)}\n`);
  for (const [name, data] of Object.entries(archives)) {
    writeFileSync(join(outputDirectory, name), data);
  }

  const manifest = {
    schemaVersion: 1,
    integrityAlgorithm: "sha256",
    validIntegrity: integrity,
    registry: "starters.json",
    sources: {
      featured: "Resolve the entry from registry, then validate its artifact and declared integrity.",
      Other: "Resolve the artifact URL directly with the same validIntegrity; do not read registry.",
    },
    cases: Object.entries(expectedErrors).map(([id, expectedError]) => ({
      id,
      sources: ["featured", "Other"],
      artifact: id === "missing-integrity" ? "valid.tgz" : `${id}.tgz`,
      integrity: id === "missing-integrity" ? null : integrity,
      expectedError,
    })),
    registryCases: [
      { id: "duplicate-id", sources: ["featured"], expectedError: "DUPLICATE_STARTER_ID" },
      { id: "unknown-schema-version", sources: ["featured"], expectedError: "UNSUPPORTED_SCHEMA_VERSION" },
      { id: "oversized", sources: ["featured"], expectedError: "REGISTRY_TOO_LARGE" },
    ],
  };
  writeFileSync(join(outputDirectory, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  return manifest;
}

export function snapshotDirectory(directory) {
  const snapshot = {};
  function walk(current) {
    for (const name of readdirSync(current, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const path = join(current, name.name);
      if (name.isDirectory()) walk(path);
      else snapshot[relative(directory, path)] = createHash("sha256").update(readFileSync(path)).digest("hex");
    }
  }
  walk(directory);
  return snapshot;
}

export function readTarEntries(data) {
  const tar = gunzipSync(data);
  const entries = [];
  for (let offset = 0; offset + 512 <= tar.length;) {
    const header = tar.subarray(offset, offset + 512);
    if (header.every((value) => value === 0)) break;
    const name = header.subarray(0, 100).toString("utf8").replace(/\0.*$/s, "");
    const size = Number.parseInt(header.subarray(124, 136).toString("ascii").replace(/\0.*$/s, "").trim(), 8) || 0;
    const type = String.fromCharCode(header[156] || 48);
    const linkname = header.subarray(157, 257).toString("utf8").replace(/\0.*$/s, "");
    const content = tar.subarray(offset + 512, offset + 512 + size);
    entries.push({ name, type, linkname, content });
    offset += 512 + Math.ceil(size / 512) * 512;
  }
  return entries;
}

function tamper(data) {
  return replaceTarText(data, "package/template.yaml", "Corporate Standard", "Corporate standarD");
}

function replaceTarText(data, entryName, before, after) {
  if (Buffer.byteLength(before) !== Buffer.byteLength(after)) throw new Error("replacement must preserve entry size");
  const entries = readTarEntries(data).filter((entry) => entry.type === "0" || entry.type === "\0");
  let replaced = false;
  const output = entries.map((entry) => {
    if (entry.name !== entryName) return fileEntry(entry.name, entry.content);
    const text = entry.content.toString("utf8");
    if (!text.includes(before)) throw new Error(`fixture text not found in ${entryName}: ${before}`);
    replaced = true;
    return fileEntry(entry.name, text.replace(before, after));
  });
  if (!replaced) throw new Error(`tar entry not found: ${entryName}`);
  return createTarball(output);
}

function fileEntry(name, content) {
  return { name, content: Buffer.isBuffer(content) ? content : Buffer.from(content), type: "0", linkname: "" };
}

function symlinkEntry(name, linkname) {
  return { name, content: Buffer.alloc(0), type: "2", linkname };
}

function createTarball(entries) {
  const chunks = [];
  for (const entry of entries) {
    if (Buffer.byteLength(entry.name) > 100 || Buffer.byteLength(entry.linkname) > 100) {
      throw new Error("fixture tar entry exceeds portable ustar field length");
    }
    const header = Buffer.alloc(512);
    header.write(entry.name, 0, 100, "utf8");
    writeOctal(header, 100, 8, entry.type === "2" ? 0o777 : 0o644);
    writeOctal(header, 108, 8, 0);
    writeOctal(header, 116, 8, 0);
    writeOctal(header, 124, 12, entry.content.length);
    writeOctal(header, 136, 12, 0);
    header.fill(32, 148, 156);
    header.write(entry.type, 156, 1, "ascii");
    header.write(entry.linkname, 157, 100, "utf8");
    header.write("ustar\0", 257, 6, "ascii");
    header.write("00", 263, 2, "ascii");
    let checksum = 0;
    for (const value of header) checksum += value;
    header.write(`${checksum.toString(8).padStart(6, "0")}\0 `, 148, 8, "ascii");
    chunks.push(header, entry.content);
    const padding = entry.content.length % 512;
    if (padding) chunks.push(Buffer.alloc(512 - padding));
  }
  chunks.push(Buffer.alloc(1024));
  return gzipSync(Buffer.concat(chunks), { level: 9, mtime: 0 });
}

function writeOctal(header, offset, length, value) {
  header.write(`${value.toString(8).padStart(length - 1, "0")}\0`, offset, length, "ascii");
}
