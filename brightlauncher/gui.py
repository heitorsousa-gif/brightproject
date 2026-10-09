"""Interface gráfica (tkinter) do Double Eight Launcher (HH)."""

import os
import queue
import subprocess
import sys
import threading
import time
import tkinter as tk
import webbrowser
from pathlib import Path
from tkinter import messagebox, ttk

from . import NAME, VERSION, auth, devtools, fabric, instances, launch, paths, progress, versions

BG = "#1e1f22"
PANEL = "#2b2d31"
FG = "#e6e6e6"
MUTED = "#9a9ca3"
ACCENT = "#3fae5a"


def open_folder(path) -> None:
    path.mkdir(parents=True, exist_ok=True)
    if sys.platform == "win32":
        os.startfile(path)  # type: ignore[attr-defined]
    elif sys.platform == "darwin":
        subprocess.Popen(["open", str(path)])
    else:
        subprocess.Popen(["xdg-open", str(path)])


class NewInstanceDialog(tk.Toplevel):
    def __init__(self, app: "App"):
        super().__init__(app.root)
        self.app = app
        self.title("Nova instância")
        self.configure(bg=BG, padx=16, pady=16)
        self.resizable(False, False)
        self.transient(app.root)

        self.name_var = tk.StringVar(value="Meus mods")
        self.version_var = tk.StringVar()
        self.loader_var = tk.StringVar(value="fabric")
        self.snapshots_var = tk.BooleanVar(value=False)
        self.memory_var = tk.StringVar(value="4096")

        rows = [("Nome", ttk.Entry(self, textvariable=self.name_var, width=30))]
        self.version_box = ttk.Combobox(self, textvariable=self.version_var, width=28, state="readonly")
        rows.append(("Versão", self.version_box))
        loader_box = ttk.Combobox(self, textvariable=self.loader_var, values=["fabric", "vanilla"],
                                  width=28, state="readonly")
        rows.append(("Loader", loader_box))
        rows.append(("RAM (MB)", ttk.Entry(self, textvariable=self.memory_var, width=30)))
        for i, (label, widget) in enumerate(rows):
            ttk.Label(self, text=label).grid(row=i, column=0, sticky="w", pady=4, padx=(0, 12))
            widget.grid(row=i, column=1, sticky="ew", pady=4)
        ttk.Checkbutton(self, text="Mostrar snapshots", variable=self.snapshots_var,
                        command=self.load_versions).grid(row=len(rows), column=1, sticky="w")
        ttk.Button(self, text="Criar", style="Accent.TButton", command=self.create).grid(
            row=len(rows) + 1, column=1, sticky="e", pady=(12, 0))
        self.load_versions()
        self.grab_set()

    def load_versions(self):
        try:
            ids = [v["id"] for v in versions.list_versions(self.snapshots_var.get())]
        except OSError as e:
            messagebox.showerror(NAME, f"Sem conexão com a Mojang: {e}", parent=self)
            return
        self.version_box["values"] = ids
        if ids and self.version_var.get() not in ids:
            self.version_var.set(ids[0])

    def create(self):
        try:
            memory = int(self.memory_var.get()) if self.memory_var.get().strip() else None
            loader = self.loader_var.get()
            game = self.version_var.get()
            loader_version = fabric.latest_loader(game) if loader == "fabric" else None
            inst = instances.create(self.name_var.get().strip(), game, loader,
                                    loader_version=loader_version, memory_mb=memory)
        except (ValueError, OSError) as e:
            messagebox.showerror(NAME, str(e), parent=self)
            return
        if loader == "fabric":
            try:
                fabric.install_fabric_api(game, inst.mods_dir)
            except OSError as e:
                messagebox.showwarning(NAME, f"Não consegui baixar o Fabric API: {e}", parent=self)
        self.destroy()
        self.app.refresh_instances(select=inst.name)


