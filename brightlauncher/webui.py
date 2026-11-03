"""Tela principal do CajuCraft em HTML, numa janela nativa (pywebview + WebView2 no Windows).

A página fica em brightlauncher/web e conversa com a classe Api abaixo. Se a janela web não abrir
(sem pywebview ou sem o WebView2), o launcher abre a tela clássica em tkinter.
Opções: --classico abre direto a tela clássica; --autoteste <arquivo> abre, confere e fecha sozinho.
"""

import base64
import io
import json
import os
import re
import subprocess
import sys
import threading
import time
import traceback
import webbrowser
from pathlib import Path
from typing import Optional

from . import NAME, VERSION, devtools, emalta, feeds, modmanager, net, paths

WEB_DIR = Path(__file__).resolve().parent / "web"
THUMB_MAX = (960, 540)

try:  # reduz as imagens das notícias; sem Pillow elas vão no tamanho original
    from PIL import Image
except ImportError:  # pragma: no cover
    Image = None


def load_config() -> dict:
    try:
        return json.loads(paths.CONFIG_FILE.read_text())
    except (OSError, ValueError):
        return {}


def save_config(cfg: dict) -> None:
    paths.CONFIG_FILE.parent.mkdir(parents=True, exist_ok=True)
    paths.CONFIG_FILE.write_text(json.dumps(cfg, indent=2))


def _data_uri(data: bytes) -> str:
    if Image is not None:
        try:
            img = Image.open(io.BytesIO(data)).convert("RGB")
            img.thumbnail(THUMB_MAX)
            buf = io.BytesIO()
            img.save(buf, "JPEG", quality=84)
            return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()
        except Exception:  # noqa: BLE001 - formato que o Pillow não lê: manda o original
            pass
    mime = ("image/png" if data[:4] == b"\x89PNG" else "image/webp" if data[8:12] == b"WEBP"
            else "image/gif" if data[:3] == b"GIF" else "image/jpeg")
    return f"data:{mime};base64," + base64.b64encode(data).decode()


# Filtros da janela de escolher arquivos (o pywebview não aceita vírgula nem acento fora de \w no nome)
FILE_TYPES = ("Mods shaders e texturas (*.jar;*.zip)", "Todos os arquivos (*.*)")
SKINS_JAVA = Path("src/client/java/br/com/brightbee/meumod/client/Skins.java")
SKINS_DIR = Path("src/main/resources/assets/meumod/textures/entity/player")


def _face(img, skin_id: str, nome: str) -> dict:
    """Rosto da skin (camada da pele + chapéu/óculos) e os olhos: branco por fora, pupila escura do lado de dentro."""
    hexa = lambda c: "#%02x%02x%02x" % c[:3]  # noqa: E731
    base = [[img.getpixel((8 + x, 8 + y)) for x in range(8)] for y in range(8)]
    hat = [[img.getpixel((40 + x, 8 + y)) for x in range(8)] for y in range(8)]
    rosto = [[hexa(hat[y][x] if hat[y][x][3] else base[y][x]) for x in range(8)] for y in range(8)]
    claro = lambda c: min(c[:3]) >= 200  # noqa: E731
    olhos = []
    for y in range(2, 7):
        for x in range(8):
            px = x + 1 if x < 4 else x - 1
            if claro(base[y][x]) and not hat[y][x][3] and not claro(base[y][px]) and sum(base[y][px][:3]) < 360:
                olhos.append({"x": min(x, px), "y": y, "branco": hexa(base[y][x]), "pupila": hexa(base[y][px])})
    cores = {}
    for y in range(2, 8):
        for x in range(8):
            if not hat[y][x][3]:
                cores[hexa(base[y][x])] = cores.get(hexa(base[y][x]), 0) + 1
    pele = max(cores, key=cores.get) if cores else rosto[5][1]
    return {"id": skin_id, "nome": nome, "rosto": rosto, "olhos": olhos, "pele": pele}


