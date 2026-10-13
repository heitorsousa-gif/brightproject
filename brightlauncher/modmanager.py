"""Área de mods e shaders: lê cada arquivo, descobre o que ele é e instala no lugar certo.

Tudo vai para o jogo do "Entre sem ter trabalho" (pasta run do projeto meu-mod):
mods em run/mods, shaders em run/shaderpacks e pacotes de textura em run/resourcepacks.
Nada é apagado: o que sai vai para run/removidos-pelo-cajucraft.

Cada problema encontrado vem em duas versões: "simples" (para quem só quer jogar) e
"tecnico" (para o modo avançado).
"""

import json
import re
import shutil
import time
import urllib.parse
import zipfile
from pathlib import Path
from typing import Iterable, List, Optional

from . import devtools, net

JAVA_VERSION = 25
# Dependências que o jogo de teste já tem: o próprio Minecraft, o Fabric Loader, o Java,
# o Fabric API (e os módulos dele) e o Meu Mod
_INCLUDED = {"minecraft", "fabricloader", "fabric-loader", "java", "fabric-api", "fabric", "meumod", "mixinextras"}
_FABRIC_MODULE = re.compile(r"^fabric-.*(-v\d+|-api-base)$")
_ARCHIVES = {".rar": "RAR", ".7z": "7-Zip", ".tar": "TAR", ".gz": "GZip"}
MODRINTH = "https://api.modrinth.com/v2"


# ---------------------------------------------------------------- pastas e versões

def game_dir() -> Path:
    return devtools.project_dir() / "run"


def folders() -> dict:
    run = game_dir()
    return {"mods": run / "mods", "shaders": run / "shaderpacks", "texturas": run / "resourcepacks",
            "removidos": run / "removidos-pelo-cajucraft", "logs": run / "logs"}


def _project_props() -> dict:
    props = {}
    try:
        for line in (devtools.project_dir() / "gradle.properties").read_text(encoding="utf-8").splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                k, v = line.split("=", 1)
                props[k.strip()] = v.strip()
    except (OSError, RuntimeError):
        pass
    return props


def game_version() -> str:
    return _project_props().get("minecraft_version", "26.3")


def loader_version() -> str:
    return _project_props().get("loader_version", "0.19.5")


def _parse(v: str):
    """'1.21.4-rc.1+build' -> ((1, 21, 4), ('rc', 1)). Pré-lançamento vem antes do lançamento."""
    v = str(v).strip().split("+", 1)[0]
    core, _, pre = v.partition("-")
    nums = tuple(int(n) for n in re.findall(r"\d+", core)) or (0,)
    return nums, tuple(int(p) if p.isdigit() else p for p in re.split(r"[.]", pre)) if pre else ()


def compare(a: str, b: str) -> int:
    (na, pa), (nb, pb) = _parse(a), _parse(b)
    size = max(len(na), len(nb))
    na, nb = na + (0,) * (size - len(na)), nb + (0,) * (size - len(nb))
    if na != nb:
        return -1 if na < nb else 1
    if pa == pb:
        return 0
    if not pa:
        return 1
    if not pb:
        return -1
    try:
        return -1 if pa < pb else 1
    except TypeError:
        return -1 if str(pa) < str(pb) else 1


def _bump(v: str, index: int) -> str:
    nums = list(_parse(v)[0]) + [0, 0]
    nums = nums[:index + 1]
    nums[index] += 1
    return ".".join(map(str, nums))


def _one(version: str, pred: str) -> bool:
    pred = pred.strip()
    if pred in ("", "*", "x", "X"):
        return True
    m = re.match(r"^(>=|<=|>|<|=|~|\^)?\s*(.+)$", pred)
    op, target = m.group(1) or "", m.group(2)
    if re.search(r"(^|\.)[xX*]($|\.)", target):  # 1.21.x
        prefix = [p for p in re.split(r"[.]", target) if p not in ("x", "X", "*")]
        mine = [str(n) for n in _parse(version)[0]]
        return mine[:len(prefix)] == prefix
    c = compare(version, target)
    if op == ">=":
        return c >= 0
    if op == "<=":
        return c <= 0
    if op == ">":
        return c > 0
    if op == "<":
        return c < 0
    if op == "~":   # mesma versão "maior.menor"
        return c >= 0 and compare(version, _bump(target, 1)) < 0
    if op == "^":   # mesma versão "maior"
        return c >= 0 and compare(version, _bump(target, 0)) < 0
    return c == 0


