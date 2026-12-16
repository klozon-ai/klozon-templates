import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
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
  industries: string[];
  styles: string[];
  capabilities: Record<string, boolean>;
  frameworks: Record<string, FrameworkMeta>;
}

interface TemplatesManifest {
  schemaVersion: number;
  web: TemplateEntry[];
  app: TemplateEntry[];
  miniprogram: TemplateEntry[];
}

const PLATFORMS: Platform[] = ["web", "app", "miniprogram"];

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

function readDescriptionFallback(templateDir: string): string {
  for (const file of ["template.manifest.json", "package.json"]) {
    const filePath = join(templateDir, file);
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

function scanPlatform(rootDir: string, platform: Platform): TemplateEntry[] {
  const platformDir = join(rootDir, platform);
  const templates: TemplateEntry[] = [];

  if (!existsSync(platformDir)) return templates;

  const entries = readdirSync(platformDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    const templateDir = join(platformDir, entry.name);
    const yamlPath = join(templateDir, "template.yaml");
    if (!existsSync(yamlPath)) continue;

    const meta = parseTemplateYaml(readFileSync(yamlPath, "utf8"));
    const name = meta.name || entry.name;

    templates.push({
      name,
      title: meta.title || name,
      description: meta.description || readDescriptionFallback(templateDir),
      version: meta.version || "0.0.0",
      industries: meta.industries,
      styles: meta.styles,
      capabilities: meta.capabilities,
      frameworks: meta.frameworks,
    });
  }

  return templates;
}

function resolveOutPath(argv: string[], rootDir: string): string {
  const outIdx = argv.indexOf("--out");
  if (outIdx !== -1 && argv[outIdx + 1]) {
    return resolve(rootDir, argv[outIdx + 1]);
  }
  return join(rootDir, "dist", "templates.json");
}

function main(): void {
  const argv = process.argv.slice(2);
  const scriptDir = dirname(fileURLToPath(import.meta.url));
  const rootDir = resolve(scriptDir, "..");
  const outPath = resolveOutPath(argv, rootDir);
  const pretty = argv.includes("--pretty");

  const manifest: TemplatesManifest = {
    schemaVersion: 1,
    web: scanPlatform(rootDir, PLATFORMS[0]),
    app: scanPlatform(rootDir, PLATFORMS[1]),
    miniprogram: scanPlatform(rootDir, PLATFORMS[2]),
  };

  mkdirSync(dirname(outPath), { recursive: true });
  const json = pretty ? JSON.stringify(manifest, null, 2) : JSON.stringify(manifest);
  writeFileSync(outPath, `${json}\n`, "utf8");

  const counts = PLATFORMS.map((p) => `${p}=${manifest[p].length}`).join(", ");

  console.log(`Generated ${outPath} (${counts})`);
}

main();
