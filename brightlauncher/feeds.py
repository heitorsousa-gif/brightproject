"""Notícias (Piauí, tecnologia e jogos, por RSS) e temperatura das cidades mostradas no launcher."""

import email.utils
import html
import json
import re
import time
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import List, Optional, Tuple

from . import net, paths

# cidades com cartão fixo de clima (além do lugar mais quente do Brasil, que vem sempre primeiro)
CITIES = []
HOTTEST_LABEL = "Mais quente do Brasil"

CATEGORIES = ["Piauí", "Tecnologia", "Jogos"]

# (nome, endereço do RSS, categoria, filtro opcional no link da matéria)
FEEDS = [
    ("g1 Piauí", "https://g1.globo.com/rss/g1/pi/piaui/", "Piauí", None),
    ("Portal O Dia", "https://portalodia.com/rss", "Piauí", r"/noticias/(piaui|teresina)/"),
    ("Tecnoblog", "https://tecnoblog.net/feed/", "Tecnologia", None),
    ("Canaltech", "https://canaltech.com.br/rss/", "Tecnologia", None),
    ("TecMundo", "https://rss.tecmundo.com.br/feed", "Tecnologia", None),
    ("IGN Brasil", "https://br.ign.com/feed.xml", "Jogos", None),
    ("Eurogamer PT", "https://www.eurogamer.pt/feed", "Jogos", None),
    ("GameBlast", "https://www.gameblast.com.br/feeds/posts/default?alt=rss", "Jogos", None),
    ("Minecraft.net", "https://www.minecraft.net/en-us/feeds/community-content/rss", "Jogos", None),
]

# Códigos de tempo do Open-Meteo (WMO) e símbolos do met.no em português
_WMO = {0: "Céu limpo", 1: "Poucas nuvens", 2: "Parcialmente nublado", 3: "Nublado", 45: "Neblina",
        48: "Neblina", 51: "Garoa", 53: "Garoa", 55: "Garoa", 61: "Chuva fraca", 63: "Chuva", 65: "Chuva forte",
        80: "Pancadas de chuva", 81: "Pancadas de chuva", 82: "Temporal", 95: "Trovoadas", 96: "Trovoadas",
        99: "Trovoadas"}
_METNO = {"clearsky": "Céu limpo", "fair": "Poucas nuvens", "partlycloudy": "Parcialmente nublado",
          "cloudy": "Nublado", "fog": "Neblina", "lightrain": "Chuva fraca", "rain": "Chuva",
          "heavyrain": "Chuva forte", "lightrainshowers": "Pancadas de chuva", "rainshowers": "Pancadas de chuva",
          "heavyrainshowers": "Temporal", "thunder": "Trovoadas"}


@dataclass
class Weather:
    city: str
    temp: Optional[float]
    text: str
    label: str = ""   # título do cartão ("Mais quente do Brasil"); vazio = nome da cidade


@dataclass
class News:
    source: str
    title: str
    link: str
    date: datetime
    image: Optional[str] = None
    category: str = "Jogos"
    summary: str = ""


# Propagandas e posts que não são notícia: ofertas de afiliados, descontos e galerias de fotos
_AD_CATEGORIES = {"affiliation", "afiliados", "descontos", "ofertas", "oferta", "promoções", "promocao",
                  "promoção", "patrocinado", "publieditorial", "sponsored", "deals", "slideshow",
                  "guia de compras", "achados"}
_AD_TITLE = re.compile(r"mercado livre|mega oferta|prime day|black friday|cupom|desconto|promoç|"
                       r"fica (mais|muito mais) barat|despenca|baixa de preço|menor preço|em oferta|"
                       r"\bofertas\b|custo-benefício|valem a pena|ganhar dinheiro com|"
                       r"\bpor (apenas |só )?r\$ ?\d|\bpatrocinad", re.I)

_NS = {"media": "http://search.yahoo.com/mrss/", "content": "http://purl.org/rss/1.0/modules/content/"}
_IMG = re.compile(r'<img[^>]+src="([^"]+)"', re.I)
_TAGS = re.compile(r"<[^>]+>")
_OG_IMAGE = re.compile(r'<meta[^>]+(?:property|name)="og:image"[^>]+content="([^"]+)"'
                       r'|<meta[^>]+content="([^"]+)"[^>]+(?:property|name)="og:image"', re.I)


def is_ad(title: str, categories: List[str]) -> bool:
    if any((c or "").strip().lower() in _AD_CATEGORIES for c in categories):
        return True
    return bool(_AD_TITLE.search(title))


