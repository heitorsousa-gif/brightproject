"""Instâncias: cada uma tem sua própria pasta de jogo (mods, saves, configs)."""

import json
import re
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import List, Optional

from . import paths


@dataclass
class Instance:
    name: str
    game_version: str
    loader: str = "fabric"            # "fabric" ou "vanilla"
    loader_version: Optional[str] = None
    memory_mb: Optional[int] = None
    java_path: Optional[str] = None
    jvm_args: List[str] = field(default_factory=list)
    width: Optional[int] = None
    height: Optional[int] = None

    @property
    def dir(self) -> Path:
        return paths.INSTANCES / self.name

    @property
    def game_dir(self) -> Path:
        return self.dir / "minecraft"

    @property
    def mods_dir(self) -> Path:
        return self.game_dir / "mods"

    def save(self) -> None:
        self.dir.mkdir(parents=True, exist_ok=True)
        self.mods_dir.mkdir(parents=True, exist_ok=True)
        (self.dir / "instance.json").write_text(json.dumps(asdict(self), indent=2))


def _valid_name(name: str) -> str:
    if not re.fullmatch(r"[\w .-]{1,64}", name) or name.strip(". ") != name:
        raise ValueError("Nome inválido: use letras, números, espaço, ponto, hífen ou _")
    return name


def create(name: str, game_version: str, loader: str = "fabric", **kwargs) -> Instance:
    _valid_name(name)
    if (paths.INSTANCES / name / "instance.json").exists():
        raise ValueError(f"Já existe uma instância chamada '{name}'")
    inst = Instance(name=name, game_version=game_version, loader=loader, **kwargs)
    inst.save()
    return inst


def load(name: str) -> Instance:
    path = paths.INSTANCES / _valid_name(name) / "instance.json"
    if not path.exists():
        raise ValueError(f"Instância '{name}' não existe")
    return Instance(**json.loads(path.read_text()))


def list_all() -> List[Instance]:
    if not paths.INSTANCES.exists():
        return []
    result = []
    for d in sorted(paths.INSTANCES.iterdir()):
        if (d / "instance.json").exists():
            result.append(Instance(**json.loads((d / "instance.json").read_text())))
    return result
