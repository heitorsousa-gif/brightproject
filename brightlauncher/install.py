"""Instalação dos arquivos do jogo: client.jar, bibliotecas, nativos e assets."""

import json
import shutil
import zipfile
from pathlib import Path
from typing import Callable, List, Optional

from . import net, paths, rules
from .net import Download

Progress = Optional[Callable[[str, int, int], None]]

MAVEN_CENTRAL = "https://repo1.maven.org/maven2/"
MOJANG_LIBRARIES = "https://libraries.minecraft.net/"
RESOURCES_URL = "https://resources.download.minecraft.net/"


def maven_path(name: str) -> str:
    """group:artifact:version[:classifier][@ext] -> caminho relativo no Maven."""
    ext = "jar"
    if "@" in name:
        name, ext = name.split("@", 1)
    parts = name.split(":")
    group, artifact, version = parts[0], parts[1], parts[2]
    classifier = f"-{parts[3]}" if len(parts) > 3 else ""
    return f"{group.replace('.', '/')}/{artifact}/{version}/{artifact}-{version}{classifier}.{ext}"


def library_key(name: str) -> str:
    """Chave usada para eliminar bibliotecas duplicadas (versões diferentes)."""
    parts = name.split("@")[0].split(":")
    classifier = parts[3] if len(parts) > 3 else ""
    return f"{parts[0]}:{parts[1]}:{classifier}"


def active_libraries(version: dict) -> List[dict]:
    seen = set()
    result = []
    for lib in version.get("libraries", []):
        if not rules.allowed(lib.get("rules")):
            continue
        key = library_key(lib["name"])
        if key in seen:
            continue
        seen.add(key)
        result.append(lib)
    return result


def _artifact_download(lib: dict) -> Optional[Download]:
    art = lib.get("downloads", {}).get("artifact")
    if art:
        if not art.get("url"):
            return None
        rel = art.get("path") or maven_path(lib["name"])
        return Download(art["url"], paths.LIBRARIES / rel, art.get("sha1"), art.get("size"))
    if "downloads" in lib:
        # Biblioteca só com nativos (formato antigo)
        return None
    rel = maven_path(lib["name"])
    base = lib.get("url") or MOJANG_LIBRARIES
    if not base.endswith("/"):
        base += "/"
    return Download(base + rel, paths.LIBRARIES / rel, lib.get("sha1"), lib.get("size"))


def _native_classifier(lib: dict) -> Optional[str]:
    natives = lib.get("natives")
    if not natives or rules.os_name() not in natives:
        return None
    return natives[rules.os_name()].replace("${arch}", "64" if rules.is_64bit() else "32")


def _native_download(lib: dict) -> Optional[Download]:
    classifier = _native_classifier(lib)
    if not classifier:
        return None
    info = lib.get("downloads", {}).get("classifiers", {}).get(classifier)
    if info:
        return Download(info["url"], paths.LIBRARIES / info["path"], info.get("sha1"), info.get("size"))
    rel = maven_path(f"{lib['name']}:{classifier}")
    base = lib.get("url") or MOJANG_LIBRARIES
    return Download(base.rstrip("/") + "/" + rel, paths.LIBRARIES / rel)


def classpath_entries(version: dict) -> List[Path]:
    entries = []
    for lib in active_libraries(version):
        d = _artifact_download(lib)
        if d:
            entries.append(d.path)
    entries.append(paths.version_jar(version["_vanilla"]))
    return entries


def install_client(version: dict, progress: Progress = None, verify: bool = False) -> None:
    vanilla = version["_vanilla"]
    client = version["downloads"]["client"]
    net.fetch_all([Download(client["url"], paths.version_jar(vanilla), client["sha1"], client.get("size"))],
                  "Cliente", progress, verify)


def install_libraries(version: dict, progress: Progress = None, verify: bool = False) -> None:
    items = []
    for lib in active_libraries(version):
        for d in (_artifact_download(lib), _native_download(lib)):
            if d:
                items.append(d)
    net.fetch_all(items, "Bibliotecas", progress, verify)


def extract_natives(version: dict) -> Path:
    """Extrai nativos no formato antigo (antes da 1.19). Versões novas usam o LWJGL direto do classpath."""
    target = paths.natives_dir(version["id"])
    if target.exists():
        shutil.rmtree(target)
    target.mkdir(parents=True, exist_ok=True)
    for lib in active_libraries(version):
        d = _native_download(lib)
        if not d or not d.path.exists():
            continue
        excludes = lib.get("extract", {}).get("exclude", ["META-INF/"])
        with zipfile.ZipFile(d.path) as zf:
            for member in zf.namelist():
                if member.endswith("/") or any(member.startswith(e) for e in excludes):
                    continue
                dest = (target / member).resolve()
                if target.resolve() not in dest.parents:
                    continue
                dest.parent.mkdir(parents=True, exist_ok=True)
                with zf.open(member) as src, open(dest, "wb") as out:
                    shutil.copyfileobj(src, out)
    return target


def install_assets(version: dict, game_dir: Path, progress: Progress = None, verify: bool = False) -> Path:
    """Baixa os assets. Retorna o diretório de assets virtuais (versões antigas) ou a raiz."""
    idx = version["assetIndex"]
    index_path = paths.ASSETS / "indexes" / f"{idx['id']}.json"
    net.fetch_all([Download(idx["url"], index_path, idx.get("sha1"), idx.get("size"))], "Índice de assets",
                  progress, verify)
    index = json.loads(index_path.read_text())
    objects = index.get("objects", {})
    items = []
    for obj in objects.values():
        h = obj["hash"]
        items.append(Download(f"{RESOURCES_URL}{h[:2]}/{h}", paths.ASSETS / "objects" / h[:2] / h, h, obj.get("size")))
    net.fetch_all(items, "Assets", progress, verify)

    if index.get("virtual") or index.get("map_to_resources"):
        base = (game_dir / "resources") if index.get("map_to_resources") else (paths.ASSETS / "virtual" / idx["id"])
        for name, obj in objects.items():
            h = obj["hash"]
            net.copy_if_missing(paths.ASSETS / "objects" / h[:2] / h, base / name)
        return base
    return paths.ASSETS


def install_logging(version: dict, progress: Progress = None) -> Optional[str]:
    """Baixa a config de log4j e retorna o argumento da JVM já preenchido."""
    client = version.get("logging", {}).get("client")
    if not client:
        return None
    f = client["file"]
    path = paths.ASSETS / "log_configs" / f["id"]
    net.fetch_all([Download(f["url"], path, f.get("sha1"), f.get("size"))], "Config de log", progress)
    return client["argument"].replace("${path}", str(path))
