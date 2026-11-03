"""Ponte entre a interface e o projeto de mod (meu-mod/dev.py).

Tudo roda na pasta do usuário, sem privilégios de administrador.
"""

import contextlib
import hashlib
import importlib.util
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path
from typing import Callable, Optional

from . import paths, progress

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
    target = base / "CajuCraft" / PROJECT_NAME
    # Aproveita o projeto (e o Java já baixado) criado com os nomes antigos do launcher
    if not target.exists():
        for old in (base / "DoubleEight" / PROJECT_NAME, base / "BrightMods" / PROJECT_NAME):
            if (old / "dev.py").exists():
                try:
                    target.parent.mkdir(parents=True, exist_ok=True)
                    old.rename(target)
                    old.parent.rmdir()  # remove a pasta antiga se ficou vazia
                except OSError:
                    return old if (old / "dev.py").exists() else target
                break
    return target


MANIFEST = ".modelo.json"


def _template_files(template: Path) -> dict:
    """Arquivos do modelo embutido no executável, com o SHA-1 de cada um."""
    files = {}
    for path in template.rglob("*"):
        rel = path.relative_to(template)
        if path.is_file() and not (set(rel.parts) & _SKIP):
            files[rel.as_posix()] = hashlib.sha1(path.read_bytes()).hexdigest()
    return files


def sync_template(template: Path, target: Path) -> list:
    """Cria ou atualiza o projeto do usuário a partir do modelo do executável.

    Arquivos que o usuário não editou são atualizados. Os editados ficam como estão e a
    versão nova é salva ao lado com a extensão .novo. Retorna a lista de arquivos mantidos.
    """
    new = _template_files(template)
    manifest_path = target / MANIFEST
    if manifest_path.exists():
        old = json.loads(manifest_path.read_text())
    elif (target / "dev.py").exists():
        # Projeto copiado por uma versão antiga, sem registro: guarda um backup antes de atualizar
        backup = target.with_name(f"{target.name}-backup-{time.strftime('%Y%m%d-%H%M%S')}")
        shutil.copytree(target, backup, ignore=lambda d, names: [n for n in names if n in _SKIP])
        old = {}
    else:
        old = {}
    kept = []
    for rel, digest in new.items():
        src, dst = template / rel, target / rel
        if dst.exists():
            current = hashlib.sha1(dst.read_bytes()).hexdigest()
            if current == digest or old.get(rel) == digest:
                continue  # já atualizado, ou o modelo não mudou este arquivo (pode ter edição sua)
            if rel in old and current != old[rel]:
                shutil.copyfile(src, dst.with_name(dst.name + ".novo"))
                kept.append(rel)
                continue
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dst)
    # arquivos que saíram do modelo: remove se você não os editou
    for rel, digest in old.items():
        if rel not in new:
            path = target / rel
            if path.is_file() and hashlib.sha1(path.read_bytes()).hexdigest() == digest:
                path.unlink()
    if os.name != "nt":
        gradlew = target / "gradlew"
        gradlew.chmod(gradlew.stat().st_mode | 0o111)
    manifest_path.write_text(json.dumps(new, indent=1))
    return kept


def project_dir() -> Path:
    """Pasta do projeto de mod. No executável, fica em Documentos e é atualizada a cada versão."""
    env = os.environ.get("BRIGHT_MOD_DIR")
    if env:
        return Path(env).expanduser()
    repo = _repo_project()
    if repo:
        return repo
    target = user_project_dir()
    template = _bundled_template()
    if template is None:
        if (target / "dev.py").exists():
            return target
        raise RuntimeError("Projeto de mod não encontrado.")
    global _synced, last_kept
    if not _synced:
        last_kept = sync_template(template, target)
        _synced = True
    return target


_synced = False
last_kept: list = []  # arquivos editados por você que não foram sobrescritos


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


def run_gradle(task: str, on_line: Callable[[str], None], extra_args: Optional[list] = None) -> int:
    """Roda uma tarefa do Gradle com o JDK portátil, enviando a saída linha a linha."""
    dev = _dev_module()
    java_home = _call(on_line, dev.ensure_jdk)
    root = project_dir()
    wrapper = root / ("gradlew.bat" if os.name == "nt" else "gradlew")
    # Gradle com pasta própria dentro da pasta do launcher: não usa nem altera o ~/.gradle de quem
    # já programa (nem é afetado pelas configurações dele)
    env = dict(os.environ, JAVA_HOME=str(java_home), GRADLE_USER_HOME=str(paths.HOME / "gradle"))
    kwargs = {}
    if os.name == "nt":
        kwargs["creationflags"] = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    proc = subprocess.Popen([str(wrapper), task, "--console=plain", *(extra_args or [])], cwd=root, env=env,
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL,
                            text=True, encoding="utf-8", errors="replace", **kwargs)
    for line in proc.stdout:
        on_line(line.rstrip())
    return proc.wait()


def install_jar(on_line: Callable[[str], None], instance_name: str = "") -> None:
    dev = _dev_module()
    _call(on_line, dev.install_to_launcher, instance_name)


def gradle_with_progress(task: str, title: str, log: Callable[..., None], step: Callable[[int, str], None],
                         extra_args: Optional[list] = None) -> "progress.GradleTracker":
    """Roda uma tarefa do Gradle traduzindo a saída em etapas, com até 3 tentativas se a rede falhar.

    log(texto, detalhe=False) recebe as mensagens; step(porcentagem, mensagem) recebe as etapas.
    """
    global last_kept
    log(f"{title}. Na primeira vez são baixados o Java e o Minecraft (alguns minutos).")
    for tentativa in range(3):
        tracker = progress.GradleTracker(task)
        rede = []

        def on_line(line: str):
            log(line, True)
            if progress.is_network_error(line):
                rede.append(line)
            etapa = tracker.feed(line)
            if etapa:
                step(etapa.percent, etapa.message)
            elif progress.is_problem(line):
                log(line)

        code = run_gradle(task, on_line, extra_args)
        if code == 0 or not rede or tentativa == 2:
            break
        log("Falha de conexão ao baixar arquivos. Tentando de novo em 15 segundos...")
        time.sleep(15)
    if last_kept:
        log("Arquivos que você editou foram mantidos (a versão nova ficou ao lado, com .novo): "
            + ", ".join(last_kept))
        last_kept = []
    if code != 0:
        raise RuntimeError(f"{title} falhou. Marque \"Mostrar detalhes técnicos\" para ver o motivo.")
    return tracker
