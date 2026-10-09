"""Manifesto de versões da Mojang e resolução dos JSONs (com herança)."""

import json
from typing import Optional

from . import net, paths

MANIFEST_URL = "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json"

_manifest_cache: Optional[dict] = None


def manifest(refresh: bool = False) -> dict:
    global _manifest_cache
    cache_file = paths.VERSIONS / "version_manifest_v2.json"
    if _manifest_cache is None or refresh:
        try:
            _manifest_cache = net.get_json(MANIFEST_URL)
            cache_file.parent.mkdir(parents=True, exist_ok=True)
            cache_file.write_text(json.dumps(_manifest_cache))
        except OSError:
            if not cache_file.exists():
                raise
            _manifest_cache = json.loads(cache_file.read_text())
    return _manifest_cache


def list_versions(include_snapshots: bool = False, include_old: bool = False) -> list:
    types = {"release"}
    if include_snapshots:
        types.add("snapshot")
    if include_old:
        types |= {"old_beta", "old_alpha"}
    return [v for v in manifest()["versions"] if v["type"] in types]


def latest_release() -> str:
    return manifest()["latest"]["release"]


def ensure_vanilla_json(version_id: str) -> dict:
    """Baixa (se preciso) e retorna o JSON de uma versão oficial."""
    path = paths.version_json(version_id)
    entry = next((v for v in manifest()["versions"] if v["id"] == version_id), None)
    if path.exists():
        data = json.loads(path.read_text())
        if entry is None or net.sha1_of(path) == entry.get("sha1"):
            return data
    if entry is None:
        raise ValueError(f"Versão desconhecida: {version_id}")
    net.fetch(net.Download(entry["url"], path, entry.get("sha1")))
    return json.loads(path.read_text())


def load_json(version_id: str) -> dict:
    path = paths.version_json(version_id)
    if path.exists():
        return json.loads(path.read_text())
    return ensure_vanilla_json(version_id)


def _merge(parent: dict, child: dict) -> dict:
    merged = dict(parent)
    for key, value in child.items():
        if key == "libraries":
            # Bibliotecas do filho (ex.: Fabric) têm prioridade
            merged["libraries"] = value + parent.get("libraries", [])
        elif key == "arguments":
            args = {k: list(v) for k, v in parent.get("arguments", {}).items()}
            for k, v in value.items():
                args[k] = args.get(k, []) + v
            merged["arguments"] = args
        elif key != "inheritsFrom":
            merged[key] = value
    return merged


def resolve(version_id: str) -> dict:
    """Retorna o JSON final, aplicando a cadeia de inheritsFrom."""
    data = load_json(version_id)
    parent_id = data.get("inheritsFrom")
    if parent_id:
        parent = resolve(parent_id)
        data = _merge(parent, data)
        data["_vanilla"] = parent.get("_vanilla", parent_id)
    else:
        data["_vanilla"] = version_id
    return data
