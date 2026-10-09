"""Ponte entre a interface e o projeto de mod (meu-mod/dev.py).

Tudo roda na pasta do usuário, sem privilégios de administrador.
"""

import contextlib
import importlib.util
import os
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Callable, Optional

PROJECT_NAME = "meu-mod"
_SKIP = {".jdk", "build", "run", ".gradle", "__pycache__", ".idea"}


def _bundled_template() -> Optional[Path]:
    base = getattr(sys, "_MEIPASS", None)
    if base and (Path(base) / PROJECT_NAME / "dev.py").exists():
        return Path(base) / PROJECT_NAME
    return None


def _repo_project() -> Optional[Path]:
    candidate = Path(__file__).resolve().parent.parent / PROJECT_NAME
    return candidate if (candidate / "dev.py").exists() and not getattr(sys, "frozen", False) else None


def user_project_dir() -> Path:
    docs = Path.home() / "Documents"
    base = docs if docs.exists() else Path.home()
    target, old = base / "DoubleEight" / PROJECT_NAME, base / "BrightMods" / PROJECT_NAME
    # Aproveita o projeto (e o Java já baixado) da época do nome BrightMods
    if (old / "dev.py").exists() and not target.exists():
        try:
            target.parent.mkdir(parents=True, exist_ok=True)
            old.rename(target)
            old.parent.rmdir()  # remove a pasta BrightMods se ficou vazia
        except OSError:
            return old if (old / "dev.py").exists() else target
    return target


def project_dir() -> Path:
    """Pasta do projeto de mod. No executável, é copiada para Documentos na primeira vez."""
    env = os.environ.get("BRIGHT_MOD_DIR")
    if env:
        return Path(env).expanduser()
    repo = _repo_project()
    if repo:
        return repo
    target = user_project_dir()
    if not (target / "dev.py").exists():
        template = _bundled_template()
        if template is None:
            raise RuntimeError("Projeto de mod não encontrado.")
        shutil.copytree(template, target, dirs_exist_ok=True,
                        ignore=lambda d, names: [n for n in names if n in _SKIP])
        if os.name != "nt":
            gradlew = target / "gradlew"
            gradlew.chmod(gradlew.stat().st_mode | 0o111)
    return target


def _dev_module():
    path = project_dir() / "dev.py"
    spec = importlib.util.spec_from_file_location("meumod_dev", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class _LineWriter:
    """Converte prints (inclusive progresso com \\r) em chamadas on_line."""

    def __init__(self, on_line: Callable[[str], None]):
        self.on_line = on_line
        self.buf = ""

    def write(self, text: str) -> int:
        self.buf += text
        while True:
            cut = min((i for i in (self.buf.find("\n"), self.buf.find("\r")) if i >= 0), default=-1)
            if cut < 0:
                break
            line, self.buf = self.buf[:cut], self.buf[cut + 1:]
            if line.strip():
                self.on_line(line.strip())
        return len(text)

    def flush(self) -> None:
        pass


def _call(on_line: Callable[[str], None], fn, *args):
    try:
        with contextlib.redirect_stdout(_LineWriter(on_line)):
            return fn(*args)
    except SystemExit as e:
        raise RuntimeError(str(e.code)) from None


def run_gradle(task: str, on_line: Callable[[str], None]) -> int:
    """Roda uma tarefa do Gradle com o JDK portátil, enviando a saída linha a linha."""
    dev = _dev_module()
    java_home = _call(on_line, dev.ensure_jdk)
    root = project_dir()
    wrapper = root / ("gradlew.bat" if os.name == "nt" else "gradlew")
    env = dict(os.environ, JAVA_HOME=str(java_home))
    kwargs = {}
    if os.name == "nt":
        kwargs["creationflags"] = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    proc = subprocess.Popen([str(wrapper), task, "--console=plain"], cwd=root, env=env,
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL,
                            text=True, encoding="utf-8", errors="replace", **kwargs)
    for line in proc.stdout:
        on_line(line.rstrip())
    return proc.wait()


def install_jar(on_line: Callable[[str], None], instance_name: str = "") -> None:
    dev = _dev_module()
    _call(on_line, dev.install_to_launcher, instance_name)
