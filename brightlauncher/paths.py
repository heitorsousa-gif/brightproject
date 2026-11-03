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
    home = base / ".cajucraft"
    # Aproveita os downloads feitos com os nomes antigos do launcher
    if not home.exists():
        for old in (base / ".doubleeight", base / ".brightlauncher"):
            if old.is_dir():
                try:
                    old.rename(home)
                except OSError:
                    return old
                break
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
