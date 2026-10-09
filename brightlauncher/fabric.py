"""Instalação do Fabric Loader via meta.fabricmc.net."""

import json
from typing import Optional

from . import net, paths

META = "https://meta.fabricmc.net/v2"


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
