import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  lstatSync,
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
type VersionBump = "patch" | "minor" | "major";

interface FrameworkMeta {
  version?: string;
  directory?: string;
  engine?: string;
  sdk?: string;
  singleLocales?: string[];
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
  bump: VersionBump | null;
  pretty: boolean;
  sourceOverride: string;
  sourceBase: string;
  outPath: string;
}

const PLATFORMS: Platform[] = ["web", "app", "miniprogram"];
const release = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
const DEFAULT_SOURCE_BASE =
  `https://raw.githubusercontent.com/klozon-ai/klozon-templates/v${release}/artifacts`;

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
          } else if (key === "singleLocales") {
            if (!val.startsWith("[") || !val.endsWith("]")) throw new Error("Expected inline singleLocales list");
            fw.singleLocales = val.slice(1, -1).split(",").map((s) => stripQuotes(s.trim()));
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
  ".git",
  ".history",
  ".wrangler",
  ".playwright-cli",
  ".npmrc",
  ".gitkeep",
  ".idea",
  ".vscode",
  ".logs",
  ".DS_Store",
]);

export function includeStageEntry(src: string): boolean {
  const name = basename(src);
  return !IGNORED_STAGE_ENTRIES.has(name) && !name.startsWith(".env") && !lstatSync(src).isSymbolicLink();
}

function resolveTemplateDir(starterDir: string): string {
  const nested = join(starterDir, "template");
  if (existsSync(join(nested, "template.yaml"))) {
    return nested;
  }
  return starterDir;
}

export function nextSemver(version: string, bump: VersionBump): string {
  const match = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.exec(version);
  if (!match) {
    throw new Error(`cannot bump invalid semantic version: ${version}`);
  }

  let [major, minor, patch] = match.slice(1).map(Number);
  if (bump === "major") {
    major += 1;
    minor = 0;
    patch = 0;
  } else if (bump === "minor") {
    minor += 1;
    patch = 0;
  } else {
    patch += 1;
  }
  return `${major}.${minor}.${patch}`;
}

function updateTemplateYamlVersion(content: string, version: string): string {
  let inFrameworks = false;
  let templateVersions = 0;
  let frameworkVersions = 0;
  const lines = content.split(/\r?\n/).map((line) => {
    const trimmed = line.trim();
    const indent = line.length - line.trimStart().length;

    if (indent === 0) {
      inFrameworks = /^frameworks:\s*$/.test(trimmed);
      if (/^version\s*:/.test(trimmed)) {
        templateVersions += 1;
        return `version: ${version}`;
      }
      return line;
    }

    if (inFrameworks && indent >= 4 && /^engine\s*:/.test(trimmed)) {
      return line.slice(0, indent) + 'engine: "=' + version + '"';
    }
    if (inFrameworks && indent >= 4 && /^version\s*:/.test(trimmed)) {
      frameworkVersions += 1;
      return `${line.slice(0, indent)}version: ${version}`;
    }
    return line;
  });

  if (templateVersions !== 1 || frameworkVersions === 0) {
    throw new Error("template.yaml must declare one template version and framework versions");
  }
  return lines.join("\n");
}

function updateJsonVersion(path: string, version: string): string {
  const parsed = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
  parsed.version = version;
  return `${JSON.stringify(parsed, null, 2)}\n`;
}

