import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

type Platform = "web" | "app" | "miniprogram";

interface FrameworkMeta {
  version?: string;
  directory?: string;
  engine?: string;
  sdk?: string;
}

interface ParsedTemplateYaml {
  schemaVersion?: number;
  name?: string;
  version?: string;
  title?: string;
  description?: string;
  industries: string[];
  frameworks: Record<string, FrameworkMeta>;
  styles: string[];
  manifest?: string;
  capabilities: Record<string, boolean>;
}

interface TemplateEntry {
  name: string;
  title: string;
  description: string;
  version: string;
  source?: string;
  integrity?: string;
  industries: string[];
  styles: string[];
  capabilities: Record<string, boolean>;
  frameworks: Record<string, FrameworkMeta>;
}

interface TemplatesManifest {
  schemaVersion: number;
  default: string;
  web: TemplateEntry[];
  app: TemplateEntry[];
  miniprogram: TemplateEntry[];
}

interface CliOptions {
  starterId: string;
  platform: Platform;
  packAll: boolean;
  manifestOnly: boolean;
  pretty: boolean;
  sourceOverride: string;
  sourceBase: string;
  outPath: string;
}

const PLATFORMS: Platform[] = ["web", "app", "miniprogram"];
const DEFAULT_SOURCE_BASE =
  "https://raw.githubusercontent.com/klozon-ai/klozon-templates/main/artifacts";

function stripQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function parseScalar(value: string): string | number | boolean {
  const unquoted = stripQuotes(value);
  if (unquoted === "true") return true;
  if (unquoted === "false") return false;
  if (/^-?\d+(\.\d+)?$/.test(unquoted) && unquoted === value.trim()) {
    return Number(unquoted);
  }
  return unquoted;
}

/**
 * Minimal YAML parser tailored for template.yaml structure.
 * Avoids external dependencies so the script runs directly on Node 24+.
 */
function parseTemplateYaml(content: string): ParsedTemplateYaml {
  const result: ParsedTemplateYaml = {
    industries: [],
    frameworks: {},
    styles: [],
    capabilities: {},
  };

  let section: string | null = null;
  let currentFramework: string | null = null;

  for (const rawLine of content.split(/\r?\n/)) {
    const stripped = rawLine.trim();
    if (!stripped || stripped.startsWith("#")) continue;

    const indent = rawLine.length - rawLine.trimStart().length;

    if (indent === 0) {
      currentFramework = null;
      const colonIdx = stripped.indexOf(":");
      if (colonIdx === -1) continue;

      const key = stripped.slice(0, colonIdx).trim();
      const val = stripped.slice(colonIdx + 1).trim();

      if (!val) {
        section = key;
        continue;
      }

      section = null;
      const parsed = parseScalar(val);
      if (key === "schemaVersion" && typeof parsed === "number") {
        result.schemaVersion = parsed;
      } else if (
        (key === "name" ||
          key === "version" ||
          key === "title" ||
          key === "description" ||
          key === "manifest") &&
        typeof parsed === "string"
      ) {
        result[key] = parsed;
      }
      continue;
    }

    if (section === "industries" && stripped.startsWith("- ")) {
      result.industries.push(stripQuotes(stripped.slice(2)));
    } else if (section === "styles" && stripped.startsWith("- ")) {
      result.styles.push(stripQuotes(stripped.slice(2)));
    } else if (section === "capabilities") {
      const colonIdx = stripped.indexOf(":");
      if (colonIdx !== -1) {
        const key = stripped.slice(0, colonIdx).trim();
        const val = stripped.slice(colonIdx + 1).trim();
        result.capabilities[key] = val.toLowerCase() === "true";
      }
    } else if (section === "frameworks") {
      if (indent === 2 && stripped.endsWith(":")) {
        currentFramework = stripped.slice(0, -1).trim();
        result.frameworks[currentFramework] = {};
      } else if (indent >= 4 && currentFramework) {
        const colonIdx = stripped.indexOf(":");
        if (colonIdx !== -1) {
          const key = stripped.slice(0, colonIdx).trim();
          const val = stripQuotes(stripped.slice(colonIdx + 1));
          const fw = result.frameworks[currentFramework];
          if (key === "version" || key === "directory" || key === "engine" || key === "sdk") {
            fw[key] = val;
          }
        }
      }
    }
  }

  return result;
}

const IGNORED_STAGE_ENTRIES = new Set([
  "node_modules",
  "dist",
  "build",
  "out",
  ".astro",
  ".logs",
  ".DS_Store",
]);

function resolveTemplateDir(starterDir: string): string {
  const nested = join(starterDir, "template");
  if (existsSync(join(nested, "template.yaml"))) {
    return nested;
  }
  return starterDir;
}

