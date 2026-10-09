"""Preparação da instância e montagem da linha de comando do jogo."""

import os
import re
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import List, Optional

from . import SLUG, VERSION, fabric, install, java, paths, rules, versions
from .install import Progress
from .instances import Instance


@dataclass
class Prepared:
    version: dict
    java: str
    assets_dir: Path
    natives: Path
    log_arg: Optional[str]


def version_id_for(inst: Instance) -> str:
    if inst.loader == "fabric":
        loader = inst.loader_version or fabric.latest_loader(inst.game_version)
        vid = f"fabric-loader-{loader}-{inst.game_version}"
        if not paths.version_json(vid).exists():
            fabric.install(inst.game_version, loader)
        return vid
    if inst.loader == "vanilla":
        return inst.game_version
    raise ValueError(f"Loader não suportado: {inst.loader}")


def prepare(inst: Instance, progress: Progress = None, verify: bool = False) -> Prepared:
    """Baixa tudo o que falta para rodar a instância."""
    versions.ensure_vanilla_json(inst.game_version)
    version = versions.resolve(version_id_for(inst))
    install.install_client(version, progress, verify)
    install.install_libraries(version, progress, verify)
    natives = install.extract_natives(version)
    inst.game_dir.mkdir(parents=True, exist_ok=True)
    assets_dir = install.install_assets(version, inst.game_dir, progress, verify)
    log_arg = install.install_logging(version, progress)
    java_bin = java.find_java(version, inst.java_path, progress)
    return Prepared(version, java_bin, assets_dir, natives, log_arg)


_PLACEHOLDER = re.compile(r"\$\{(\w+)\}")


def _expand(args: list, features: dict) -> List[str]:
    out = []
    for arg in args:
        if isinstance(arg, str):
            out.append(arg)
        elif rules.allowed(arg.get("rules"), features):
            value = arg["value"]
            out.extend(value if isinstance(value, list) else [value])
    return out


def _fill(args: List[str], values: dict) -> List[str]:
    return [_PLACEHOLDER.sub(lambda m: str(values.get(m.group(1), m.group(0))), a) for a in args]


def build_command(inst: Instance, prep: Prepared, account: dict) -> List[str]:
    v = prep.version
    features = {
        "is_demo_user": False,
        "has_custom_resolution": bool(inst.width and inst.height),
    }
    cp = os.pathsep.join(str(p) for p in install.classpath_entries(v))
    values = {
        "auth_player_name": account["name"],
        "auth_uuid": account["uuid"],
        "auth_access_token": account["access_token"],
        "auth_session": f"token:{account['access_token']}:{account['uuid']}",
        "auth_xuid": account.get("xuid") or "0",
        "user_type": "msa",
        "user_properties": "{}",
        "clientid": account.get("client_id", ""),
        "version_name": v["id"],
        "version_type": v.get("type", "release"),
        "game_directory": str(inst.game_dir),
        "assets_root": str(paths.ASSETS),
        "game_assets": str(prep.assets_dir),
        "assets_index_name": v["assetIndex"]["id"],
        "natives_directory": str(prep.natives),
        "library_directory": str(paths.LIBRARIES),
        "classpath_separator": os.pathsep,
        "classpath": cp,
        "launcher_name": SLUG,
        "launcher_version": VERSION,
        "resolution_width": inst.width or 854,
        "resolution_height": inst.height or 480,
    }

    arguments = v.get("arguments", {})
    jvm: List[str] = []
    if "default-user-jvm" in arguments:
        jvm += _expand(arguments["default-user-jvm"], features)
    else:
        jvm += ["-Xms512M", "-Xmx2G"]
    if inst.memory_mb:
        jvm = [a for a in jvm if not a.startswith(("-Xmx", "-Xms"))]
        jvm += [f"-Xms{min(inst.memory_mb, 1024)}M", f"-Xmx{inst.memory_mb}M"]

    if "jvm" in arguments:
        jvm += _expand(arguments["jvm"], features)
    else:
        if rules.os_name() == "osx":
            jvm.append("-XstartOnFirstThread")
        jvm += ["-Djava.library.path=${natives_directory}",
                "-Dminecraft.launcher.brand=${launcher_name}",
                "-Dminecraft.launcher.version=${launcher_version}",
                "-cp", "${classpath}"]
    if prep.log_arg:
        # O argumento de log precisa vir antes de -cp
        idx = jvm.index("-cp") if "-cp" in jvm else len(jvm)
        jvm.insert(idx, prep.log_arg)
    if inst.jvm_args:
        idx = jvm.index("-cp") if "-cp" in jvm else len(jvm)
        jvm[idx:idx] = inst.jvm_args

    if "game" in arguments:
        game = _expand(arguments["game"], features)
    else:
        game = v["minecraftArguments"].split()
        if features["has_custom_resolution"]:
            game += ["--width", "${resolution_width}", "--height", "${resolution_height}"]

    return [prep.java] + _fill(jvm, values) + [v["mainClass"]] + _fill(game, values)


def redact(cmd: List[str], account: dict) -> List[str]:
    token = account["access_token"]
    return [a.replace(token, "<token>") for a in cmd]


def run(inst: Instance, cmd: List[str], log_file: Optional[Path] = None) -> subprocess.Popen:
    kwargs = {"cwd": str(inst.game_dir)}
    if log_file:
        log_file.parent.mkdir(parents=True, exist_ok=True)
        kwargs["stdout"] = open(log_file, "w", encoding="utf-8", errors="replace")
        kwargs["stderr"] = subprocess.STDOUT
        if sys.platform == "win32":
            kwargs["creationflags"] = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    return subprocess.Popen(cmd, **kwargs)