class App:
    def __init__(self):
        self.root = tk.Tk()
        self.root.title(f"{NAME} {VERSION}")
        self._set_icon()
        self.root.geometry("860x580")
        self.root.minsize(640, 440)
        self.root.configure(bg=BG)
        self.events: "queue.Queue" = queue.Queue()
        self.busy = False
        self.entries = []          # (detalhe técnico?, texto)
        self.step_text = "Pronto"
        self.step_percent = 0
        self.started_at = None
        self.advanced = tk.BooleanVar(value=False)
        self._style()
        self._build()
        self.refresh_account()
        self.refresh_instances()
        self.root.after(100, self._drain)

    def _set_icon(self):
        base = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent.parent))
        icon = base / "assets" / "icon.png"
        if icon.exists():
            try:
                self._icon = tk.PhotoImage(file=str(icon))
                self.root.iconphoto(True, self._icon)
            except tk.TclError:
                pass

    def _style(self):
        s = ttk.Style(self.root)
        s.theme_use("clam")
        s.configure(".", background=BG, foreground=FG, fieldbackground=PANEL, bordercolor=PANEL)
        s.configure("TLabel", background=BG, foreground=FG)
        s.configure("Muted.TLabel", foreground=MUTED)
        s.configure("Title.TLabel", font=("TkDefaultFont", 16, "bold"))
        s.configure("TButton", background=PANEL, foreground=FG, padding=(12, 6))
        s.map("TButton", background=[("active", "#3a3c42"), ("disabled", "#26272b")])
        s.configure("Accent.TButton", background=ACCENT, foreground="white",
                    font=("TkDefaultFont", 12, "bold"), padding=(28, 10))
        s.map("Accent.TButton", background=[("active", "#4cc46a"), ("disabled", "#2e5e3a")])
        s.configure("TCheckbutton", background=BG, foreground=FG)
        s.configure("Horizontal.TProgressbar", background=ACCENT, troughcolor=PANEL, thickness=18)
        s.configure("Percent.TLabel", font=("TkDefaultFont", 14, "bold"))
        s.configure("TCombobox", fieldbackground=PANEL, background=PANEL, foreground=FG, arrowcolor=FG)
        s.map("TCombobox", fieldbackground=[("readonly", PANEL)], foreground=[("readonly", FG)],
              selectbackground=[("readonly", PANEL)], selectforeground=[("readonly", FG)])
        s.configure("TEntry", foreground=FG, insertcolor=FG)
        self.root.option_add("*TCombobox*Listbox.background", PANEL)
        self.root.option_add("*TCombobox*Listbox.foreground", FG)

    def _build(self):
        top = ttk.Frame(self.root, padding=(16, 12))
        top.pack(fill="x")
        ttk.Label(top, text=NAME, style="Title.TLabel").pack(side="left")
        self.login_btn = ttk.Button(top, text="Entrar com Microsoft", command=self.login)
        self.login_btn.pack(side="right")
        self.account_lbl = ttk.Label(top, text="", style="Muted.TLabel")
        self.account_lbl.pack(side="right", padx=12)

        bar = ttk.Frame(self.root, padding=(16, 0))
        bar.pack(fill="x")
        ttk.Label(bar, text="Instância").pack(side="left")
        self.instance_var = tk.StringVar()
        self.instance_box = ttk.Combobox(bar, textvariable=self.instance_var, state="readonly", width=24)
        self.instance_box.pack(side="left", padx=8)
        self.instance_box.bind("<<ComboboxSelected>>", lambda e: self.show_instance())
        ttk.Button(bar, text="Nova", command=lambda: NewInstanceDialog(self)).pack(side="left")
        ttk.Button(bar, text="Pasta de mods", command=self.open_mods).pack(side="left", padx=8)
        ttk.Button(bar, text="Pasta do jogo", command=self.open_game_dir).pack(side="left")

        self.info_lbl = ttk.Label(self.root, text="", style="Muted.TLabel", padding=(16, 8))
        self.info_lbl.pack(fill="x")

        dev = ttk.Frame(self.root, padding=(16, 0, 16, 8))
        dev.pack(fill="x")
        ttk.Label(dev, text="Meu mod").pack(side="left")
        self.dev_buttons = [
            ttk.Button(dev, text="Testar mod (sem login)", command=self.mod_test),
            ttk.Button(dev, text="Gerar .jar", command=self.mod_build),
            ttk.Button(dev, text="Instalar na instância", command=self.mod_install),
            ttk.Button(dev, text="Abrir código", command=self.mod_open),
        ]
        for i, b in enumerate(self.dev_buttons):
            b.pack(side="left", padx=(8 if i == 0 else 0, 8))

        self.log = tk.Text(self.root, bg=PANEL, fg=FG, insertbackground=FG, relief="flat",
                           height=12, wrap="word", font=("TkDefaultFont", 10))
        self.log.pack(fill="both", expand=True, padx=16)
        self.log.tag_configure("detail", foreground=MUTED, font=("TkFixedFont", 9))
        self.log.configure(state="disabled")

        bottom = ttk.Frame(self.root, padding=16)
        bottom.pack(fill="x")
        head = ttk.Frame(bottom)
        head.pack(side="top", fill="x")
        self.status_lbl = ttk.Label(head, text="Pronto", style="Muted.TLabel")
        self.status_lbl.pack(side="left")
        ttk.Checkbutton(head, text="Modo avançado", variable=self.advanced,
                        command=self._render_log).pack(side="right")
        self.progress = ttk.Progressbar(bottom, mode="determinate", maximum=100)
        self.progress.pack(side="left", fill="x", expand=True, pady=(6, 0))
        self.percent_lbl = ttk.Label(bottom, text="", style="Percent.TLabel", width=5, anchor="e")
        self.percent_lbl.pack(side="left", padx=(8, 0), pady=(6, 0))
        self.play_btn = ttk.Button(bottom, text="JOGAR", style="Accent.TButton", command=self.play)
        self.play_btn.pack(side="right", padx=(16, 0))

    # Utilidades de thread: o trabalho pesado roda fora da thread da interface
    def _post(self, kind, *data):
        self.events.put((kind, data))

    def _drain(self):
        try:
            while True:
                kind, data = self.events.get_nowait()
                getattr(self, f"_on_{kind}")(*data)
        except queue.Empty:
            pass
        self._show_status()
        self.root.after(200, self._drain)

    def _on_log(self, text, detail=False):
        self.entries.append((detail, text))
        if len(self.entries) > 5000:
            del self.entries[:1000]
        if detail and not self.advanced.get():
            return
        self.log.configure(state="normal")
        self.log.insert("end", text + "\n", ("detail",) if detail else ())
        self.log.see("end")
        self.log.configure(state="disabled")

    def _render_log(self):
        show_all = self.advanced.get()
        self.log.configure(state="normal")
        self.log.delete("1.0", "end")
        for detail, text in self.entries:
            if show_all or not detail:
                self.log.insert("end", text + "\n", ("detail",) if detail else ())
        self.log.see("end")
        self.log.configure(state="disabled")

    def _on_step(self, percent, text):
        # Registra no log só quando a etapa muda (não a cada MB baixado)
        if text.split(" (")[0] != self.step_text.split(" (")[0]:
            self._on_log(f"• {text}")
        self.step_percent, self.step_text = percent, text
        self.progress["value"] = percent

    def _on_status(self, text):
        self.step_text = text

    def _show_status(self):
        text = self.step_text
        if self.busy and self.started_at:
            secs = int(time.monotonic() - self.started_at)
            text += f"   ({secs // 60}:{secs % 60:02d})"
        self.status_lbl.configure(text=text)
        self.percent_lbl.configure(text=f"{self.step_percent}%" if self.busy or self.step_percent else "")

    def _on_done(self):
        self.busy = False
        self.started_at = None
        for b in [self.play_btn, self.login_btn] + self.dev_buttons[:3]:
            b.configure(state="normal")
        self.refresh_account()
        self.show_instance()

    def _on_error(self, text):
        messagebox.showerror(NAME, text)

    def _on_code(self, uri, code):
        try:
            self.root.clipboard_clear()
            self.root.clipboard_append(code)
        except tk.TclError:
            pass
        self._on_log(f"Abra {uri} e digite o código {code} (já copiado).")
        self._on_status(f"Aguardando login, código {code}")
        webbrowser.open(uri)

    def _run_async(self, target):
        if self.busy:
            return
        self.busy = True
        self.started_at = time.monotonic()
        self.step_percent = 0
        self.progress["value"] = 0
        for b in [self.play_btn, self.login_btn] + self.dev_buttons[:3]:
            b.configure(state="disabled")

        def wrapper():
            try:
                target()
            except Exception as e:  # noqa: BLE001 - mostrar qualquer falha ao usuário
                self._post("log", f"Erro: {e}")
                self._post("status", "Algo deu errado. Marque \"Modo avançado\" para ver os detalhes.")
                self._post("error", str(e))
            finally:
                self._post("done")
        threading.Thread(target=wrapper, daemon=True).start()

    # Ações
    def refresh_account(self):
        data = auth.load_accounts()
        acc = data["accounts"].get(data.get("active") or "")
        self.account_lbl.configure(text=f"Conta: {acc['name']}" if acc else "Nenhuma conta")
        self.login_btn.configure(text="Sair" if acc else "Entrar com Microsoft")

    def refresh_instances(self, select=None):
        names = [i.name for i in instances.list_all()]
        self.instance_box["values"] = names
        if select:
            self.instance_var.set(select)
        elif names and self.instance_var.get() not in names:
            self.instance_var.set(names[0])
        self.show_instance()

    def current(self):
        name = self.instance_var.get()
        return instances.load(name) if name else None

    def show_instance(self):
        inst = self.current()
        if not inst:
            self.info_lbl.configure(text="Crie uma instância em \"Nova\" para começar.")
            return
        mods = sorted(p.name for p in inst.mods_dir.glob("*.jar")) if inst.mods_dir.exists() else []
        loader = inst.loader + (f" {inst.loader_version}" if inst.loader_version else "")
        self.info_lbl.configure(text=f"Minecraft {inst.game_version}  •  {loader}  •  {len(mods)} mod(s)"
                                     + (f": {', '.join(mods[:6])}" if mods else ""))

    def open_mods(self):
        inst = self.current()
        if inst:
            open_folder(inst.mods_dir)

    def open_game_dir(self):
        inst = self.current()
        if inst:
            open_folder(inst.game_dir)

    def login(self):
        if auth.load_accounts().get("active"):
            auth.logout()
            self.refresh_account()
            return

        def work():
            acc = auth.login(lambda uri, code: self._post("code", uri, code))
            self._post("log", f"Logado como {acc['name']}")
            self._post("status", "Pronto")
        self._run_async(work)

    def play(self):
        inst = self.current()
        if not inst:
            messagebox.showinfo(NAME, "Crie uma instância primeiro.")
            return

        def work():
            account = auth.active_account()
            self._post("log", f"Preparando {inst.name} (Minecraft {inst.game_version})...")
            prep = launch.prepare(inst, lambda l, d, t: self._post("step", *progress.launch_step(l, d, t)))
            cmd = launch.build_command(inst, prep, account)
            log_file = inst.dir / "logs" / "launcher.log"
            proc = launch.run(inst, cmd, log_file)
            self._post("step", 100, "Minecraft iniciado! A janela abre em instantes.")
            self._post("log", f"Log do jogo: {log_file}", True)
            code = proc.wait()
            self._post("log", "Minecraft fechado.")
            self._post("status", "Pronto")
            if code != 0:
                self._post("log", "O jogo fechou com erro. Veja crash-reports/ na pasta do jogo.")
        self._run_async(work)

    # Projeto de mod (pasta meu-mod, copiada para Documentos/DoubleEight no executável)
    def _gradle(self, task: str, title: str):
        self._post("log", f"{title}. Na primeira vez são baixados o Java e o Minecraft (alguns minutos).")
        self._post("status", title)
        tracker = progress.GradleTracker(task)

        def on_line(line: str):
            self._post("log", line, True)
            step = tracker.feed(line)
            if step:
                self._post("step", step.percent, step.message)
            elif progress.is_problem(line):
                self._post("log", line)

        code = devtools.run_gradle(task, on_line)
        if devtools.last_kept:
            self._post("log", "Arquivos que você editou foram mantidos (a versão nova ficou ao lado, com .novo): "
                       + ", ".join(devtools.last_kept))
            devtools.last_kept = []
        if code != 0:
            raise RuntimeError(f"{title} falhou. Marque \"Modo avançado\" para ver os detalhes.")
        return tracker

    def mod_test(self):
        def work():
            tracker = self._gradle("runClient", "Abrindo o Minecraft")
            self._post("log", "Minecraft fechado." if tracker.finished else "O Minecraft fechou antes de terminar de abrir.")
            self._post("status", "Pronto")
        self._run_async(work)

    def mod_build(self):
        def work():
            self._gradle("build", "Gerando o .jar")
            self._post("log", f"Jar em: {devtools.project_dir() / 'build' / 'libs'}")
            self._post("status", "Pronto")
        self._run_async(work)

    def mod_install(self):
        name = self.instance_var.get()

        def work():
            self._gradle("build", "Gerando o .jar")
            devtools.install_jar(lambda line: self._post("log", line), name)
            self._post("status", "Pronto")
        self._run_async(work)

    def mod_open(self):
        try:
            open_folder(devtools.project_dir())
        except (RuntimeError, OSError) as e:
            messagebox.showerror(NAME, str(e))

    def run(self):
        self.root.mainloop()


def main():
    paths.HOME.mkdir(parents=True, exist_ok=True)
    App().run()


if __name__ == "__main__":
    main()
