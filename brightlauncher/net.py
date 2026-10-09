"""HTTP e downloads com verificação de SHA-1."""

import hashlib
import json
import os
import shutil
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass
from pathlib import Path
from typing import Callable, Iterable, Optional

from . import SLUG, VERSION

USER_AGENT = f"{SLUG}/{VERSION}"
TIMEOUT = 60


def _request(url: str, data: Optional[bytes] = None, headers: Optional[dict] = None,
             method: Optional[str] = None) -> urllib.request.Request:
    h = {"User-Agent": USER_AGENT}
    if headers:
        h.update(headers)
    return urllib.request.Request(url, data=data, headers=h, method=method)


def get_json(url: str, headers: Optional[dict] = None):
    with urllib.request.urlopen(_request(url, headers=headers), timeout=TIMEOUT) as r:
        return json.load(r)


def post_json(url: str, body: dict, headers: Optional[dict] = None):
    h = {"Content-Type": "application/json", "Accept": "application/json"}
    if headers:
        h.update(headers)
    req = _request(url, json.dumps(body).encode(), h, "POST")
    with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
        return json.load(r)


def post_form(url: str, form: dict):
    data = urllib.parse.urlencode(form).encode()
    req = _request(url, data, {"Content-Type": "application/x-www-form-urlencoded"}, "POST")
    with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
        return json.load(r)


def sha1_of(path: Path) -> str:
    h = hashlib.sha1()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


@dataclass
class Download:
    url: str
    path: Path
    sha1: Optional[str] = None
    size: Optional[int] = None
    executable: bool = False

    def is_present(self, verify: bool = False) -> bool:
        if not self.path.is_file():
            return False
        if self.size is not None and self.path.stat().st_size != self.size:
            return False
        if verify and self.sha1:
            return sha1_of(self.path) == self.sha1
        return True


def fetch(d: Download, retries: int = 3) -> None:
    d.path.parent.mkdir(parents=True, exist_ok=True)
    last_err = None
    for attempt in range(retries):
        fd, tmp = tempfile.mkstemp(dir=d.path.parent, prefix=".part-")
        try:
            h = hashlib.sha1()
            with os.fdopen(fd, "wb") as out, \
                    urllib.request.urlopen(_request(d.url), timeout=TIMEOUT) as r:
                for chunk in iter(lambda: r.read(1 << 16), b""):
                    h.update(chunk)
                    out.write(chunk)
            if d.sha1 and h.hexdigest() != d.sha1:
                raise IOError(f"SHA-1 inválido para {d.url}")
            os.replace(tmp, d.path)
            if d.executable:
                d.path.chmod(d.path.stat().st_mode | 0o111)
            return
        except (OSError, urllib.error.URLError) as e:
            last_err = e
            if os.path.exists(tmp):
                os.remove(tmp)
            time.sleep(2 ** attempt)
    raise IOError(f"Falha ao baixar {d.url}: {last_err}")


def fetch_all(items: Iterable[Download], label: str = "",
              progress: Optional[Callable[[str, int, int], None]] = None,
              verify: bool = False, workers: int = 16) -> None:
    # Remove duplicatas pelo caminho de destino
    unique = {d.path: d for d in items}
    pending = [d for d in unique.values() if not d.is_present(verify)]
    total = len(pending)
    if progress:
        progress(label, 0, total)
    if not pending:
        return
    done = 0
    with ThreadPoolExecutor(max_workers=workers) as pool:
        futures = [pool.submit(fetch, d) for d in pending]
        for fut in as_completed(futures):
            fut.result()
            done += 1
            if progress:
                progress(label, done, total)


def copy_if_missing(src: Path, dst: Path) -> None:
    if not dst.exists():
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dst)