export function syncTemplateVersions(pkgDir: string, bump: VersionBump | null = null): string {
  const pkgJsonPath = join(pkgDir, "package.json");
  const pkg = JSON.parse(readFileSync(pkgJsonPath, "utf8")) as Record<string, unknown>;
  if (typeof pkg.version !== "string") {
    throw new Error(`package.json must declare a version: ${pkgJsonPath}`);
  }

  const version = bump ? nextSemver(pkg.version, bump) : pkg.version;
  const templateDir = resolveTemplateDir(pkgDir);
  const yamlPath = join(templateDir, "template.yaml");
  const yamlContent = readFileSync(yamlPath, "utf8");
  const metadata = parseTemplateYaml(yamlContent);
  const updates = new Map<string, string>([
    [yamlPath, updateTemplateYamlVersion(yamlContent, version)],
    [pkgJsonPath, updateJsonVersion(pkgJsonPath, version)],
  ]);

  if (metadata.manifest) {
    const manifestPath = join(templateDir, metadata.manifest);
    if (!existsSync(manifestPath)) {
      throw new Error(`template manifest not found: ${manifestPath}`);
    }
    updates.set(manifestPath, updateJsonVersion(manifestPath, version));
  }

  for (const framework of Object.values(metadata.frameworks)) {
    if (!framework.directory) continue;
    const frameworkPackagePath = join(templateDir, framework.directory, "package.json");
    if (existsSync(frameworkPackagePath)) {
      updates.set(frameworkPackagePath, updateJsonVersion(frameworkPackagePath, version));
    }
  }

  for (const [path, content] of updates) {
    writeFileSync(path, content, "utf8");
  }
  return version;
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

// Pin the SDK build in the release bundle until its registry release is available.
export function stageChatSDK(stage: string): void {
  const manifest = join(stage, "astro/package.json");
  if (!existsSync(manifest)) return;
  const pkg = JSON.parse(readFileSync(manifest, "utf8"));
  const version = pkg.dependencies?.["@klozon-ai/ai-chat"];
  if (version !== "1.0.0") return;
  const name = "klozon-ai-ai-chat-1.0.0.tgz";
  const asset = fileURLToPath(new URL("../artifacts/sdk/" + name, import.meta.url));
  const bytes = readFileSync(asset);
  if (createHash("sha256").update(bytes).digest("hex") !== "5f9304b6f0ac7eddae9ed3cd662b8896a22de1276bb7d7beea1b0dea617fdf66") {
    throw new Error("Unexpected ai-chat SDK artifact digest");
  }
  mkdirSync(join(stage, "astro/vendor"), { recursive: true });
  writeFileSync(join(stage, "astro/vendor", name), bytes);
  pkg.dependencies["@klozon-ai/ai-chat"] = "file:./vendor/" + name;
  writeFileSync(manifest, JSON.stringify(pkg, null, 2) + "\n");
}

// Build the opt-in industry from the same reviewed assets as the default.
// No extra copies in source control or changes to site permissions.
export function stageTeamIndustry(stage: string): void {
  const file = join(stage, "template.yaml");
  const yaml = readFileSync(file, "utf8");
  const { industries } = parseTemplateYaml(yaml);
  for (const name of industries) {
    if (!/^[a-zA-Z][a-zA-Z0-9_-]+-team$/.test(name)) continue;
    const base = name.slice(0, -5);
    if (!industries.includes(base)) throw new Error("Missing base industry for " + name);
    const source = join(stage, "industries", base);
    const target = join(stage, "industries", name);
    if (existsSync(target)) throw new Error("Duplicate industry " + name);
    const schemas = ["task", "feedback", "goal"].map(type => "schemas/" + type + ".yaml");
    const views = ["task_board", "audit_trail"].flatMap(view =>
      ["sqlite", "postgres", "mysql"].map(db => "views/" + view + "." + db + ".sql"));
    for (const path of [...schemas, ...views]) {
      if (!lstatSync(join(source, path)).isFile()) throw new Error("Invalid contract " + path);
    }
    cpSync(source, target, { recursive: true });
    const manifest = join(target, "industry.yaml");
    const original = readFileSync(manifest, "utf8");
    const append = (files: string[]) => files.map(path => "  - " + path).join("\n");
    const updated = original.replace(/^name: .+$/m, "name: " + name)
      .replace(/^schemas:$/m, "schemas:\n" + append(schemas))
      .replace(/^views:$/m, "views:\n" + append(views));
    if (!updated.includes(append(schemas)) || !updated.includes(append(views)) || !updated.includes("name: " + name)) {
      throw new Error("Incomplete industry " + name);
    }
    writeFileSync(manifest, updated);
  }
}

function packOne(rootDir: string, platform: Platform, starterId: string, bump: VersionBump | null): void {
  const pkgDir = join(rootDir, platform, starterId);
  const pkgJsonPath = join(pkgDir, "package.json");
  if (!existsSync(pkgJsonPath)) {
    throw new Error(`starter package not found: ${pkgJsonPath}`);
  }

  if (platform === "web") {
    const declared = JSON.parse(readFileSync(pkgJsonPath, "utf8")).version;
    if (bump || declared !== release) throw new Error("Official web packages require the coordinated klz version " + release);
    const web = join(resolveTemplateDir(pkgDir), "astro");
    const app = JSON.parse(readFileSync(join(web, "package.json"), "utf8"));
    if (app.packageManager !== "pnpm@10.28.2" || !existsSync(join(web, "pnpm-lock.yaml")))
      throw new Error("Missing pinned pnpm or lockfile for " + starterId);
  }
  const version = syncTemplateVersions(pkgDir, bump);
  const pkg = JSON.parse(readFileSync(pkgJsonPath, "utf8")) as {
    version: string;
    files?: string[];
  };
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
      const filter = includeStageEntry;
      const templateEntries = readdirSync(nestedTemplateDir).filter((entry) => filter(join(nestedTemplateDir, entry)));
      for (const entry of templateEntries) {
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

      stageTeamIndustry(stageDir);
      stageChatSDK(stageDir);
      const stagedPkg = { ...pkg };
      if (Array.isArray(pkg.files)) {
        stagedPkg.files = pkg.files.flatMap((entry) =>
          entry === "template" ? templateEntries : [entry],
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

    if (platform === "web" && !entries.includes("package/astro/pnpm-lock.yaml")) {
      throw new Error("Packaged web template is missing its lockfile: " + starterId);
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
        packOne(rootDir, platform, dir.name, options.bump);
      }
    }
    return;
  }
  packOne(rootDir, options.platform, options.starterId, options.bump);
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
        if (item?.name && item?.source && !item.source.startsWith("https://raw.githubusercontent.com/klozon-ai/klozon-templates/") && !item.source.startsWith(sourceBase)) {
          overrides.set(item.name, item.source);
        }
      }
    }
  } catch {
    // Ignore malformed existing manifest
  }
  return overrides;
}

