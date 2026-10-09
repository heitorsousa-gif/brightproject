"""Instalação do Fabric Loader via meta.fabricmc.net."""

import json
from pathlib import Path
from typing import Optional
from urllib.parse import quote

from . import net, paths

META = "https://meta.fabricmc.net/v2"
MODRINTH = "https://api.modrinth.com/v2"


def loader_versions(game_version: str) -> list:
    return [e["loader"]["version"] for e in net.get_json(f"{META}/versions/loader/{game_version}")]


def latest_loader(game_version: str) -> str:
    versions = loader_versions(game_version)
    if not versions:
        raise ValueError(f"O Fabric ainda não suporta o Minecraft {game_version}")
    return versions[0]


def install(game_version: str, loader_version: Optional[str] = None) -> str:
    """Grava o perfil do Fabric em versions/ e retorna o id da versão criada."""
    loader_version = loader_version or latest_loader(game_version)
    profile = net.get_json(f"{META}/versions/loader/{game_version}/{loader_version}/profile/json")
    vid = profile["id"]
    path = paths.version_json(vid)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(profile, indent=2))
    return vid



def install_fabric_api(game_version: str, mods_dir) -> Optional[str]:
    """Baixa a versão mais recente do Fabric API compatível para a pasta de mods."""
    query = (f'game_versions={quote(json.dumps([game_version]))}'
             f'&loaders={quote(json.dumps(["fabric"]))}')
    found = net.get_json(f"{MODRINTH}/project/fabric-api/version?{query}")
    if not found:
        return None
    file = next((f for f in found[0]["files"] if f.get("primary")), found[0]["files"][0])
    mods_dir = Path(mods_dir)
    for old in mods_dir.glob("fabric-api-*.jar"):
        old.unlink()
    net.fetch(net.Download(file["url"], mods_dir / file["filename"], file["hashes"].get("sha1"), file.get("size")))
    return file["filename"]
