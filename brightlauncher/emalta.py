"""Mods em alta da semana (no lugar das notícias da tela inicial).

Fontes:
  - Modrinth (api.modrinth.com, aberta): mods atualizados nos últimos 7 dias, sem bibliotecas.
  - CurseForge: a API oficial exige chave. Coloque a sua em config.json como "curseforge_chave"
    (crie em console.curseforge.com) e os mods populares de lá entram junto.

"Em alta" de verdade é quanto cada mod cresceu em downloads na semana. Como os sites não dão esse
número pronto, o launcher guarda uma foto dos downloads por dia (em_alta.json) e compara com a
de 7 dias atrás. Enquanto não tem uma semana de histórico, usa o que tiver (desde ontem, por
exemplo) e, no primeiro uso, ordena pelos mais baixados entre os atualizados na semana.
"""

import json
import time
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from typing import List, Optional

from . import net, paths

MODRINTH = "https://api.modrinth.com/v2"
CURSEFORGE = "https://api.curseforge.com/v1"
HISTORICO = paths.HOME / "em_alta.json"
JOGO = ("26.3", "fabric")

# categorias do Modrinth em português (as de loader ficam de fora)
_CATEGORIAS = {
    "adventure": "Aventura", "decoration": "Decoração", "optimization": "Desempenho", "utility": "Utilidade",
    "game-mechanics": "Mecânicas", "storage": "Armazenamento", "magic": "Magia", "technology": "Tecnologia",
    "worldgen": "Mundo", "mobs": "Criaturas", "food": "Comida", "equipment": "Equipamentos",
    "transportation": "Transporte", "social": "Social", "economy": "Economia", "minigame": "Minigame",
    "management": "Gerenciamento", "cursed": "Bizarro", "library": "Biblioteca",
}
_LOADERS = {"fabric", "forge", "neoforge", "quilt", "babric", "rift", "liteloader", "modloader", "bukkit",
            "bungeecord", "paper", "purpur", "spigot", "sponge", "velocity", "waterfall", "folia", "datapack",
            "legacy-fabric", "ornithe", "nilloader", "java-agent"}


def _config() -> dict:
    try:
        return json.loads(paths.CONFIG_FILE.read_text())
    except (OSError, ValueError):
        return {}


def _categoria(cats: List[str]) -> str:
    for c in cats:
        if c not in _LOADERS:
            return _CATEGORIAS.get(c, c.replace("-", " ").title())
    return "Mod"


# ---------------------------------------------------------------- Modrinth

def _modrinth(limite: int) -> List[dict]:
    semana = (datetime.now(timezone.utc) - timedelta(days=7)).strftime("%Y-%m-%dT%H:%M:%SZ")
    facets = json.dumps([["project_type:mod"], ["categories!=library"], [f"date_modified>{semana}"]])
    url = f"{MODRINTH}/search?limit={limite}&index=downloads&facets={urllib.parse.quote(facets)}"
    out = []
    for h in net.get_json(url).get("hits", []):
        galeria = h.get("featured_gallery") or (h.get("gallery") or [None])[0]
        out.append({
            "id": "mr:" + h["project_id"], "fonte": "Modrinth", "titulo": h.get("title") or h.get("slug"),
            "resumo": h.get("description") or "", "autor": h.get("author") or "",
            "link": f"https://modrinth.com/mod/{h.get('slug') or h['project_id']}",
            "imagem": galeria or h.get("icon_url"), "icone": h.get("icon_url"),
            "categoria": _categoria(h.get("display_categories") or h.get("categories") or []),
            "downloads": int(h.get("downloads") or 0),
            "compativel": JOGO[0] in (h.get("versions") or []) and JOGO[1] in (h.get("categories") or []),
            "projeto": h["project_id"],
        })
    return out


def modrinth_arquivo(projeto: str) -> Optional[dict]:
    """Versão Fabric 26.3 mais nova de um projeto: {url, nome, sha1, deps} (None se não tiver).

    deps são os projetos que o autor marcou como obrigatórios para essa versão.
    """
    query = urllib.parse.urlencode({"loaders": json.dumps([JOGO[1]]), "game_versions": json.dumps([JOGO[0]])})
    versoes = net.get_json(f"{MODRINTH}/project/{urllib.parse.quote(projeto)}/version?{query}")
    if not versoes:
        return None
    estaveis = [v for v in versoes if v.get("version_type") == "release"]
    versao = (estaveis or versoes)[0]
    arquivos = versao.get("files") or []
    f = next((f for f in arquivos if f.get("primary")), arquivos[0] if arquivos else None)
    if not f:
        return None
    deps = [d["project_id"] for d in versao.get("dependencies") or []
            if d.get("dependency_type") == "required" and d.get("project_id")]
    return {"url": f["url"], "nome": f["filename"], "sha1": (f.get("hashes") or {}).get("sha1"), "deps": deps}


def modrinth_com_dependencias(projeto: str, limite: int = 12) -> List[dict]:
    """O arquivo do mod e os das dependências obrigatórias (e das dependências delas)."""
    vistos, fila, out = set(), [projeto], []
    while fila and len(out) < limite:
        p = fila.pop(0)
        if p in vistos:
            continue
        vistos.add(p)
        arq = modrinth_arquivo(p)
        if arq is None:
            if p == projeto:
                return []
            continue
        out.append(arq)
        fila += [d for d in arq["deps"] if d not in vistos and d != "P7dR8mSH"]   # Fabric API já vem no jogo
    return out