export function parseCliArgs(argv: string[], rootDir: string): CliOptions {
  const options: CliOptions = {
    starterId: "",
    platform: "web",
    packAll: false,
    manifestOnly: false,
    bump: null,
    pretty: false,
    sourceOverride: "",
    sourceBase: DEFAULT_SOURCE_BASE,
    outPath: join(rootDir, "templates.json"),
  };
  const explicitAll = argv.includes("--all");

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--") {
      continue;
    } else if (arg === "--all") {
      options.packAll = true;
    } else if (arg === "--manifest-only") {
      options.manifestOnly = true;
    } else if (arg === "--bump") {
      const value = argv[++i];
      if (value !== "patch" && value !== "minor" && value !== "major") {
        throw new Error("--bump must be patch, minor, or major");
      }
      options.bump = value;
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
          "  node scripts/pack.ts [starter-id] [--platform <web|app|miniprogram>] [--source <https-url>] [--bump <patch|minor|major>]",
          "  node scripts/pack.ts --all [--bump <patch|minor|major>]",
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

  if (options.bump && !options.starterId && !explicitAll) {
    throw new Error("--bump requires a starter-id or explicit --all");
  }
  if (options.bump && options.manifestOnly) {
    throw new Error("--bump cannot be used with --manifest-only");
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

  if (options.bump && options.platform === "web") throw new Error("Version official templates together via the klz release plan");
  if (!options.manifestOnly) {
    packTargets(rootDir, options);
  }

  const sourceOverrides = loadExistingSourceOverrides(options.outPath, options.sourceBase);
  if (options.sourceOverride) {
    sourceOverrides.set(options.starterId, options.sourceOverride);
  }

  const web = scanPlatform(rootDir, "web", options.sourceBase, sourceOverrides);
  if (web.length !== 8 || web.some(entry => !entry.integrity || entry.version !== release ||
      Object.values(entry.frameworks).some(f => f.version !== entry.version || f.engine !== "="+entry.version))) {
    throw new Error("All official web templates must target one exact klz version. Pack them together.");
  }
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

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
