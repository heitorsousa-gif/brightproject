"""Download do Java oficial distribuído pela Mojang para cada versão do jogo."""

import os
import re
import shutil
import subprocess
from pathlib import Path
from typing import Optional

from . import net, paths, rules
from .install import Progress
from .net import Download

RUNTIME_INDEX = ("https://launchermeta.mojang.com/v1/products/java-runtime/"
                 "2ec0cc96c44e5a76b9c8b7c39df7210883d12871/all.json")


def platform_key() -> str:
    os_name, arch = rules.os_name(), rules.machine()
    if os_name == "windows":
        return {"x86_64": "windows-x64", "arm64": "windows-arm64"}.get(arch, "windows-x86")
    if os_name == "osx":
        return "mac-os-arm64" if arch == "arm64" else "mac-os"
    return "linux" if arch == "x86_64" else "linux-i386"


def _java_bin(home: Path) -> Path:
    exe = "java.exe" if rules.os_name() == "windows" else "java"
    for candidate in (home / "bin" / exe,
                      home / "jre.bundle" / "Contents" / "Home" / "bin" / exe):
        if candidate.exists():
            return candidate
    return home / "bin" / exe


def install_runtime(component: str, progress: Progress = None) -> Path:
    home = paths.RUNTIMES / component / platform_key()
    index = net.get_json(RUNTIME_INDEX)
    entries = index.get(platform_key(), {}).get(component) or []
    if not entries:
        raise RuntimeError(f"A Mojang não distribui o Java '{component}' para {platform_key()}")
    manifest = net.get_json(entries[0]["manifest"]["url"])
    downloads, links = [], []
    for rel, info in manifest["files"].items():
        target = home / rel
        if info["type"] == "directory":
            target.mkdir(parents=True, exist_ok=True)
        elif info["type"] == "file":
            raw = info["downloads"]["raw"]
            downloads.append(Download(raw["url"], target, raw["sha1"], raw.get("size"),
                                      executable=info.get("executable", False)))
        elif info["type"] == "link":
            links.append((target, info["target"]))
    net.fetch_all(downloads, f"Java ({component})", progress)
    for target, link_to in links:
        if not target.exists() and not target.is_symlink():
            target.parent.mkdir(parents=True, exist_ok=True)
            try:
                os.symlink(link_to, target)
            except OSError:
                pass
    return _java_bin(home)


def major_version(java: str) -> Optional[int]:
    try:
        out = subprocess.run([java, "-version"], capture_output=True, text=True, timeout=30)
    except (OSError, subprocess.TimeoutExpired):
        return None
    m = re.search(r'version "(\d+)(?:\.(\d+))?', out.stderr + out.stdout)
    if not m:
        return None
    major = int(m.group(1))
    return int(m.group(2)) if major == 1 and m.group(2) else major


def find_java(version: dict, custom: Optional[str] = None, progress: Progress = None) -> str:
    """Escolhe o Java: o informado pelo usuário, o oficial da Mojang ou o do sistema."""
    if custom:
        return custom
    jv = version.get("javaVersion", {"component": "jre-legacy", "majorVersion": 8})
    try:
        return str(install_runtime(jv["component"], progress))
    except (RuntimeError, OSError) as e:
        system = shutil.which("java")
        if system and (major_version(system) or 0) >= jv["majorVersion"]:
            return system
        raise RuntimeError(f"Não encontrei Java {jv['majorVersion']}: {e}")