def _image(item) -> Optional[str]:
    enc = item.find("enclosure")
    if enc is not None and enc.get("type", "").startswith("image") and enc.get("url"):
        return enc.get("url")
    for tag in ("media:content", "media:thumbnail"):
        el = item.find(tag, _NS)
        if el is not None and el.get("url"):
            url = el.get("url")
            return re.sub(r"/s72-(w\d+-h\d+-c)/", r"/\1/", url)  # Blogger: pega a versão maior
    for text in (item.findtext("content:encoded", namespaces=_NS), item.findtext("description")):
        m = _IMG.search(text or "")
        if m:
            return m.group(1)
    return None


def _summary(item) -> str:
    """Linha fina da matéria (subtítulo do g1 ou começo da descrição, sem HTML)."""
    text = item.findtext("{http://www.w3.org/2005/Atom}subtitle") or item.findtext("description") or ""
    text = " ".join(html.unescape(_TAGS.sub(" ", text)).split())
    text = re.sub(r"^(Foto|Imagem|Reprodução)[^.]{0,80}?\.com\s+", "", text)
    if len(text) > 220:
        text = text[:220].rsplit(" ", 1)[0] + "…"
    return text


def _get(url: str, timeout: int = 10) -> bytes:
    req = net._request(url, headers={"User-Agent": f"{net.USER_AGENT} (github.com/heitorsousa-gif/brightproject)"})
    with net.urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def _weather_open_meteo(lat: float, lon: float) -> Tuple[float, str]:
    data = json.loads(_get(f"https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}"
                           f"&current=temperature_2m,weather_code", timeout=6))
    cur = data["current"]
    return cur["temperature_2m"], _WMO.get(int(cur["weather_code"]), "")


def _weather_met_no(lat: float, lon: float) -> Tuple[float, str]:
    data = json.loads(_get(f"https://api.met.no/weatherapi/locationforecast/2.0/compact?lat={lat}&lon={lon}"))
    first = data["properties"]["timeseries"][0]["data"]
    symbol = first.get("next_1_hours", {}).get("summary", {}).get("symbol_code", "")
    base = re.sub(r"_(day|night|polartwilight)$", "", symbol)
    text = _METNO.get(base) or ("Chuva" if "rain" in base else "Neve" if "snow" in base else "")
    return first["instant"]["details"]["air_temperature"], text


def weather(city: str, lat: float, lon: float) -> Weather:
    for source in (_weather_open_meteo, _weather_met_no):
        try:
            temp, text = source(lat, lon)
            return Weather(city, temp, text)
        except (OSError, ValueError, KeyError, IndexError):
            continue
    return Weather(city, None, "sem conexão")


def _hottest_batch(lote) -> Optional[tuple]:
    lat = ",".join(f"{c[2]:.2f}" for c in lote)
    lon = ",".join(f"{c[3]:.2f}" for c in lote)
    data = None
    for tentativa in range(2):   # um lote que falha deixaria de fora justo a cidade mais quente
        try:
            data = json.loads(_get(f"https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}"
                                   f"&current=temperature_2m,weather_code&timezone=America%2FSao_Paulo",
                                   timeout=8))
            break
        except (OSError, ValueError):
            continue
    if data is None:
        return None
    best = None
    for cidade, item in zip(lote, data if isinstance(data, list) else [data]):
        cur = item.get("current") or {}
        temp = cur.get("temperature_2m")
        if temp is not None and (best is None or temp > best[1]):
            best = (cidade, temp, _WMO.get(int(cur.get("weather_code", -1)), ""))
    return best


_HOTTEST_CACHE = paths.HOME / "mais_quente.json"


def hottest_in_brazil() -> Weather:
    """Consulta ~190 cidades no Open-Meteo (em lotes paralelos) e devolve a mais quente neste momento.

    Guarda o resultado por 10 minutos: o Open-Meteo conta cada cidade como uma consulta.
    """
    try:
        cache = json.loads(_HOTTEST_CACHE.read_text())
        idade = time.time() - cache["quando"]
    except (OSError, ValueError, KeyError):
        cache, idade = None, None
    if cache and idade < 600:
        return Weather(cache["cidade"], cache["temp"], cache["texto"], HOTTEST_LABEL)
    w, completo = _hottest_now()
    if not completo and cache and idade < 6 * 3600:
        # faltou resposta de algum lote: a mais quente pode ter ficado de fora, então vale o último completo
        hora = time.strftime("%H:%M", time.localtime(cache["quando"]))
        return Weather(cache["cidade"], cache["temp"], f"medido às {hora}", HOTTEST_LABEL)
    if completo:
        try:
            _HOTTEST_CACHE.parent.mkdir(parents=True, exist_ok=True)
            _HOTTEST_CACHE.write_text(json.dumps({"quando": time.time(), "cidade": w.city, "temp": w.temp,
                                                  "texto": w.text}, ensure_ascii=False))
        except OSError:
            pass
    return w