def satisfies(version: str, requirement) -> bool:
    """Confere uma versão contra o formato do fabric.mod.json ('>=1.21 <1.22', '~26.3', lista = qualquer uma)."""
    if isinstance(requirement, list):
        return any(satisfies(version, r) for r in requirement) if requirement else True
    return all(_one(version, p) for p in str(requirement).split())


def _readable(requirement) -> str:
    """'~1.20.1' -> '1.20.1'; '>=1.21 <1.22' -> '1.21'; lista -> '1.20 ou 1.21'."""
    reqs = requirement if isinstance(requirement, list) else [requirement]
    out = []
    for r in reqs:
        m = re.search(r"\d+(\.\d+)*(\.[xX*])?", str(r))
        out.append(m.group(0) if m else str(r))
    return " ou ".join(dict.fromkeys(out))


def _included(dep: str) -> bool:
    return dep in _INCLUDED or bool(_FABRIC_MODULE.match(dep))


# ---------------------------------------------------------------- análise de um arquivo

def _problem(nivel: str, simples: str, tecnico: str = "") -> dict:
    return {"nivel": nivel, "simples": simples, "tecnico": tecnico}


def _loads_lenient(text: str) -> dict:
    try:
        return json.loads(text, strict=False)
    except ValueError:
        # alguns mods têm comentários ou vírgula sobrando no fabric.mod.json
        text = re.sub(r"(?m)^\s*//.*$", "", text)
        text = re.sub(r",(\s*[}\]])", r"\1", text)
        return json.loads(text, strict=False)


def _single_top(names: List[str]) -> Optional[str]:
    tops = {n.split("/", 1)[0] for n in names if n.strip("/")}
    return next(iter(tops)) if len(tops) == 1 and any("/" in n for n in names) else None


