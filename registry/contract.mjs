import { createHash } from "node:crypto";

export const REGISTRY_SCHEMA_VERSION = 1;
export const REGISTRY_MAX_BYTES = 64 * 1024;
export const REGISTRY_MAX_STARTERS = 32;

// Mirrors the engine's `internal/naming.ValidIdentifier`. Capability and
// framework names are data, not a whitelist, so this must stay behaviourally
// identical to Go and to `@klozon-ai/create-site`'s `validIdentifier`: an entry
// this module accepts must not be rejected later by `klz init` or `npm create`.
const IDENTIFIER = /^[A-Za-z][A-Za-z0-9]*(?:[-_][A-Za-z0-9]+)*$/;

/** Reports whether value is a safe, portable declarative name. */
export function validIdentifier(value) {
  return typeof value === "string" && value.length > 0 && value.length <= 64 && IDENTIFIER.test(value);
}

export class RegistryContractError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "RegistryContractError";
    this.code = code;
  }
}

export function parseStarterRegistry(input, { maxBytes = REGISTRY_MAX_BYTES } = {}) {
  const data = Buffer.isBuffer(input) ? input : Buffer.from(String(input), "utf8");
  if (data.byteLength > maxBytes) {
    throw new RegistryContractError("REGISTRY_TOO_LARGE", `registry exceeds ${maxBytes} bytes`);
  }

  let registry;
  try {
    registry = JSON.parse(data.toString("utf8"));
  } catch {
    throw new RegistryContractError("INVALID_REGISTRY_JSON", "registry is not valid JSON");
  }
  if (!registry || Array.isArray(registry) || typeof registry !== "object") {
    throw new RegistryContractError("INVALID_REGISTRY", "registry must be a JSON object");
  }
  if (registry.schemaVersion !== REGISTRY_SCHEMA_VERSION) {
    throw new RegistryContractError(
      "UNSUPPORTED_SCHEMA_VERSION",
      `unsupported registry schemaVersion: ${String(registry.schemaVersion)}`,
    );
  }
  if (typeof registry.default !== "string" || registry.default.length === 0) {
    throw new RegistryContractError("INVALID_DEFAULT_STARTER", "registry default must be a starter ID");
  }
  if (!Array.isArray(registry.starters) || registry.starters.length === 0) {
    throw new RegistryContractError("INVALID_STARTERS", "registry starters must be a non-empty array");
  }
  if (registry.starters.length > REGISTRY_MAX_STARTERS) {
    throw new RegistryContractError("TOO_MANY_STARTERS", "registry contains too many curated starters");
  }

  const ids = new Set();
  for (const starter of registry.starters) {
    validateStarter(starter);
    if (ids.has(starter.id)) {
      throw new RegistryContractError("DUPLICATE_STARTER_ID", `duplicate starter ID: ${starter.id}`);
    }
    ids.add(starter.id);
  }
  if (!ids.has(registry.default)) {
    throw new RegistryContractError("UNKNOWN_DEFAULT_STARTER", "registry default does not name a curated starter");
  }
  return registry;
}

export function starterChoices(registry) {
  return [
    ...registry.starters.map((starter) => ({
      id: starter.id,
      version: starter.version,
      default: starter.id === registry.default,
    })),
    { id: "Other", default: false },
  ];
}

export function integrityFor(data) {
  return `sha256-${createHash("sha256").update(data).digest("base64")}`;
}

function validateStarter(starter) {
  if (!starter || Array.isArray(starter) || typeof starter !== "object") {
    throw new RegistryContractError("INVALID_STARTER", "each curated starter must be an object");
  }
  for (const field of ["id", "version", "source", "engine", "sdk"]) {
    if (typeof starter[field] !== "string" || starter[field].length === 0) {
      throw new RegistryContractError("INVALID_STARTER_FIELD", `starter ${field} must be a non-empty string`);
    }
  }
  if (starter.integrity === undefined || starter.integrity === null || starter.integrity === "") {
    throw new RegistryContractError("MISSING_INTEGRITY", `missing sha256 integrity for ${starter.id}`);
  }
  if (typeof starter.integrity !== "string") {
    throw new RegistryContractError("INVALID_INTEGRITY", `invalid sha256 integrity for ${starter.id}`);
  }
  if (!/^sha256-[A-Za-z0-9+/]{43}=$/.test(starter.integrity)) {
    throw new RegistryContractError("INVALID_INTEGRITY", `invalid sha256 integrity for ${starter.id}`);
  }
  for (const field of ["frameworks", "styles"]) {
    if (!Array.isArray(starter[field]) || starter[field].length === 0 || starter[field].some((value) => typeof value !== "string")) {
      throw new RegistryContractError("INVALID_STARTER_FIELD", `starter ${field} must be a non-empty string array`);
    }
  }
  // Framework names are declarative identifiers, not an engine whitelist.
  for (const framework of starter.frameworks) {
    if (!validIdentifier(framework)) {
      throw new RegistryContractError("INVALID_FRAMEWORK", `starter ${starter.id} declares invalid framework ${JSON.stringify(framework)}`);
    }
  }
  if (!starter.capabilities || Array.isArray(starter.capabilities) || typeof starter.capabilities !== "object") {
    throw new RegistryContractError("INVALID_CAPABILITIES", `invalid capabilities for ${starter.id}`);
  }
  if (Object.values(starter.capabilities).some((value) => typeof value !== "boolean")) {
    throw new RegistryContractError("INVALID_CAPABILITIES", `capabilities for ${starter.id} must be boolean`);
  }
  for (const capability of Object.keys(starter.capabilities)) {
    if (!validIdentifier(capability)) {
      throw new RegistryContractError("INVALID_CAPABILITY", `starter ${starter.id} declares invalid capability ${JSON.stringify(capability)}`);
    }
  }
}