function readDescriptionFallback(starterDir: string): string {
  const candidates = [
    join(resolveTemplateDir(starterDir), "template.manifest.json"),
    join(starterDir, "package.json"),
  ];
  for (const filePath of candidates) {
    if (!existsSync(filePath)) continue;
    try {
      const parsed = JSON.parse(readFileSync(filePath, "utf8")) as { description?: unknown };
      if (typeof parsed.description === "string" && parsed.description.trim()) {
        return parsed.description.trim();
      }
    } catch {
      // Ignore malformed JSON in fallback files
    }
  }
  return "";
}

function computeIntegrity(filePath: string): string {
  const data = readFileSync(filePath);
  return `sha256-${createHash("sha256").update(data).digest("base64")}`;
}

function packOne(rootDir: string, platform: Platform, starterId: string): void {
  const pkgDir = join(rootDir, platform, starterId);
  const pkgJsonPath = join(pkgDir, "package.json");
  if (!existsSync(pkgJsonPath)) {
    throw new Error(`starter package not found: ${pkgJsonPath}`);
  }

  const pkg = JSON.parse(readFileSync(pkgJsonPath, "utf8")) as {
    version?: string;
    files?: string[];
  };
  const version = pkg.version || "0.0.0";
  const outDir = join(rootDir, "artifacts", platform);
  mkdirSync(outDir, { recursive: true });

  const tmpDir = mkdtempSync(join(tmpdir(), "klozon-pack-"));
  try {
    console.log(`--- packing ${platform}/${starterId}@${version} ---`);
    let packSourceDir = pkgDir;
    const nestedTemplateDir = join(pkgDir, "template");
    if (existsSync(join(nestedTemplateDir, "template.yaml"))) {
      // Flatten template/ into package root inside a staging dir to preserve the
      // engine's package/template.yaml tarball contract.
      const stageDir = join(tmpDir, "stage");
      mkdirSync(stageDir, { recursive: true });
      const filter = (src: string) => !IGNORED_STAGE_ENTRIES.has(basename(src));

      const templateEntries = readdirSync(nestedTemplateDir);
      for (const entry of templateEntries) {
        if (IGNORED_STAGE_ENTRIES.has(entry)) continue;
        cpSync(join(nestedTemplateDir, entry), join(stageDir, entry), {
          recursive: true,
          filter,
        });
      }

      for (const rootEntry of ["README.md", "LICENSE", "docs"]) {
        const srcPath = join(pkgDir, rootEntry);
        if (existsSync(srcPath)) {
          cpSync(srcPath, join(stageDir, rootEntry), { recursive: true, filter });
        }
      }

      const stagedPkg = { ...pkg };
      if (Array.isArray(pkg.files)) {
        stagedPkg.files = pkg.files.flatMap((entry) =>
          entry === "template" ? templateEntries.filter((e) => !IGNORED_STAGE_ENTRIES.has(e)) : [entry],
        );
      }
      writeFileSync(join(stageDir, "package.json"), `${JSON.stringify(stagedPkg, null, 2)}\n`, "utf8");
      packSourceDir = stageDir;
    }

    execFileSync("pnpm", ["--dir", packSourceDir, "pack", "--pack-destination", tmpDir], {
      stdio: ["ignore", "ignore", "inherit"],
    });

    const tarballName = readdirSync(tmpDir).find((name) => name.endsWith(".tgz"));
    if (!tarballName) {
      throw new Error(`pnpm pack produced no .tgz for ${platform}/${starterId}`);
    }
    const tarballPath = join(tmpDir, tarballName);

    const entries = execFileSync("tar", ["-tzf", tarballPath], { encoding: "utf8" })
      .split(/\r?\n/)
      .filter(Boolean);

    if (entries.some((entry) => entry.startsWith("/") || entry.split("/").includes(".."))) {
      throw new Error(`unsafe path in tarball: ${tarballName}`);
    }
    if (!entries.includes("package/template.yaml")) {
      throw new Error(`template.yaml missing at package root: ${tarballName}`);
    }

    const target = join(outDir, `${starterId}-${version}.tgz`);
    renameSync(tarballPath, target);
    console.log(`artifact:  ${target}`);
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
}

function packTargets(rootDir: string, options: CliOptions): void {
  if (options.packAll) {
    for (const platform of PLATFORMS) {
      const platformDir = join(rootDir, platform);
      if (!existsSync(platformDir)) continue;
      const dirs = readdirSync(platformDir, { withFileTypes: true })
        .filter((d) => d.isDirectory() && existsSync(join(platformDir, d.name, "package.json")))
        .sort((a, b) => a.name.localeCompare(b.name));
      for (const dir of dirs) {
        packOne(rootDir, platform, dir.name);
      }
    }
    return;
  }
  packOne(rootDir, options.platform, options.starterId);
}

function scanPlatform(
  rootDir: string,
  platform: Platform,
  sourceBase: string,
  sourceOverrides: Map<string, string>,
): TemplateEntry[] {
  const platformDir = join(rootDir, platform);
  const templates: TemplateEntry[] = [];

  if (!existsSync(platformDir)) return templates;

  const entries = readdirSync(platformDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    const starterDir = join(platformDir, entry.name);
    const yamlPath = join(resolveTemplateDir(starterDir), "template.yaml");
    if (!existsSync(yamlPath)) continue;

    const meta = parseTemplateYaml(readFileSync(yamlPath, "utf8"));
    const name = meta.name || entry.name;
    const version = meta.version || "0.0.0";
    const tarballName = `${name}-${version}.tgz`;
    const artifactPath = join(rootDir, "artifacts", platform, tarballName);

    const item: TemplateEntry = {
      name,
      title: meta.title || name,
      description: meta.description || readDescriptionFallback(starterDir),
      version,
      industries: meta.industries,
      styles: meta.styles,
      capabilities: meta.capabilities,
      frameworks: meta.frameworks,
    };

    if (existsSync(artifactPath)) {
      item.source = sourceOverrides.get(name) ?? `${sourceBase}/${platform}/${tarballName}`;
      item.integrity = computeIntegrity(artifactPath);
    }

    templates.push(item);
  }

  return templates;
}

function loadExistingSourceOverrides(outPath: string, sourceBase: string): Map<string, string> {
  const overrides = new Map<string, string>();
  if (!existsSync(outPath)) return overrides;

  try {
    const existing = JSON.parse(readFileSync(outPath, "utf8")) as Partial<TemplatesManifest>;
    for (const platform of PLATFORMS) {
      const list = existing[platform];
      if (!Array.isArray(list)) continue;
      for (const item of list) {
        if (item?.name && item?.source && !item.source.startsWith(sourceBase)) {
          overrides.set(item.name, item.source);
        }
      }
    }
  } catch {
    // Ignore malformed existing manifest
  }
  return overrides;
}

function parseCliArgs(argv: string[], rootDir: string): CliOptions {
  const options: CliOptions = {
    starterId: "",
    platform: "web",
    packAll: false,
    manifestOnly: false,
    pretty: false,
    sourceOverride: "",
    sourceBase: DEFAULT_SOURCE_BASE,
    outPath: join(rootDir, "templates.json"),
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--all") {
      options.packAll = true;
    } else if (arg === "--manifest-only") {
      options.manifestOnly = true;
    } else if (arg === "--pretty") {
      options.pretty = true;
    } else if (arg === "--platform" && argv[i + 1]) {
      const val = argv[++i] as Platform;
      if (!PLATFORMS.includes(val)) {
        throw new Error(`unsupported platform: ${val}`);
      }
      options.platform = val;
    } else if (arg === "--source" && argv[i + 1]) {
      options.sourceOverride = argv[++i];
    } else if (arg === "--source-base" && argv[i + 1]) {
      options.sourceBase = argv[++i];
    } else if (arg === "--out" && argv[i + 1]) {
      options.outPath = resolve(rootDir, argv[++i]);
    } else if (arg === "-h" || arg === "--help") {
      console.log(
        [
          "Usage:",
          "  node scripts/pack.ts [starter-id] [--platform <web|app|miniprogram>] [--source <https-url>]",
          "  node scripts/pack.ts --all",
          "  node scripts/pack.ts --manifest-only [--pretty] [--out <path>]",
        ].join("\n"),
      );
      process.exit(0);
    } else if (arg.startsWith("--")) {
      throw new Error(`unknown argument: ${arg}`);
    } else {
      options.starterId = arg;
    }
  }

  // Default to packing all templates when no starter-id is specified.
  if (!options.starterId) {
    options.packAll = true;
  }

  if (options.packAll && options.sourceOverride) {
    throw new Error("--source cannot be used with --all or without a starter-id");
  }

  return options;
}