def analyze(path: Path, deep: bool = True) -> dict:
    """Descobre o que é o arquivo (mod, shader ou pacote de textura) e o que pode dar errado.

    deep confere o CRC de todo o arquivo (feito ao instalar; ao só listar, pula para ficar leve).
    """
    path = Path(path)
    item = {"arquivo": path.name, "caminho": str(path), "tipo": "desconhecido", "id": None, "nome": path.stem,
            "versao": "", "deps": {}, "quebra": {}, "provides": [], "problemas": [], "prefixo": None}
    probs = item["problemas"]
    ext = path.suffix.lower()

    if path.is_dir():
        if (path / "shaders").is_dir():
            item["tipo"] = "shader"
        elif (path / "pack.mcmeta").is_file():
            item["tipo"] = "textura"
        else:
            probs.append(_problem("erro", "Essa pasta não é um shader nem um pacote de textura.",
                                  f"{path}: sem a pasta 'shaders' nem o arquivo 'pack.mcmeta' na raiz"))
        return item
    if ext in _ARCHIVES:
        probs.append(_problem("erro", f"Esse arquivo está compactado em {_ARCHIVES[ext]}. Extraia ele primeiro "
                                      f"e adicione o .jar ou .zip que estiver dentro.", f"extensão {ext} não suportada"))
        return item
    if ext in (".exe", ".msi", ".bat", ".cmd", ".scr"):
        probs.append(_problem("erro", "Isso é um programa, não um mod. Mods são arquivos .jar e shaders são .zip. "
                                      "Cuidado: programas baixados de sites de mods podem ser vírus.",
                              f"extensão {ext} recusada"))
        return item
    try:
        zf = zipfile.ZipFile(path)
    except (zipfile.BadZipFile, OSError) as e:
        probs.append(_problem("erro", "Não consegui abrir esse arquivo. Ele pode estar corrompido (o download pode "
                                      "ter sido interrompido) ou não ser um mod. Tente baixar de novo.",
                              f"{type(e).__name__}: {e}"))
        return item
    with zf:
        names = zf.namelist()
        bad = zf.testzip() if deep and path.stat().st_size < 64 * 1024 * 1024 else None
        if bad:
            probs.append(_problem("erro", "O arquivo está corrompido. Baixe de novo.",
                                  f"CRC inválido em {bad}"))
            return item
        if "fabric.mod.json" in names:
            _analyze_fabric(zf, item)
        elif "quilt.mod.json" in names:
            item["tipo"] = "mod"
            probs.append(_problem("erro", "Esse mod é feito para o Quilt, e o CajuCraft usa Fabric. Procure a "
                                          "versão Fabric do mod.", "quilt.mod.json sem fabric.mod.json"))
        elif "META-INF/neoforge.mods.toml" in names:
            item["tipo"] = "mod"
            probs.append(_problem("erro", "Esse mod é para NeoForge, e o CajuCraft usa Fabric. Procure a versão "
                                          "Fabric do mod (no Modrinth dá para filtrar por \"Fabric\").",
                                  "META-INF/neoforge.mods.toml"))
        elif "META-INF/mods.toml" in names:
            item["tipo"] = "mod"
            probs.append(_problem("erro", "Esse mod é para Forge, e o CajuCraft usa Fabric. Procure a versão "
                                          "Fabric do mod (no Modrinth dá para filtrar por \"Fabric\").",
                                  "META-INF/mods.toml"))
        elif "mcmod.info" in names:
            item["tipo"] = "mod"
            probs.append(_problem("erro", "Esse é um mod antigo de Forge (Minecraft 1.12 ou mais velho). Ele não "
                                          "funciona no Minecraft 26.3.", "mcmod.info"))
        elif any(n.startswith("shaders/") for n in names):
            item["tipo"] = "shader"
        elif "pack.mcmeta" in names:
            item["tipo"] = "textura"
        else:
            top = _single_top(names)
            if top and any(n.startswith(f"{top}/shaders/") for n in names):
                item.update(tipo="shader", prefixo=top + "/")
                probs.append(_problem("info", "O shader estava dentro de uma pasta a mais. O CajuCraft arrumou isso "
                                              "sozinho.", f"conteúdo dentro de '{top}/', reempacotado sem a pasta"))
            elif top and f"{top}/pack.mcmeta" in names:
                item.update(tipo="textura", prefixo=top + "/")
                probs.append(_problem("info", "O pacote de textura estava dentro de uma pasta a mais. O CajuCraft "
                                              "arrumou isso sozinho.", f"conteúdo dentro de '{top}/'"))
            elif ext == ".jar":
                probs.append(_problem("erro", "Esse .jar não é um mod de Minecraft (pode ser um programa Java, um "
                                              "instalador ou um mod muito antigo).",
                                      "sem fabric.mod.json, mods.toml ou mcmod.info"))
            else:
                probs.append(_problem("erro", "Não reconheci esse arquivo: ele não parece um mod, um shader nem um "
                                              "pacote de textura.", "zip sem shaders/, pack.mcmeta ou metadados de mod"))
    if item["tipo"] == "shader" and ext == ".jar":
        item["arquivo"] = path.stem + ".zip"
    return item


