#!/usr/bin/env bash
# Pack starter package(s) under packages/<starter-id> into dist/artifacts/ and refresh dist/starters.json.
#
# Starters are distributed as versioned HTTPS .tgz tarballs pinned by sha256
# integrity (no npm publish required). Only @klozon-ai/* SDK packages are published
# to npm.
#
# Usage:
#   ./scripts/pack.sh [starter-id] [--source <https-url>] [--releases-dir <path>] [--no-copy]
#   ./scripts/pack.sh --all [--releases-dir <path>] [--no-copy]
#   ./scripts/pack.sh corporate-standard --source https://cdn.example.com/corporate-standard-1.1.0.tgz
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST_DIR="$ROOT/dist"
ARTIFACTS_DIR="$DIST_DIR/artifacts"
REGISTRY_FILE="$DIST_DIR/starters.json"
DEFAULT_SOURCE_BASE="https://raw.githubusercontent.com/klozon-ai/klozon-releases/main/artifacts"
DEFAULT_RELEASES_DIR="$ROOT/../klozon-releases"

STARTER_ID="corporate-standard"
SOURCE_OVERRIDE=""
PACK_ALL=false
RELEASES_DIR="${KLZ_RELEASES_REPO:-}"
RELEASES_EXPLICIT=false
NO_COPY=false
PACKED_TARBALLS=()

if [[ -n "$RELEASES_DIR" ]]; then
  RELEASES_EXPLICIT=true
else
  RELEASES_DIR="$DEFAULT_RELEASES_DIR"
fi

while [[ $# -gt 0 ]]; do
  case "$1" in
    --all)
      PACK_ALL=true
      shift
      ;;
    --source)
      SOURCE_OVERRIDE="${2:-}"
      shift 2
      ;;
    --releases-dir)
      RELEASES_DIR="${2:-}"
      RELEASES_EXPLICIT=true
      shift 2
      ;;
    --no-copy)
      NO_COPY=true
      shift
      ;;
    -h|--help)
      echo "Usage: ./scripts/pack.sh [starter-id] [--source <https-url>] [--releases-dir <path>] [--no-copy]"
      echo "       ./scripts/pack.sh --all [--releases-dir <path>] [--no-copy]"
      echo "Env:   KLZ_RELEASES_REPO=<path> (default: ../klozon-releases)"
      exit 0
      ;;
    --*)
      echo "ERROR: unknown argument: $1" >&2
      exit 1
      ;;
    *)
      STARTER_ID="$1"
      shift
      ;;
  esac
done

if [[ "$PACK_ALL" == true && -n "$SOURCE_OVERRIDE" ]]; then
  echo "ERROR: --source cannot be used with --all" >&2
  exit 1
fi

pack_one() {
  local starter_id="$1"
  local source_override="${2:-}"
  local pkg_dir="$ROOT/web/$starter_id"

  if [[ ! -f "$pkg_dir/package.json" ]]; then
    echo "ERROR: starter package not found: $pkg_dir/package.json" >&2
    exit 1
  fi

  local version
  version="$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['version'])" "$pkg_dir/package.json")"
  mkdir -p "$ARTIFACTS_DIR"
  local tmpdir
  tmpdir="$(mktemp -d)"

  echo "--- packing $starter_id@$version ---"
  pnpm --dir "$pkg_dir" pack --pack-destination "$tmpdir" >/dev/null
  local tarball
  tarball="$(find "$tmpdir" -name '*.tgz' -print -quit)"

  echo "--- tarball safety check ---"
  if tar tzf "$tarball" | grep -E '(^/|\.\./)'; then
    rm -rf "$tmpdir"
    echo "ERROR: unsafe path in tarball" >&2
    exit 1
  fi
  if ! tar tzf "$tarball" | grep -q '^package/template.yaml$'; then
    rm -rf "$tmpdir"
    echo "ERROR: template.yaml missing at package root" >&2
    exit 1
  fi

  local target="$ARTIFACTS_DIR/$starter_id-$version.tgz"
  mv -f "$tarball" "$target"
  rm -rf "$tmpdir"
  PACKED_TARBALLS+=("$target")

  local integrity
  integrity="$(python3 - "$target" <<'PY'
import sys, hashlib, base64
data = open(sys.argv[1], "rb").read()
print("sha256-" + base64.b64encode(hashlib.sha256(data).digest()).decode())
PY
)"

  python3 - "$REGISTRY_FILE" "$pkg_dir/template.yaml" "$starter_id" "$version" "$integrity" "$source_override" "$DEFAULT_SOURCE_BASE" <<'PY'