function main(): void {
  const scriptDir = dirname(fileURLToPath(import.meta.url));
  const rootDir = resolve(scriptDir, "..");
  const options = parseCliArgs(process.argv.slice(2), rootDir);

  if (!options.manifestOnly) {
    packTargets(rootDir, options);
  }

  const sourceOverrides = loadExistingSourceOverrides(options.outPath, options.sourceBase);
  if (options.sourceOverride) {
    sourceOverrides.set(options.starterId, options.sourceOverride);
  }

  const web = scanPlatform(rootDir, "web", options.sourceBase, sourceOverrides);
  const app = scanPlatform(rootDir, "app", options.sourceBase, sourceOverrides);
  const miniprogram = scanPlatform(rootDir, "miniprogram", options.sourceBase, sourceOverrides);
  const all = [...web, ...app, ...miniprogram];
  const defaultName =
    all.find((t) => t.name === "corporate-standard")?.name ?? all[0]?.name ?? "corporate-standard";

  const manifest: TemplatesManifest = {
    schemaVersion: 1,
    default: defaultName,
    web,
    app,
    miniprogram,
  };

  mkdirSync(dirname(options.outPath), { recursive: true });
  const json = options.pretty ? JSON.stringify(manifest, null, 2) : JSON.stringify(manifest);
  writeFileSync(options.outPath, `${json}\n`, "utf8");

  const counts = PLATFORMS.map((p) => `${p}=${manifest[p].length}`).join(", ");
  console.log(`Generated ${options.outPath} (${counts})`);
}

main();