def _analyze_fabric(zf: zipfile.ZipFile, item: dict) -> None:
    probs = item["problemas"]
    item["tipo"] = "mod"
    try:
        meta = _loads_lenient(zf.read("fabric.mod.json").decode("utf-8-sig", "replace"))
    except ValueError as e:
        probs.append(_problem("erro", "As informações do mod estão com defeito, então o jogo não vai conseguir "
                                      "carregar ele. Baixe de novo ou procure outra versão.",
                              f"fabric.mod.json inválido: {e}"))
        return
    item["id"] = str(meta.get("id") or "")
    item["nome"] = str(meta.get("name") or item["id"] or item["nome"])
    item["versao"] = str(meta.get("version") or "")
    item["deps"] = meta.get("depends") or {}
    item["quebra"] = meta.get("breaks") or {}
    item["provides"] = [str(p) for p in (meta.get("provides") or [])]
    if not isinstance(item["deps"], dict):
        item["deps"] = {}
    if not isinstance(item["quebra"], dict):
        item["quebra"] = {}

    env = meta.get("environment", "*")
    if env == "server":
        probs.append(_problem("aviso", "Esse mod é só para servidor dedicado. No jogo do CajuCraft ele não faz nada.",
                              'environment = "server"'))
    mc = game_version()
    req = item["deps"].get("minecraft")
    if req is not None and not satisfies(mc, req):
        probs.append(_problem("erro", f"Esse mod é para o Minecraft {_readable(req)}, e o CajuCraft usa o {mc}. "
                                      f"Procure a versão do mod para o {mc}.",
                              f"depends.minecraft = {json.dumps(req)}; versão do jogo {mc}"))
    req = item["deps"].get("fabricloader")
    if req is not None and not satisfies(loader_version(), req):
        probs.append(_problem("erro", "Esse mod precisa de um Fabric Loader mais novo que o do CajuCraft. "
                                      "Tente uma versão um pouco mais antiga do mod.",
                              f"depends.fabricloader = {json.dumps(req)}; loader {loader_version()}"))
    req = item["deps"].get("java")
    if req is not None and not satisfies(str(JAVA_VERSION), req):
        probs.append(_problem("erro", f"Esse mod precisa de outra versão do Java (o jogo usa o Java {JAVA_VERSION}).",
                              f"depends.java = {json.dumps(req)}"))


def _present(items: List[dict]) -> dict:
    present = {}
    for i in items:
        present[i["id"]] = i
        for p in i["provides"]:
            present.setdefault(p, i)
    return present


def missing_deps(items: Iterable[dict]) -> dict:
    """{dependência: [mods que precisam dela]} para o que não está instalado nem vem com o jogo."""
    items = [i for i in items if i["tipo"] == "mod" and i["id"]]
    present = _present(items)
    out = {}
    for i in items:
        for dep in i["deps"]:
            if not _included(dep) and dep not in present:
                out.setdefault(dep, []).append(i["nome"])
    return out


def check_together(items: Iterable[dict]) -> None:
    """Confere dependências e conflitos entre os mods que vão ficar instalados juntos."""
    items = [i for i in items if i["tipo"] == "mod" and i["id"]]
    present = _present(items)
    for i in items:
        for dep, req in i["deps"].items():
            if _included(dep):
                continue
            other = present.get(dep)
            if other is None:
                i["problemas"].append(_problem(
                    "erro", f"Esse mod precisa de outro mod para funcionar: \"{dep}\". Não consegui baixar ele "
                            f"sozinho. Baixe a versão Fabric para o {game_version()} (no Modrinth ou CurseForge) e "
                            f"adicione aqui junto.",
                    f"depends.{dep} = {json.dumps(req)}; não instalado nem encontrado no Modrinth"))
            elif other["versao"] and not satisfies(other["versao"], req):
                i["problemas"].append(_problem(
                    "aviso", f"Esse mod precisa de outra versão do \"{other['nome']}\" (tem a {other['versao']}).",
                    f"depends.{dep} = {json.dumps(req)}; instalado {other['versao']}"))
        for dep, req in i["quebra"].items():
            other = present.get(dep)
            if other is not None and other is not i and satisfies(other["versao"] or "0", req):
                i["problemas"].append(_problem(
                    "erro", f"Esse mod não funciona junto com \"{other['nome']}\". Remova um dos dois.",
                    f"breaks.{dep} = {json.dumps(req)}; instalado {other['versao']}"))


def _blocking(item: dict) -> bool:
    return any(p["nivel"] == "erro" for p in item["problemas"])


# ---------------------------------------------------------------- instalação

