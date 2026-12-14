"""Fill in the Service Worker's cache versions from the files being served.

The sw.js kept in git holds placeholders instead of hashes. Every change to a
shipped file used to rewrite the same two generated lines, so any two branches
conflicted there. The real values are now computed whenever the game is served:
by serve_local.py on request, and by scripts/stage-pages.mjs when publishing.

    python3 scripts/precache.py --root DIR   # print DIR/sw.js with its values filled in
"""

import argparse
import base64
import hashlib
import json
from pathlib import Path
import sys


SHELL_TOKEN = "ro-shell-__SHELL__"
ASSETS_TOKEN = "ro-assets-__ASSETS__"
PRECACHE_TOKEN = "atob('__PRECACHE__')"
ASSET_HASHES_TOKEN = "atob('__ASSET_HASHES__')"
RELEASE_TOKEN = "'__RELEASE__'"
TOKENS = (SHELL_TOKEN, ASSETS_TOKEN, PRECACHE_TOKEN, RELEASE_TOKEN)

# Top-level files that are not part of the game page's offline shell.
NOT_SHELL = {"sw.js", "status.json"}


class TemplateError(ValueError):
    pass


def shell_paths(root):
    """The page, its build output, icons, vendored scripts and every top-level script, style and config."""
    root = Path(root)
    names = {"index.html"}
    names.update(path.name for path in root.iterdir()
                 if path.is_file() and path.suffix in {".js", ".css", ".json"} and path.name not in NOT_SHELL)
    for folder, suffixes in (("build", None), ("app-icons", None), ("vendor", {".js"})):
        directory = root / folder
        if directory.is_dir():
            names.update(path.relative_to(root).as_posix() for path in directory.rglob("*")
                         if path.is_file() and not path.name.startswith(".") and (suffixes is None or path.suffix in suffixes))
    return sorted(names)


def shell_manifest(root):
    """[path, byte size] for each shell file, and an identity that changes when any of their bytes change."""
    root = Path(root)
    entries, digest = [], hashlib.sha256()
    for name in shell_paths(root):
        body = (root / name).read_bytes()
        entries.append([name, len(body)])
        digest.update(name.encode())
        digest.update(b"\0")
        digest.update(body)
    return entries, digest.hexdigest()[:12]


def startup_paths(root):
    """Resources loaded by the game startup manifest, before entering a map."""
    root = Path(root)
    assets = root / "assets"
    manifest_path = assets / "manifest.json"
    if not manifest_path.is_file():
        return []
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    names = {"assets/manifest.json"}
    if not isinstance(manifest, dict):
        return sorted(names)
    def add(name, parent=assets):
        path = parent / name
        if Path(name).is_absolute() or ".." in Path(name).parts or not path.is_file():
            raise TemplateError(f"Missing or invalid startup asset: {name}")
        names.add(path.relative_to(root).as_posix())
        return path
    for key in ("icons", "str", "fxTextures"):
        for name in manifest.get(key, {}).values():
            add(name)
    for item in manifest.get("items", {}).values():
        add(item["icon"])
    parade = {"poring", "goblin", "goblin_2", "goblin_3", "goblin_4", "goblin_5",
              "goblin_archer", "steam_goblin", "kobold", "kobold_2", "kobold_3",
              "kobold_archer", "petite", "petite_sky", "argos", "argiope",
              "goblin_king", "goblin_leader", "kobold_leader"}
    for ident, name in manifest.get("sprites", {}).items():
        path = add(name)
        if ident.startswith(("ui_", "npc_", "chest_")) or ident in parade:
            add(json.loads(path.read_text(encoding="utf-8"))["image"], path.parent)
    return sorted(names)

def asset_metadata(folder):
    """Global identity plus individual hashes for safe reuse across releases."""
    digest, hashes = hashlib.sha256(), {}
    folder = Path(folder)
    for path in sorted(path for path in folder.rglob("*") if path.is_file() and not path.name.startswith(".")):
        name = path.relative_to(folder).as_posix()
        digest.update(name.encode())
        digest.update(b"\0")
        individual = hashlib.sha256()
        with path.open("rb") as handle:
            for chunk in iter(lambda: handle.read(1024 * 1024), b""):
                digest.update(chunk)
                individual.update(chunk)
        hashes["assets/" + name] = individual.hexdigest()
    return digest.hexdigest()[:12], hashes


def asset_identity(folder):
    """Version cache-first resources by their bytes, even with unchanged URLs."""
    return asset_metadata(folder)[0]


def release_version(root):
    """The release.json version. Players in game are told about an update only when it changes."""
    path = Path(root) / "release.json"
    if not path.is_file():
        return ""
    try:
        version = json.loads(path.read_text(encoding="utf-8")).get("version")
    except (ValueError, AttributeError) as error:
        raise TemplateError(f"release.json is not a valid release: {error}") from error
    return version.strip() if isinstance(version, str) else ""


def check_template(source):
    tokens = TOKENS + (ASSET_HASHES_TOKEN,) if "const ASSET_HASHES =" in source else TOKENS
    for token in tokens:
        if source.count(token) != 1:
            raise TemplateError(
                f"sw.js must contain {token} exactly once. Its cache versions are filled in when the game is "
                "served or published; restore the placeholders instead of committing generated values.")


def render(root):
    """Return root/sw.js with its shell manifest, shell identity, asset revision and release version filled in."""
    root = Path(root)
    source = (root / "sw.js").read_text(encoding="utf-8")
    check_template(source)
    entries, shell = shell_manifest(root)
    entries.extend([name, (root / name).stat().st_size] for name in startup_paths(root))
    payload = base64.b64encode(json.dumps(entries, separators=(",", ":")).encode()).decode()
    assets, hashes = asset_metadata(root / "assets")
    asset_payload = base64.b64encode(json.dumps(hashes, separators=(",", ":")).encode()).decode()
    return (source
            .replace(SHELL_TOKEN, "ro-shell-" + shell)
            .replace(ASSETS_TOKEN, "ro-assets-" + assets)
            .replace(PRECACHE_TOKEN, "atob('" + payload + "')")
            .replace(ASSET_HASHES_TOKEN, "atob('" + asset_payload + "')")
            .replace(RELEASE_TOKEN, json.dumps(release_version(root))))


def inputs_signature(root):
    """Sizes and modification times of every file render() reads, to know when a cached result is stale."""
    root = Path(root)
    files = [root / "sw.js", *(root / name for name in shell_paths(root))]
    assets = root / "assets"
    if assets.is_dir():
        files += sorted(path for path in assets.rglob("*") if path.is_file() and not path.name.startswith("."))
    signature = []
    for path in files:
        stat = path.stat()
        signature.append((path.relative_to(root).as_posix(), stat.st_size, stat.st_mtime_ns))
    return tuple(signature)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--root", type=Path, required=True, help="game folder that holds sw.js")
    args = parser.parse_args()
    try:
        sys.stdout.buffer.write(render(args.root).encode("utf-8"))
    except (TemplateError, OSError) as error:
        print(f"Cannot generate sw.js: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
