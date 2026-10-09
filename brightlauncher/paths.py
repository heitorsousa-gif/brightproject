"""Locais de armazenamento do launcher."""

import os
import sys
from pathlib import Path


def _default_home() -> Path:
    env = os.environ.get("BRIGHT_HOME")
    if env:
        return Path(env).expanduser().resolve()
    if sys.platform == "win32" and os.environ.get("APPDATA"):
        base = Path(os.environ["APPDATA"])
    else:
        base = Path.home()
    home, old = base / ".doubleeight", base / ".brightlauncher"
    # Aproveita os downloads feitos quando o launcher ainda se chamava BrightLauncher
    if old.is_dir() and not home.exists():
        try:
            old.rename(home)
        except OSError:
            return old
    return home


HOME = _default_home()
VERSIONS = HOME / "versions"
LIBRARIES = HOME / "libraries"
ASSETS = HOME / "assets"
RUNTIMES = HOME / "runtime"
INSTANCES = HOME / "instances"
ACCOUNTS_FILE = HOME / "accounts.json"
CONFIG_FILE = HOME / "config.json"


def version_dir(version_id: str) -> Path:
    return VERSIONS / version_id


def version_json(version_id: str) -> Path:
    return version_dir(version_id) / f"{version_id}.json"


def version_jar(version_id: str) -> Path:
    return version_dir(version_id) / f"{version_id}.jar"


def natives_dir(version_id: str) -> Path:
    return version_dir(version_id) / "natives"