def _unique(folder: Path, name: str) -> Path:
    target = folder / name
    if not target.exists():
        return target
    stem, suffix = Path(name).stem, Path(name).suffix
    return folder / f"{stem} {time.strftime('%Y-%m-%d %H-%M-%S')}{suffix}"


def _retire(path: Path) -> Path:
    removed = folders()["removidos"]
    removed.mkdir(parents=True, exist_ok=True)
    target = _unique(removed, path.name)
    shutil.move(str(path), str(target))
    return target


def _same_file(a: Path, b: Path) -> bool:
    return a.is_file() and b.is_file() and a.stat().st_size == b.stat().st_size and net.sha1_of(a) == net.sha1_of(b)


def _copy(item: dict, folder: Path) -> Path:
    src = Path(item["caminho"])
    folder.mkdir(parents=True, exist_ok=True)
    target = folder / item["arquivo"]
    if src.resolve() == target.resolve() or (not item["prefixo"] and _same_file(src, target)):
        return target
    if target.exists():
        _retire(target)
    if src.is_dir():
        shutil.copytree(src, target)
    elif item["prefixo"]:  # tira a pasta a mais de dentro do zip
        with zipfile.ZipFile(src) as zin, zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as zout:
            for info in zin.infolist():
                if info.filename.startswith(item["prefixo"]) and info.filename != item["prefixo"]:
                    zout.writestr(info.filename[len(item["prefixo"]):], zin.read(info.filename))
    else:
        shutil.copy2(src, target)
    return target


def installed_mods() -> List[dict]:
    folder = folders()["mods"]
    return [analyze(p, deep=False) for p in sorted(folder.glob("*.jar"))] if folder.exists() else []


def expand(paths: Iterable[str]) -> List[Path]:
    """Arquivos escolhidos; uma pasta comum vira a lista de mods e shaders que estão dentro dela."""
    out = []
    for raw in paths:
        p = Path(raw)
        if p.is_dir() and not (p / "shaders").is_dir() and not (p / "pack.mcmeta").is_file():
            for child in sorted(p.iterdir()):
                if child.suffix.lower() in (".jar", ".zip", *_ARCHIVES) or (child / "shaders").is_dir():
                    out.append(child)
        elif p.exists():
            out.append(p)
    return out


def _download_dir() -> Path:
    return game_dir() / "downloads-cajucraft"


def _modrinth_search(mod_id: str) -> List[str]:
    """Projetos do Modrinth com versão para o jogo cujo nome parece com o id do mod."""
    termo = re.sub(r"[_-]+", " ", re.sub(r"_?v\d+$", "", mod_id)).strip()
    facets = json.dumps([["project_type:mod"], [f"versions:{game_version()}"], ["categories:fabric"]])
    try:
        hits = net.get_json(f"{MODRINTH}/search?limit=5&query={urllib.parse.quote(termo)}"
                            f"&facets={urllib.parse.quote(facets)}").get("hits", [])
    except (OSError, ValueError):
        return []
    return [h["project_id"] for h in hits]


def _modrinth_file(project: str) -> Optional[Path]:
    """Baixa a versão Fabric mais nova de um projeto do Modrinth para o jogo (None se não existir)."""
    try:
        version = _modrinth_version(project)
    except (OSError, ValueError, RuntimeError):
        return None
    files = version.get("files") or []
    file = next((f for f in files if f.get("primary")), files[0] if files else None)
    if not file or not file["filename"].endswith(".jar"):
        return None
    target = _download_dir() / file["filename"]
    net.fetch(net.Download(file["url"], target, file.get("hashes", {}).get("sha1")))
    return target


