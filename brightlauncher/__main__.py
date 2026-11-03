"""Interface de linha de comando do CajuCraft."""

import argparse
import json
import sys

from . import NAME, VERSION, auth, fabric, instances, launch, paths, versions


def _progress(label: str, done: int, total: int) -> None:
    if total == 0:
        return
    end = "\n" if done == total else ""
    print(f"\r  {label}: {done}/{total}", end=end, flush=True)


def cmd_versions(args):
    for v in versions.list_versions(args.snapshots, args.old)[: args.limit]:
        print(f"{v['id']:<24} {v['type']:<10} {v['releaseTime'][:10]}")


def cmd_loaders(args):
    for lv in fabric.loader_versions(args.game_version)[: args.limit]:
        print(lv)


def cmd_create(args):
    game_version = args.version or versions.latest_release()
    loader_version = None
    if args.loader == "fabric":
        loader_version = args.loader_version or fabric.latest_loader(game_version)
    inst = instances.create(args.name, game_version, args.loader, loader_version=loader_version,
                            memory_mb=args.memory)
    print(f"Instância '{inst.name}' criada: Minecraft {game_version} ({args.loader}"
          f"{' ' + loader_version if loader_version else ''})")
    if args.loader == "fabric":
        try:
            jar = fabric.install_fabric_api(game_version, inst.mods_dir)
            print(f"Fabric API instalado: {jar}" if jar else "Fabric API ainda não existe para esta versão.")
        except OSError as e:
            print(f"Não consegui baixar o Fabric API ({e}). Baixe em https://modrinth.com/mod/fabric-api")
    print(f"Coloque seus mods em: {inst.mods_dir}")


def cmd_list(args):
    items = instances.list_all()
    if not items:
        print("Nenhuma instância. Crie uma com: python -m brightlauncher create <nome>")
    for inst in items:
        loader = inst.loader + (f" {inst.loader_version}" if inst.loader_version else "")
        mods = len(list(inst.mods_dir.glob("*.jar"))) if inst.mods_dir.exists() else 0
        print(f"{inst.name:<20} {inst.game_version:<12} {loader:<20} {mods} mod(s)")


def cmd_install(args):
    inst = instances.load(args.name)
    print(f"Preparando '{inst.name}'...")
    prep = launch.prepare(inst, _progress, args.verify)
    print(f"Pronto. Versão: {prep.version['id']}  Java: {prep.java}")


def cmd_play(args):
    inst = instances.load(args.name)
    account = auth.active_account()
    print(f"Preparando '{inst.name}' para {account['name']}...")
    prep = launch.prepare(inst, _progress)
    cmd = launch.build_command(inst, prep, account)
    if args.dry_run:
        print(" ".join(launch.redact(cmd, account)))
        return
    print(f"Iniciando Minecraft {prep.version['id']}...")
    proc = launch.run(inst, cmd)
    sys.exit(proc.wait())


def cmd_login(args):
    def show(uri, code):
        print(f"\nAbra {uri} e digite o código: {code}\nAguardando login...")
    account = auth.login(show)
    print(f"Logado como {account['name']}")


def cmd_logout(args):
    auth.logout()
    print("Conta removida.")


def cmd_accounts(args):
    data = auth.load_accounts()
    if not data["accounts"]:
        print("Nenhuma conta.")
    for uuid, acc in data["accounts"].items():
        mark = "*" if uuid == data.get("active") else " "
        print(f"{mark} {acc['name']}  ({uuid})")


def cmd_config(args):
    cfg = json.loads(paths.CONFIG_FILE.read_text()) if paths.CONFIG_FILE.exists() else {}
    if args.value is None:
        print(cfg.get(args.key, ""))
        return
    cfg[args.key] = args.value
    paths.CONFIG_FILE.parent.mkdir(parents=True, exist_ok=True)
    paths.CONFIG_FILE.write_text(json.dumps(cfg, indent=2))
    print(f"{args.key} salvo.")


def cmd_gui(args):
    from . import webui
    webui.main(["--classico"] if getattr(args, "classico", False) else [])


def main(argv=None):
    p = argparse.ArgumentParser(prog="brightlauncher", description=f"{NAME} {VERSION}")
    p.set_defaults(func=None)
    sub = p.add_subparsers()

    s = sub.add_parser("versions", help="lista versões do Minecraft")
    s.add_argument("--snapshots", action="store_true")
    s.add_argument("--old", action="store_true", help="inclui alpha/beta")
    s.add_argument("--limit", type=int, default=30)
    s.set_defaults(func=cmd_versions)

    s = sub.add_parser("loaders", help="lista versões do Fabric Loader para uma versão do jogo")
    s.add_argument("game_version")
    s.add_argument("--limit", type=int, default=10)
    s.set_defaults(func=cmd_loaders)

    s = sub.add_parser("create", help="cria uma instância")
    s.add_argument("name")
    s.add_argument("--version", help="versão do Minecraft (padrão: última release)")
    s.add_argument("--loader", choices=["fabric", "vanilla"], default="fabric")
    s.add_argument("--loader-version")
    s.add_argument("--memory", type=int, help="RAM máxima em MB")
    s.set_defaults(func=cmd_create)

    s = sub.add_parser("list", help="lista instâncias")
    s.set_defaults(func=cmd_list)

    s = sub.add_parser("install", help="baixa os arquivos de uma instância sem abrir o jogo")
    s.add_argument("name")
    s.add_argument("--verify", action="store_true", help="confere o SHA-1 de todos os arquivos")
    s.set_defaults(func=cmd_install)

    s = sub.add_parser("play", help="abre o jogo")
    s.add_argument("name")
    s.add_argument("--dry-run", action="store_true", help="só mostra o comando")
    s.set_defaults(func=cmd_play)

    s = sub.add_parser("login", help="entra com conta Microsoft")
    s.set_defaults(func=cmd_login)
    s = sub.add_parser("logout", help="remove a conta ativa")
    s.set_defaults(func=cmd_logout)
    s = sub.add_parser("accounts", help="lista contas")
    s.set_defaults(func=cmd_accounts)

    s = sub.add_parser("config", help="lê ou grava uma configuração (ex.: client_id)")
    s.add_argument("key")
    s.add_argument("value", nargs="?")
    s.set_defaults(func=cmd_config)

    s = sub.add_parser("gui", help="abre a interface gráfica")
    s.add_argument("--classico", action="store_true", help="usa a tela clássica (tkinter)")
    s.set_defaults(func=cmd_gui)

    args = p.parse_args(argv)
    if args.func is None:
        args.func = cmd_gui
    try:
        args.func(args)
    except (auth.AuthError, ValueError, RuntimeError) as e:
        print(f"Erro: {e}", file=sys.stderr)
        sys.exit(1)
    except OSError as e:
        print(f"Erro de rede ou disco: {e}", file=sys.stderr)
        sys.exit(1)
    except KeyboardInterrupt:
        sys.exit(130)


if __name__ == "__main__":
    main()