# ---------------------------------------------------------------- CurseForge (com chave)

def _curseforge(limite: int, chave: str) -> List[dict]:
    headers = {"x-api-key": chave, "Accept": "application/json"}
    # sortField 2 = popularidade (downloads recentes), classId 6 = mods
    url = f"{CURSEFORGE}/mods/search?gameId=432&classId=6&sortField=2&sortOrder=desc&pageSize={limite}"
    out = []
    for m in net.get_json(url, headers=headers).get("data", []):
        cats = [c.get("name", "") for c in m.get("categories") or []]
        if any(c.lower() in ("library", "api and library") for c in cats):
            continue
        shots = m.get("screenshots") or []
        logo = m.get("logo") or {}
        compat = [f for f in m.get("latestFilesIndexes") or []
                  if f.get("gameVersion") == JOGO[0] and f.get("modLoader") == 4]   # 4 = Fabric
        out.append({
            "id": f"cf:{m['id']}", "fonte": "CurseForge", "titulo": m.get("name"), "resumo": m.get("summary") or "",
            "autor": ((m.get("authors") or [{}])[0]).get("name", ""),
            "link": (m.get("links") or {}).get("websiteUrl") or f"https://www.curseforge.com/minecraft/mc-mods/{m.get('slug')}",
            "imagem": (shots[0].get("url") if shots else None) or logo.get("url"), "icone": logo.get("thumbnailUrl"),
            "categoria": cats[0] if cats else "Mod", "downloads": int(m.get("downloadCount") or 0),
            "compativel": bool(compat), "projeto": m["id"], "arquivo": compat[0]["fileId"] if compat else None,
        })
    return out


def curseforge_arquivo(projeto: int, arquivo: int) -> Optional[dict]:
    chave = _config().get("curseforge_chave")
    if not chave:
        return None
    headers = {"x-api-key": chave, "Accept": "application/json"}
    info = net.get_json(f"{CURSEFORGE}/mods/{projeto}/files/{arquivo}", headers=headers).get("data") or {}
    url = info.get("downloadUrl")   # alguns autores não deixam baixar fora do site
    if not url:
        return None
    sha1 = next((h.get("value") for h in info.get("hashes") or [] if h.get("algo") == 1), None)
    return {"url": url, "nome": info.get("fileName") or f"{projeto}.jar", "sha1": sha1}


# ---------------------------------------------------------------- ranking da semana

def _carrega_historico() -> dict:
    try:
        return json.loads(HISTORICO.read_text())
    except (OSError, ValueError):
        return {}


def _salva_historico(hist: dict, mods: List[dict]) -> None:
    hoje = time.strftime("%Y-%m-%d")
    dia = hist.setdefault(hoje, {})
    for m in mods:
        dia[m["id"]] = m["downloads"]
    for velho in sorted(hist)[:-15]:   # guarda só as últimas duas semanas
        del hist[velho]
    try:
        HISTORICO.parent.mkdir(parents=True, exist_ok=True)
        HISTORICO.write_text(json.dumps(hist))
    except OSError:
        pass


def _ganho(hist: dict, mod: dict):
    """(downloads ganhos, dias medidos) usando a foto mais antiga de até 7 dias atrás."""
    hoje = datetime.now().date()
    for dia in sorted(hist):
        idade = (hoje - datetime.strptime(dia, "%Y-%m-%d").date()).days
        if 1 <= idade <= 8 and mod["id"] in hist[dia]:
            return mod["downloads"] - hist[dia][mod["id"]], idade
    return None, 0


def em_alta(limite: int = 30) -> dict:
    """Lista dos mods em alta e de onde veio cada coisa (para a tela explicar se algo falhou)."""
    chave = _config().get("curseforge_chave")
    fontes = {"Modrinth": lambda: _modrinth(100)}
    if chave:
        fontes["CurseForge"] = lambda: _curseforge(50, chave)
    resultado, avisos = [], []
    with ThreadPoolExecutor(len(fontes)) as pool:
        tarefas = {nome: pool.submit(fn) for nome, fn in fontes.items()}
        for nome, tarefa in tarefas.items():
            try:
                resultado += tarefa.result()
            except (OSError, ValueError, KeyError) as e:
                avisos.append(f"{nome} não respondeu ({type(e).__name__})")
    if not chave:
        avisos.append("CurseForge precisa de chave (veja o README)")
    hist = _carrega_historico()
    medidos = 0
    for m in resultado:
        m["ganho"], m["dias"] = _ganho(hist, m)
        medidos = max(medidos, m["dias"])
    if resultado:
        _salva_historico(hist, resultado)
    if medidos:
        # por semana (ou proporcional, se ainda não tem 7 dias de histórico)
        resultado.sort(key=lambda m: -((m["ganho"] or 0) * 7 / max(m["dias"], 1)))
        criterio = "semana" if medidos >= 6 else f"últimos {medidos} dia{'s' if medidos > 1 else ''}"
    else:
        resultado.sort(key=lambda m: -m["downloads"])
        criterio = "mais baixados entre os atualizados nesta semana"
    return {"mods": resultado[:limite], "criterio": criterio, "avisos": avisos}