def install(paths: Iterable[str], fetch_missing: bool = True) -> dict:
    """Instala o que der e explica o que não deu.

    Mods que faltam para outro mod funcionar são baixados do Modrinth. Shader novo já fica ligado e,
    se o Iris não estiver instalado, ele (e o Sodium) é baixado junto.
    """
    dirs = folders()
    new = [analyze(p) for p in expand(paths)]
    current = {i["id"]: i for i in installed_mods() if i["id"]}
    for item in new:
        if item["tipo"] != "mod" or not item["id"]:
            continue
        if item["id"] == "fabric-api":
            item["problemas"].append(_problem("info", "O Fabric API já vem no CajuCraft, não precisa instalar.",
                                              "fabric-api já está no classpath do runClient"))
            item["pular"] = True
        elif item["id"] == "meumod":
            item["problemas"].append(_problem("info", "Esse é o seu próprio mod, que já abre junto com o jogo.",
                                              "meumod já é carregado pelo Loom"))
            item["pular"] = True
    new_ids = {n["id"] for n in new if n["id"]}
    staying = [i for i in current.values() if i["id"] not in new_ids]

    def candidates():
        return staying + [i for i in new if not i.get("pular") and not _blocking(i)]

    tried = set()
    for _ in range(4):  # dependências das dependências
        missing = {d: who for d, who in missing_deps(candidates()).items() if d not in tried}
        if not fetch_missing or not missing:
            break
        for dep, who in missing.items():
            tried.add(dep)
            extra = None
            for projeto in [dep] + _modrinth_search(dep):   # pelo nome exato e, se não der, procurando
                path = _modrinth_file(projeto)
                if path is None:
                    continue
                achado = analyze(path)
                if achado["id"] == dep or dep in achado["provides"]:
                    extra = achado
                    break
                path.unlink(missing_ok=True)   # o projeto com esse nome é outra coisa
            if extra is None:
                continue
            extra["problemas"].append(_problem(
                "info", f"Baixado sozinho do Modrinth porque {' e '.join(who)} precisa dele.",
                f"dependência {dep} resolvida pelo projeto {dep} do Modrinth"))
            new.append(extra)
    check_together(candidates())

    shader_installed = None
    for item in new:
        if item.get("pular") or _blocking(item):
            item["instalado"] = False
            continue
        if item["tipo"] == "mod":
            old = current.get(item["id"])
            if old and old["arquivo"] != item["arquivo"]:
                moved = _retire(Path(old["caminho"]))
                item["problemas"].append(_problem(
                    "info", f"Substituiu a versão {old['versao'] or 'anterior'} desse mod.",
                    f"{old['arquivo']} movido para {moved}"))
            _copy(item, dirs["mods"])
        elif item["tipo"] == "shader":
            _copy(item, dirs["shaders"])
            shader_installed = item
        elif item["tipo"] == "textura":
            _copy(item, dirs["texturas"])
            enable_texture(item["arquivo"], True)
        item["instalado"] = True
    shutil.rmtree(_download_dir(), ignore_errors=True)
    if shader_installed:
        set_shader(shader_installed["arquivo"])
        shader_installed["problemas"].append(_problem("info", "Shader ligado. Ele aparece na próxima vez que o jogo "
                                                              "abrir.", "iris.properties: shaderPack atualizado"))
        if fetch_missing and not status_mods_have("iris"):
            try:
                got = install_iris()["baixados"]
                shader_installed["problemas"].append(_problem(
                    "info", "Instalei também o Iris e o Sodium, que fazem os shaders funcionarem.",
                    "baixados do Modrinth: " + ", ".join(got)))
            except (OSError, ValueError, RuntimeError, StopIteration) as e:
                shader_installed["problemas"].append(_problem(
                    "aviso", "Shaders precisam do mod Iris, e não consegui baixar ele agora. Clique em "
                             "\"Instalar Iris\" quando estiver com internet.", f"{type(e).__name__}: {e}"))
    return {"itens": [_public(i) for i in new], "estado": status()}


def status_mods_have(mod_id: str) -> bool:
    return any(i["id"] in (mod_id, "oculus" if mod_id == "iris" else mod_id) for i in installed_mods())


def _public(item: dict) -> dict:
    return {k: item.get(k) for k in ("arquivo", "tipo", "id", "nome", "versao", "problemas", "instalado")}


def remove(kind: str, name: str) -> dict:
    folder = folders()[{"mod": "mods", "shader": "shaders", "textura": "texturas"}[kind]]
    target = folder / Path(name).name
    if target.exists():
        if kind == "shader" and active_shader() == target.name:
            set_shader(None)
        if kind == "textura":
            enable_texture(target.name, False)
        _retire(target)
    return status()