class Api:
    """Funções chamadas pela página (window.pywebview.api.*). Atributos privados não vão para o JS."""

    def __init__(self, autoteste: Optional[str] = None):
        self._window = None
        self._autoteste = autoteste
        self._news = {}
        self._images = {}
        self._lock = threading.Lock()
        self._log = []          # (detalhe técnico?, texto)
        self._busy = False
        self._pct = 0
        self._msg = ""
        self._started = None
        self._result = None     # {"ok": bool, "texto": str} quando a tarefa termina
        self._trace = []        # passos da página (vai no relatório do autoteste)
        self._t0 = time.monotonic()

    # Início, clima e notícias
    def inicio(self):
        cfg = load_config()
        return {"nome": cfg.get("nome_jogador", ""), "versao": VERSION, "app": NAME,
                "autoteste": bool(self._autoteste)}

    def clima(self):
        return [{"cidade": w.city, "temp": w.temp, "texto": w.text, "rotulo": w.label} for w in feeds.all_weather()]

    def em_alta(self):
        """Mods em alta da semana (Modrinth, e CurseForge quando houver chave)."""
        self.marca("python: buscando mods em alta")
        r = emalta.em_alta()
        self._news = {m["id"]: m for m in r["mods"]}
        self.marca(f"python: {len(r['mods'])} mods em alta ({r['criterio']})")
        campos = ("id", "fonte", "titulo", "resumo", "autor", "link", "categoria", "downloads", "ganho", "dias", "compativel")
        return {"mods": [{k: m.get(k) for k in campos} for m in r["mods"]], "criterio": r["criterio"],
                "avisos": r["avisos"]}

    def imagem(self, key):
        """Imagem do cartão como data URI (baixada aqui para não depender do site deixar)."""
        if key in self._images:
            return self._images[key]
        m = self._news.get(key)
        uri = None
        for url in (m or {}).get("imagem"), (m or {}).get("icone"):
            if not url:
                continue
            try:
                uri = _data_uri(feeds.fetch_image(url))
                break
            except (OSError, ValueError):
                continue
        self._images[key] = uri
        return uri

    def instalar_mod(self, key):
        """Baixa a versão Fabric 26.3 do mod e instala pela área de mods (com as dependências)."""
        m = self._news.get(key)
        if not m:
            return {"erro": "mod não encontrado, atualize a lista"}
        try:
            if m["fonte"] == "Modrinth":
                arquivos = emalta.modrinth_com_dependencias(m["projeto"])
            else:
                arq = emalta.curseforge_arquivo(m["projeto"], m.get("arquivo"))
                arquivos = [arq] if arq else []
            if not arquivos:
                return {"erro": "não achei uma versão Fabric para o Minecraft 26.3 que dê para baixar"}
            destinos = []
            for arq in arquivos:
                destino = modmanager.game_dir() / "downloads-cajucraft" / arq["nome"]
                net.fetch(net.Download(arq["url"], destino, arq.get("sha1")))
                destinos.append(str(destino))
        except (OSError, ValueError, RuntimeError) as e:
            return {"erro": f"falha no download ({e})"}
        result = self._mods(modmanager.install, destinos)
        if isinstance(result, dict) and result.get("itens"):   # o mod escolhido primeiro na resposta
            principal = arquivos[0]["nome"]
            result["itens"].sort(key=lambda i: i.get("arquivo") != principal)
        return result

    def skins(self):
        """Rostos (8x8) das skins da turma, lidos do próprio mod, com a posição dos olhos."""
        self.marca("python: skins")
        if Image is None:
            return []
        base = devtools._bundled_template() or devtools._repo_project()
        if base is None:
            return []
        try:
            java = (base / SKINS_JAVA).read_text(encoding="utf-8")
        except OSError:
            return []
        out = []
        for skin_id, nome in re.findall(r'new Opcao\("(\w+)",\s*"([^"]+)"', java):
            try:
                img = Image.open(base / SKINS_DIR / f"{skin_id}.png").convert("RGBA")
            except OSError:
                continue
            out.append(_face(img, skin_id, nome))
        return out

    def abrir(self, link):
        if isinstance(link, str) and re.match(r"https?://", link):
            webbrowser.open(link)

    # Jogar
    def jogar(self, nome):
        nome = (nome or "").strip()
        if not re.fullmatch(r"[A-Za-z0-9_]{3,16}", nome):
            return {"ok": False, "erro": "Use de 3 a 16 letras, números ou _ (sem espaço e sem acento)."}
        with self._lock:
            if self._busy:
                return {"ok": False, "erro": "O jogo já está abrindo."}
            self._busy, self._pct, self._msg = True, 0, "Preparando"
            self._started, self._result = time.monotonic(), None
            self._wall_start = time.time()
            self._log = []
        cfg = load_config()
        cfg["nome_jogador"] = nome
        save_config(cfg)
        threading.Thread(target=self._play, args=(nome,), daemon=True).start()
        return {"ok": True}

    def _add_log(self, text, detail=False):
        with self._lock:
            self._log.append((bool(detail), text))
            if len(self._log) > 4000:
                del self._log[:1000]

    def _step(self, pct, msg):
        with self._lock:
            novo = msg.split(" (")[0] != self._msg.split(" (")[0]
            self._pct, self._msg = pct, msg
        if novo:  # registra só quando a etapa muda (não a cada MB baixado)
            self._add_log(f"• {msg}")

    def _play(self, nome):
        try:
            title = f"Abrindo o Minecraft como {nome}"
            self._step(0, title)
            tracker = devtools.gradle_with_progress("runClient", title, self._add_log, self._step,
                                                    [f"-Pdev_username={nome}"])
            text = "Minecraft fechado. Até a próxima!" if tracker.finished else \
                "O Minecraft fechou antes de terminar de abrir. Veja os detalhes técnicos."
            result = {"ok": tracker.finished, "texto": text}
        except Exception as e:  # noqa: BLE001 - qualquer falha vira mensagem na tela
            self._add_log(f"Erro: {e}")
            result = {"ok": False, "texto": str(e)}
        if not result["ok"]:  # se a culpa foi de um mod, diz qual
            try:
                culpa = modmanager.last_game_errors()
            except (OSError, RuntimeError):
                culpa = None
            if culpa and culpa["mtime"] >= self._wall_start - 5:
                result = {"ok": False, "texto": f"O jogo não abriu. {culpa['simples']}", "mods": True}
                self._add_log(culpa["tecnico"], True)
        with self._lock:
            self._busy, self._result = False, result

    def estado(self, desde=0):
        with self._lock:
            desde = max(0, min(int(desde or 0), len(self._log)))
            secs = int(time.monotonic() - self._started) if self._started else 0
            return {"ocupado": self._busy, "pct": self._pct, "msg": self._msg, "segundos": secs,
                    "log": [[d, t] for d, t in self._log[desde:]], "total": len(self._log),
                    "resultado": self._result}

    # Mods e shaders (vão para o jogo do "Entre sem ter trabalho")
    def _mods(self, fn, *args):
        try:
            result = fn(*args)
        except (OSError, RuntimeError, ValueError) as e:
            texto = str(e)
            if isinstance(e, PermissionError) and self._busy:
                texto = "Feche o jogo antes de remover ou trocar esse arquivo (ele está em uso)."
            return {"erro": texto, "tecnico": f"{type(e).__name__}: {e}"}
        if isinstance(result, dict) and self._busy:
            result["jogo_aberto"] = True
        return result

    def mods_estado(self):
        return self._mods(modmanager.status)

    def mods_escolher(self, pasta=False):
        import webview
        try:
            if pasta:
                paths = self._window.create_file_dialog(webview.FileDialog.FOLDER)
            else:
                paths = self._window.create_file_dialog(webview.FileDialog.OPEN, allow_multiple=True,
                                                        file_types=FILE_TYPES)
        except Exception as e:  # noqa: BLE001 - a janela de escolher arquivo falhou: explica na tela
            return {"erro": "Não consegui abrir a janela de escolher arquivos. Arraste os arquivos para cá.",
                    "tecnico": f"{type(e).__name__}: {e}"}
        if not paths:
            return None
        return self._mods(modmanager.install, list(paths))

    def mods_remover(self, tipo, nome):
        return self._mods(modmanager.remove, tipo, nome)

    def mods_shader(self, nome):
        return self._mods(modmanager.set_shader, nome or None)

    def mods_textura(self, nome, ligado):
        return self._mods(modmanager.enable_texture, nome, bool(ligado))

    def mods_iris(self):
        return self._mods(modmanager.install_iris)

    def mods_abrir_pasta(self, chave):
        from .gui import open_folder
        pasta = modmanager.folders().get(chave)
        if pasta is not None:
            open_folder(pasta)

    def _drop(self, event):
        """Arquivos arrastados para a janela (o WebView2 entrega o caminho completo só para o Python)."""
        files = (event.get("dataTransfer") or {}).get("files") or []
        paths = [f["pywebviewFullPath"] for f in files if f.get("pywebviewFullPath")]
        self.marca(f"python: soltaram {len(paths)} arquivo(s)")
        if paths:
            result = self._mods(modmanager.install, paths)
            self._window.evaluate_js(f"window.cajuSoltou && window.cajuSoltou({json.dumps(result)})")

    # Modo desenvolvedor: abre a tela clássica, que tem instâncias, conta Microsoft e o mod
    def modo_dev(self):
        cfg = load_config()
        cfg["modo_dev"] = True
        save_config(cfg)
        if getattr(sys, "frozen", False):
            cmd = [sys.executable, "--classico"]
        else:
            cmd = [sys.executable, "-m", "brightlauncher.webui", "--classico"]
        flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        subprocess.Popen(cmd, cwd=str(Path(__file__).resolve().parent.parent), creationflags=flags)

    def pasta_mod(self):
        from .gui import open_folder
        open_folder(devtools.project_dir())

    # Autoteste (usado na compilação do .exe para conferir que a janela abre de verdade)
    def marca(self, texto):
        """A página avisa por onde passou (e erros de JavaScript) para o relatório do autoteste."""
        self._trace.append(f"{time.monotonic() - self._t0:5.1f}s {str(texto)[:300]}")

    def autoteste(self, relatorio):
        if not self._autoteste:
            return
        relatorio = dict(relatorio, passos=self._trace)
        Path(self._autoteste).write_text(json.dumps(relatorio, ensure_ascii=False, indent=2), encoding="utf-8")
        threading.Timer(0.5, self._window.destroy).start()