def _hottest_now():
    """(Weather, completo): completo é False quando algum lote de cidades não respondeu."""
    from .cidades_br import CIDADES
    lotes = [CIDADES[i:i + 50] for i in range(0, len(CIDADES), 50)]
    with ThreadPoolExecutor(len(lotes)) as pool:
        resultados = list(pool.map(_hottest_batch, lotes))
    achados = [b for b in resultados if b]
    if not achados:
        return Weather("sem conexão", None, "", HOTTEST_LABEL), False
    (nome, uf, _, _), temp, text = max(achados, key=lambda b: b[1])
    return Weather(f"{nome} ({uf})", temp, text, HOTTEST_LABEL), len(achados) == len(lotes)


def all_weather() -> List[Weather]:
    """O lugar mais quente do Brasil agora e, depois, as cidades fixas de CITIES (se houver)."""
    with ThreadPoolExecutor(len(CITIES) + 1) as pool:
        quente = pool.submit(hottest_in_brazil)
        fixas = list(pool.map(lambda c: weather(*c), CITIES))
        return [quente.result()] + fixas


def _parse_date(text: Optional[str]) -> datetime:
    if text:
        try:
            dt = email.utils.parsedate_to_datetime(text.strip())
            return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
        except (TypeError, ValueError):
            try:
                dt = datetime.fromisoformat(text.strip().replace("Z", "+00:00"))
                return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
            except ValueError:
                pass
    return datetime(1970, 1, 1, tzinfo=timezone.utc)


def _feed(source: str, url: str, limit: int, category: str = "Jogos",
          link_filter: Optional[str] = None) -> List[News]:
    data = _get(url)
    end = data.rfind(b"</rss>")
    root = ET.fromstring(data[:end + 6] if end > 0 else data)  # alguns sites deixam lixo depois do </rss>
    items = []
    for item in root.iter("item"):
        title = " ".join(html.unescape(item.findtext("title") or "").split())
        link = (item.findtext("link") or "").strip()
        categories = [c.text for c in item.findall("category")]
        if link_filter and not re.search(link_filter, link):
            continue
        if title and link and not is_ad(title, categories):
            items.append(News(source, title, link, _parse_date(item.findtext("pubDate")), _image(item),
                              category, _summary(item)))
        if len(items) >= limit:
            break
    return items


def configured_feeds() -> list:
    if paths.CONFIG_FILE.exists():
        custom = json.loads(paths.CONFIG_FILE.read_text()).get("feeds")
        if custom:
            return [(f["nome"], f["url"], f.get("categoria", "Jogos"), f.get("filtro")) for f in custom]
    return FEEDS


def fetch_image(url: str) -> bytes:
    return _get(url, timeout=10)


def page_image(link: str) -> Optional[str]:
    """Imagem de capa (og:image) da página da matéria, para feeds que não mandam imagem."""
    page = _get(link, timeout=10)[:400_000].decode("utf-8", "replace")
    m = _OG_IMAGE.search(page)
    return html.unescape(m.group(1) or m.group(2)) if m else None


def _mix(groups: List[List[News]]) -> List[News]:
    """Intercala as categorias (uma de cada) para nenhuma tomar a tela inteira."""
    out = []
    for i in range(max((len(g) for g in groups), default=0)):
        out.extend(g[i] for g in groups if i < len(g))
    return out


def latest_news(limit: int = 12, per_feed: int = 8) -> List[News]:
    """Até `limit` notícias por categoria, das mais novas para as mais antigas, intercaladas."""
    feeds = configured_feeds()

    def safe(feed):
        try:
            return _feed(feed[0], feed[1], per_feed, *feed[2:4])
        except (OSError, ET.ParseError, ValueError):
            return []

    with ThreadPoolExecutor(len(feeds)) as pool:
        results = [n for batch in pool.map(safe, feeds) for n in batch]
    groups = []
    for cat in dict.fromkeys([f[2] for f in feeds]):
        group = sorted((n for n in results if n.category == cat), key=lambda n: n.date, reverse=True)
        groups.append(group[:limit])
    return _mix(groups)