# ---------------------------------------------------------------- shaders (Iris) e texturas

def _iris_file() -> Path:
    return game_dir() / "config" / "iris.properties"


def _read_props(path: Path) -> List[str]:
    try:
        return path.read_text(encoding="utf-8").splitlines()
    except OSError:
        return []


def active_shader() -> Optional[str]:
    props = dict(line.split("=", 1) for line in _read_props(_iris_file()) if "=" in line and not line.startswith("#"))
    if props.get("enableShaders", "true").strip() == "false":
        return None
    return props.get("shaderPack", "").strip() or None


def set_shader(name: Optional[str]) -> dict:
    """Liga um shader (ou desliga todos com None) no arquivo de configuração do Iris."""
    lines = [line for line in _read_props(_iris_file())
             if not line.startswith(("shaderPack=", "enableShaders="))]
    lines += [f"shaderPack={name or ''}", f"enableShaders={'true' if name else 'false'}"]
    _iris_file().parent.mkdir(parents=True, exist_ok=True)
    _iris_file().write_text("\n".join(lines) + "\n", encoding="utf-8")
    return status()


def _options() -> Path:
    return game_dir() / "options.txt"


def enabled_textures() -> List[str]:
    for line in _read_props(_options()):
        if line.startswith("resourcePacks:"):
            try:
                return [p[5:] for p in json.loads(line.split(":", 1)[1]) if p.startswith("file/")]
            except ValueError:
                return []
    return []


def enable_texture(name: str, on: bool) -> dict:
    """Liga ou desliga um pacote de textura no options.txt (vale na próxima vez que o jogo abrir)."""
    lines = _read_props(_options())
    packs = ["vanilla"]
    idx = None
    for n, line in enumerate(lines):
        if line.startswith("resourcePacks:"):
            idx = n
            try:
                packs = json.loads(line.split(":", 1)[1])
            except ValueError:
                pass
    entry = f"file/{name}"
    packs = [p for p in packs if p != entry] + ([entry] if on else [])
    new = "resourcePacks:" + json.dumps(packs)
    if idx is None:
        lines.append(new)
    else:
        lines[idx] = new
    _options().parent.mkdir(parents=True, exist_ok=True)
    _options().write_text("\n".join(lines) + "\n", encoding="utf-8")
    return status()


def _modrinth_version(project: str) -> dict:
    query = urllib.parse.urlencode({"loaders": '["fabric"]', "game_versions": json.dumps([game_version()])})
    versions = net.get_json(f"{MODRINTH}/project/{urllib.parse.quote(project)}/version?{query}")
    if not versions:
        raise RuntimeError(f"O {project} ainda não tem versão para o Minecraft {game_version()}.")
    stable = [v for v in versions if v.get("version_type") == "release"]
    return (stable or versions)[0]


def install_iris() -> dict:
    """Baixa o Iris e o Sodium (o Iris precisa dele) do Modrinth, conferindo o SHA-1."""
    folder = folders()["mods"]
    have = {i["id"] for i in installed_mods()}
    done = []
    for project in ("sodium", "iris"):
        if project in have:
            continue
        version = _modrinth_version(project)
        files = version["files"]
        file = next((f for f in files if f.get("primary")), files[0])
        net.fetch(net.Download(file["url"], folder / file["filename"], file.get("hashes", {}).get("sha1")))
        done.append(f"{project} {version['version_number']}")
    return {"baixados": done, "estado": status()}


# ---------------------------------------------------------------- estado e erros do último jogo

