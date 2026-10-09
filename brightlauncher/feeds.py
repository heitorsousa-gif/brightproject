"""Notícias de games (RSS) e temperatura das cidades mostradas no launcher."""

import email.utils
import json
import re
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import List, Optional, Tuple

from . import net, paths

CITIES = [("Canoas", -29.92, -51.18), ("Teresina", -5.09, -42.80)]

FEEDS = [
    ("IGN Brasil", "https://br.ign.com/feed.xml"),
    ("Eurogamer PT", "https://www.eurogamer.pt/feed"),
    ("GameBlast", "https://www.gameblast.com.br/feeds/posts/default?alt=rss"),
    ("Minecraft.net", "https://www.minecraft.net/en-us/feeds/community-content/rss"),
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


@dataclass
class News:
    source: str
    title: str
    link: str
    date: datetime
    image: Optional[str] = None


# Propagandas e posts que não são notícia: ofertas de afiliados, descontos e galerias de fotos
_AD_CATEGORIES = {"affiliation", "descontos", "ofertas", "oferta", "promoções", "promocao", "promoção",
                  "patrocinado", "publicidade", "publieditorial", "sponsored", "deals", "slideshow"}
_AD_TITLE = re.compile(r"mercado livre|mega oferta|prime day|black friday|cupom|desconto|promoç|"
                       r"fica (mais|muito mais) barat|despenca de preço|menor preço|em oferta|"
                       r"r\$ ?\d|\bpatrocinad", re.I)

_NS = {"media": "http://search.yahoo.com/mrss/", "content": "http://purl.org/rss/1.0/modules/content/"}
_IMG = re.compile(r'<img[^>]+src="([^"]+)"', re.I)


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


def all_weather() -> List[Weather]:
    with ThreadPoolExecutor(len(CITIES)) as pool:
        return list(pool.map(lambda c: weather(*c), CITIES))


def _parse_date(text: Optional[str]) -> datetime:
    if text:
        try:
            dt = email.utils.parsedate_to_datetime(text.strip())
            return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
        except (TypeError, ValueError):
            try:
                return datetime.fromisoformat(text.strip().replace("Z", "+00:00"))
            except ValueError:
                pass
    return datetime(1970, 1, 1, tzinfo=timezone.utc)


def _feed(source: str, url: str, limit: int) -> List[News]:
    root = ET.fromstring(_get(url))
    items = []
    for item in root.iter("item"):
        title = (item.findtext("title") or "").strip()
        link = (item.findtext("link") or "").strip()
        categories = [c.text for c in item.findall("category")]
        if title and link and not is_ad(title, categories):
            items.append(News(source, title, link, _parse_date(item.findtext("pubDate")), _image(item)))
        if len(items) >= limit:
            break
    return items


def configured_feeds() -> list:
    if paths.CONFIG_FILE.exists():
        custom = json.loads(paths.CONFIG_FILE.read_text()).get("feeds")
        if custom:
            return [(f["nome"], f["url"]) for f in custom]
    return FEEDS


def fetch_image(url: str) -> bytes:
    return _get(url, timeout=10)


def latest_news(limit: int = 15, per_feed: int = 8) -> List[News]:
    feeds = configured_feeds()

    def safe(feed):
        try:
            return _feed(feed[0], feed[1], per_feed)
        except (OSError, ET.ParseError, ValueError):
            return []

    with ThreadPoolExecutor(len(feeds)) as pool:
        results = [n for batch in pool.map(safe, feeds) for n in batch]
    results.sort(key=lambda n: n.date, reverse=True)
    return results[:limit]