def _classic():
    from .gui import main as tk_main
    tk_main()


def _log_failure(exc: BaseException) -> None:
    try:
        paths.HOME.mkdir(parents=True, exist_ok=True)
        (paths.HOME / "tela-web-erro.log").write_text(
            "".join(traceback.format_exception(type(exc), exc, exc.__traceback__)), encoding="utf-8")
    except OSError:
        pass


def main(argv=None):
    args = list(sys.argv[1:] if argv is None else argv)
    paths.HOME.mkdir(parents=True, exist_ok=True)
    if "--classico" in args or os.environ.get("CAJUCRAFT_CLASSICO"):
        return _classic()
    autoteste = None
    if "--autoteste" in args:
        i = args.index("--autoteste")
        autoteste = args[i + 1] if i + 1 < len(args) else str(paths.HOME / "autoteste.json")
    try:
        import webview
    except Exception as e:  # noqa: BLE001 - sem pywebview: tela clássica
        _log_failure(e)
        return _classic()

    api = Api(autoteste)
    width, height = 1200, 780
    try:  # cabe em telas pequenas (notebook 1366x768) sem esconder o botão atrás da barra de tarefas
        screen = webview.screens[0]
        width, height = min(width, screen.width - 40), min(height, screen.height - 90)
    except Exception:  # noqa: BLE001 - sem informação da tela: tamanho padrão
        pass
    window = webview.create_window(NAME, url=str(WEB_DIR / "index.html"), js_api=api, width=width, height=height,
                                   min_size=(min(900, width), min(600, height)), background_color="#062a33")
    api._window = window

    def ligar_arrastar():
        try:
            from webview.dom import DOMEventHandler
            window.dom.document.events.dragover += DOMEventHandler(lambda e: None, True, True)
            window.dom.document.events.drop += DOMEventHandler(api._drop, True, True)
        except Exception as e:  # noqa: BLE001 - sem arrastar e soltar, os botões continuam funcionando
            api.marca(f"python: arrastar indisponível ({e})")
    window.events.loaded += ligar_arrastar
    if autoteste:
        def watchdog():
            time.sleep(120)
            if not Path(autoteste).exists():
                Path(autoteste).write_text(json.dumps({"ok": False, "erro": "a página não respondeu",
                                                       "passos": api._trace}, ensure_ascii=False, indent=2))
                window.destroy()
        threading.Thread(target=watchdog, daemon=True).start()
    try:
        webview.start(gui="edgechromium" if sys.platform == "win32" else None, http_server=True,
                      private_mode=False, storage_path=str(paths.HOME / "webview"))
    except Exception as e:  # noqa: BLE001 - WebView2 ausente ou quebrado: tela clássica
        _log_failure(e)
        if autoteste:
            Path(autoteste).write_text(json.dumps({"ok": False, "erro": repr(e)}))
            return None
        return _classic()
    return None


if __name__ == "__main__":
    main()