def status() -> dict:
    dirs = folders()
    mods = installed_mods()
    check_together(mods)
    shaders = sorted(p.name for p in dirs["shaders"].iterdir()
                     if p.suffix.lower() == ".zip" or (p / "shaders").is_dir()) if dirs["shaders"].exists() else []
    textures = sorted(p.name for p in dirs["texturas"].iterdir()
                      if p.suffix.lower() == ".zip" or (p / "pack.mcmeta").is_file()) if dirs["texturas"].exists() else []
    ids = {m["id"] for m in mods}
    on = set(enabled_textures())
    return {
        "mods": [_public(m) for m in mods],
        "shaders": shaders, "shader_ativo": active_shader(),
        "texturas": [{"nome": t, "ativo": t in on} for t in textures],
        "iris": "iris" in ids or "oculus" in ids, "sodium": "sodium" in ids,
        "versao_jogo": game_version(),
        "pastas": {k: str(v) for k, v in dirs.items()},
        "ultimo_erro": last_game_errors(),
    }


_LOG_PATTERNS = [
    (re.compile(r"Incompatible mods? found|incompatible mod set", re.I),
     "O jogo não abriu porque algum mod não combina com os outros (falta um mod, ou a versão está errada)."),
    (re.compile(r"Mixin apply (for mod (\S+) )?failed|MixinApplyError|InvalidMixinException", re.I),
     "Um mod tentou mexer numa parte do jogo que não existe nessa versão. Ele provavelmente é de outra versão "
     "do Minecraft."),
    (re.compile(r"Could not execute entrypoint stage .* provided by '([^']+)'", re.I),
     "Um mod deu erro ao iniciar. Tente atualizar ou remover ele."),
    (re.compile(r"Duplicate mod|duplicate .*mod id", re.I),
     "Tem o mesmo mod instalado duas vezes. Remova uma das cópias."),
    (re.compile(r"java\.lang\.OutOfMemoryError", re.I),
     "O jogo ficou sem memória. Use menos mods ou um shader mais leve."),
]


def last_game_errors() -> Optional[dict]:
    """Procura no log da última vez que o jogo abriu erros causados por mods ou shaders."""
    log = folders()["logs"] / "latest.log"
    try:
        lines = log.read_text(encoding="utf-8", errors="replace").splitlines()
    except OSError:
        return None
    for n, line in enumerate(lines):
        for pattern, simple in _LOG_PATTERNS:
            if pattern.search(line):
                detail = [line.strip()] + [x.rstrip() for x in lines[n + 1:n + 30]
                                           if (x.startswith(("\t", " ")) or x.strip().startswith("-"))
                                           and not x.strip().startswith(("at ", "..."))]
                block = "\n".join(detail)
                return {"simples": _explain(block) or simple, "tecnico": "\n".join(detail[:16]), "arquivo": str(log),
                        "quando": time.strftime("%d/%m %H:%M", time.localtime(log.stat().st_mtime)),
                        "mtime": log.stat().st_mtime}
    return None


def _explain(block: str) -> str:
    """Transforma a mensagem do Fabric Loader numa frase com o nome do mod culpado."""
    parts = []
    wrong_mc = set(re.findall(r"Mod '([^']+)' \([^)]*\) [^\n]*of 'Minecraft' \(minecraft\)", block))
    for name in dict.fromkeys(re.findall(r"Replace mod '([^']+)'", block)):
        if name in wrong_mc:
            parts.append(f"O mod \"{name}\" é de outra versão do Minecraft. Remova ele ou troque pela versão "
                         f"{game_version()}.")
        else:
            parts.append(f"O mod \"{name}\" está numa versão que não combina com os outros. Troque por outra versão.")
    for name in dict.fromkeys(re.findall(r"Install '([^']+)'", block)):
        parts.append(f"Falta instalar o mod \"{name}\".")
    for name in dict.fromkeys(re.findall(r"Remove mod '([^']+)'", block)):
        parts.append(f"Remova o mod \"{name}\".")
    m = re.search(r"Mixin apply for mod (\S+) failed", block)
    if m:
        parts.append(f"O mod \"{m.group(1)}\" é de outra versão do Minecraft e quebrou ao abrir. Remova ele.")
    m = re.search(r"provided by '([^']+)'", block)
    if m:
        parts.append(f"O mod \"{m.group(1)}\" deu erro ao iniciar. Tente atualizar ou remover ele.")
    return " ".join(parts)
