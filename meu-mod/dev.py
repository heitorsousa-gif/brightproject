#!/usr/bin/env python3
"""Ferramenta do ambiente de desenvolvimento do mod.

Baixa um JDK 25 portátil na primeira vez (o Fabric para Minecraft 26.x exige Java 25)
e roda as tarefas do Gradle com ele.

    python dev.py testar      abre o Minecraft com o seu mod (sem login, só para testes)
    python dev.py servidor    abre um servidor dedicado local com o mod
    python dev.py build       gera o .jar do mod em build/libs/
    python dev.py instalar    gera o .jar e copia para uma instância do Double Eight Launcher
    python dev.py fontes      gera o código-fonte do Minecraft para consulta na IDE
    python dev.py limpar      apaga arquivos gerados
"""

import hashlib
import json
import os
import platform
import shutil
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
JDK_DIR = ROOT / ".jdk"
JAVA_MAJOR = 25
ADOPTIUM = "https://api.adoptium.net/v3/assets/latest/{major}/hotspot?os={os}&architecture={arch}&image_type=jdk"
HEADERS = {"User-Agent": "meu-mod-dev/1.0"}


def _open(url: str, timeout: int = 60):
    return urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=timeout)


def _os_arch():
    os_name = {"win32": "windows", "darwin": "mac"}.get(sys.platform, "linux")
    m = platform.machine().lower()
    arch = "aarch64" if m in ("arm64", "aarch64") else "x64"
    return os_name, arch


def _java_home(base: Path) -> Path:
    for candidate in (base, base / "Contents" / "Home"):
        if (candidate / "bin" / ("java.exe" if os.name == "nt" else "java")).exists():
            return candidate
    raise FileNotFoundError(base)


def _major(java_home: Path) -> int:
    release = java_home / "release"
    if release.exists():
        for line in release.read_text(errors="replace").splitlines():
            if line.startswith("JAVA_VERSION="):
                return int(line.split("=", 1)[1].strip('"').split(".")[0])
    return 0


def ensure_jdk() -> Path:
    """Retorna um JAVA_HOME com JDK 25, baixando se necessário."""
    env_home = os.environ.get("JAVA_HOME")
    if env_home and _major(Path(env_home)) >= JAVA_MAJOR and (Path(env_home) / "bin").exists():
        return Path(env_home)
    if JDK_DIR.exists():
        for child in JDK_DIR.iterdir():
            try:
                home = _java_home(child)
            except FileNotFoundError:
                continue
            if _major(home) >= JAVA_MAJOR:
                return home

    os_name, arch = _os_arch()
    print(f"Baixando JDK {JAVA_MAJOR} (Eclipse Temurin) para {JDK_DIR} ...")
    with _open(ADOPTIUM.format(major=JAVA_MAJOR, os=os_name, arch=arch)) as r:
        pkg = json.load(r)[0]["binary"]["package"]
    JDK_DIR.mkdir(exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=JDK_DIR, suffix=".download")
    try:
        sha = hashlib.sha256()
        done = 0
        with os.fdopen(fd, "wb") as out, _open(pkg["link"], 120) as r:
            for chunk in iter(lambda: r.read(1 << 20), b""):
                out.write(chunk)
                sha.update(chunk)
                done += len(chunk)
                print(f"\r  {done >> 20} / {pkg['size'] >> 20} MB", end="", flush=True)
        print()
        if sha.hexdigest() != pkg["checksum"]:
            raise IOError("Checksum do JDK não confere, tente de novo.")
        extract_to = JDK_DIR / "tmp-extract"
        shutil.rmtree(extract_to, ignore_errors=True)
        if pkg["name"].endswith(".zip"):
            with zipfile.ZipFile(tmp) as zf:
                zf.extractall(extract_to)
        else:
            with tarfile.open(tmp) as tf:
                tf.extractall(extract_to, filter="tar") if hasattr(tarfile, "data_filter") \
                    else tf.extractall(extract_to)
        top = next(extract_to.iterdir())
        final = JDK_DIR / top.name
        shutil.rmtree(final, ignore_errors=True)
        top.rename(final)
        shutil.rmtree(extract_to, ignore_errors=True)
    finally:
        if os.path.exists(tmp):
            os.remove(tmp)
    home = _java_home(final)
    if os.name != "nt":
        for exe in (home / "bin").iterdir():
            exe.chmod(exe.stat().st_mode | 0o111)
    print(f"JDK pronto em {home}")
    return home


def gradle(*tasks: str) -> int:
    env = dict(os.environ, JAVA_HOME=str(ensure_jdk()))
    wrapper = ROOT / ("gradlew.bat" if os.name == "nt" else "gradlew")
    if os.name != "nt":
        wrapper.chmod(wrapper.stat().st_mode | 0o111)
    return subprocess.call([str(wrapper), *tasks], cwd=ROOT, env=env)


def built_jar() -> Path:
    jars = [p for p in (ROOT / "build" / "libs").glob("*.jar") if not p.name.endswith("-sources.jar")]
    if not jars:
        raise SystemExit("Nenhum .jar encontrado em build/libs. Rode 'python dev.py build'.")
    return max(jars, key=lambda p: p.stat().st_mtime)


def install_to_launcher(instance_name: str = "") -> None:
    sys.path.insert(0, str(ROOT.parent))
    try:
        from brightlauncher import instances
    except ImportError:
        raise SystemExit("Não achei o Double Eight Launcher na pasta acima deste projeto.")
    available = instances.list_all()
    if not available:
        raise SystemExit("Nenhuma instância no Double Eight Launcher. Crie uma antes (botão 'Nova').")
    inst = instances.load(instance_name) if instance_name else available[0]
    jar = built_jar()
    inst.mods_dir.mkdir(parents=True, exist_ok=True)
    prefix = jar.name.rsplit("-", 1)[0]
    for old in inst.mods_dir.glob(f"{prefix}-*.jar"):
        old.unlink()
    shutil.copy2(jar, inst.mods_dir / jar.name)
    print(f"{jar.name} copiado para a instância '{inst.name}' ({inst.mods_dir})")
    if not any(inst.mods_dir.glob("fabric-api-*.jar")) and not (inst.mods_dir / "fabric-api.jar").exists():
        print("Falta o Fabric API nessa pasta: https://modrinth.com/mod/fabric-api")


COMMANDS = {
    "testar": lambda a: gradle("runClient"),
    "servidor": lambda a: gradle("runServer"),
    "build": lambda a: gradle("build"),
    "fontes": lambda a: gradle("genSources"),
    "limpar": lambda a: gradle("clean"),
    "instalar": lambda a: gradle("build") or install_to_launcher(a[0] if a else ""),
}


def main() -> None:
    if len(sys.argv) < 2 or sys.argv[1] not in COMMANDS:
        print(__doc__)
        sys.exit(0 if len(sys.argv) < 2 else 1)
    sys.exit(COMMANDS[sys.argv[1]](sys.argv[2:]) or 0)


if __name__ == "__main__":
    main()
