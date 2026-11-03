"""Avaliação das regras de SO, arquitetura e features dos JSONs de versão."""

import platform
import re
import sys
from typing import Optional


def os_name() -> str:
    if sys.platform == "win32":
        return "windows"
    if sys.platform == "darwin":
        return "osx"
    return "linux"


def is_64bit() -> bool:
    return sys.maxsize > 2 ** 32


def machine() -> str:
    m = platform.machine().lower()
    if m in ("amd64", "x86_64"):
        return "x86_64"
    if m in ("arm64", "aarch64"):
        return "arm64"
    if m in ("i386", "i686", "x86"):
        return "x86"
    return m


def _version_tuple(v: str):
    return tuple(int(p) for p in re.findall(r"\d+", v))


def _os_matches(rule_os: dict) -> bool:
    if "name" in rule_os and rule_os["name"] != os_name():
        return False
    if "arch" in rule_os:
        arch = rule_os["arch"]
        if arch == "x86" and is_64bit():
            return False
        if arch not in ("x86",) and arch != machine():
            return False
    if "version" in rule_os:
        if not re.match(rule_os["version"], platform.release()):
            return False
    if "versionRange" in rule_os:
        current = _version_tuple(platform.version())
        rng = rule_os["versionRange"]
        if "min" in rng and current < _version_tuple(rng["min"]):
            return False
        if "max" in rng and current >= _version_tuple(rng["max"]):
            return False
    return True


def allowed(rules: Optional[list], features: Optional[dict] = None) -> bool:
    if not rules:
        return True
    features = features or {}
    result = False
    for rule in rules:
        if "os" in rule and not _os_matches(rule["os"]):
            continue
        if "features" in rule:
            if any(bool(features.get(k)) != bool(v) for k, v in rule["features"].items()):
                continue
        result = rule.get("action", "allow") == "allow"
    return result