import json, os, sys

def strip_quotes(value):
    value = value.strip()
    if len(value) >= 2 and value[0] == value[-1] and value[0] in ('"', "'"):
        return value[1:-1]
    return value

def parse_template_yaml(path):
    """Minimal parser for template.yaml fields needed by starters.json."""
    section = None
    frameworks = []
    styles = []
    capabilities = {}
    engine = ""
    sdk = ""

    with open(path, "r", encoding="utf-8") as f:
        for raw_line in f:
            line = raw_line.rstrip("\n")
            stripped = line.strip()
            if not stripped or stripped.startswith("#"):
                continue
            indent = len(line) - len(line.lstrip(" "))
            if indent == 0:
                if stripped.startswith(("frameworks:", "styles:", "capabilities:")):
                    section = stripped.split(":", 1)[0]
                else:
                    section = None
                continue
            if section == "frameworks":
                if indent == 2 and stripped.endswith(":"):
                    frameworks.append(stripped[:-1].strip())
                elif indent >= 4 and ":" in stripped:
                    key, val = stripped.split(":", 1)
                    key = key.strip()
                    if key == "engine" and not engine:
                        engine = strip_quotes(val)
                    elif key == "sdk" and not sdk:
                        sdk = strip_quotes(val)
            elif section == "styles" and stripped.startswith("- "):
                styles.append(strip_quotes(stripped[2:]))
            elif section == "capabilities" and ":" in stripped:
                key, val = stripped.split(":", 1)
                capabilities[key.strip()] = val.strip().lower() == "true"

    return {
        "frameworks": frameworks,
        "styles": styles,
        "engine": engine,
        "sdk": sdk,
        "capabilities": capabilities,
    }

path, template_path, starter_id, version, integrity, source_override, source_base = sys.argv[1:]
if os.path.exists(path):
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)
else:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = {"schemaVersion": 1, "default": starter_id, "starters": []}

matches = [item for item in data["starters"] if item.get("id") == starter_id]
if matches:
    entry = matches[0]
    entry["version"] = version
    entry["integrity"] = integrity
    if source_override:
        entry["source"] = source_override
else:
    meta = parse_template_yaml(template_path)
    default_source = f"{source_base}/{starter_id}-{version}.tgz"
    entry = {
        "id": starter_id,
        "version": version,
        "source": source_override or default_source,
        "integrity": integrity,
        **meta,
    }
    data["starters"].append(entry)
    if not data.get("default"):
        data["default"] = starter_id

with open(path, "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    f.write("\n")
PY

  echo "artifact:  $target"
  echo "starter:   $starter_id"
  echo "version:   $version"
  echo "integrity: $integrity"
}

if [[ "$PACK_ALL" == true ]]; then
  for pkg_json in "$ROOT"/web/*/package.json; do
    [[ -f "$pkg_json" ]] || continue
    id="$(basename "$(dirname "$pkg_json")")"
    pack_one "$id" ""
  done
else
  pack_one "$STARTER_ID" "$SOURCE_OVERRIDE"
fi

echo "OK: updated dist/starters.json"

COPIED_TO_RELEASES=false
if [[ "$NO_COPY" == false ]]; then
  if [[ -d "$RELEASES_DIR" ]]; then
    mkdir -p "$RELEASES_DIR/artifacts"
    for tgz in "${PACKED_TARBALLS[@]}"; do
      cp -f "$tgz" "$RELEASES_DIR/artifacts/"
      echo "copied:    $RELEASES_DIR/artifacts/$(basename "$tgz")"
    done
    cp -f "$REGISTRY_FILE" "$RELEASES_DIR/starters.json"
    echo "copied:    $RELEASES_DIR/starters.json"
    COPIED_TO_RELEASES=true
  elif [[ "$RELEASES_EXPLICIT" == true ]]; then
    echo "ERROR: releases repo not found: $RELEASES_DIR" >&2
    exit 1
  else
    echo "SKIP: releases repo not found at $RELEASES_DIR (set KLZ_RELEASES_REPO or --releases-dir to auto-copy)"
  fi
fi

echo "Next:"
echo "  1. pnpm --dir registry test"
if [[ "$COPIED_TO_RELEASES" == true ]]; then
  echo "  2. Review and push changes in $RELEASES_DIR"
else
  echo "  2. Copy updated dist/artifacts/*.tgz to klozon-releases/artifacts/ (or upload to the URL declared in dist/starters.json)"
  echo "  3. Copy dist/starters.json to klozon-releases/starters.json and push"
fi
