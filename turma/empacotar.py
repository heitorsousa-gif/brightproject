#!/usr/bin/env python3
"""Junta o jogo inteiro num único arquivo HTML (dist/index.html).

    python turma/empacotar.py

O arquivo abre com dois cliques (sem servidor) e é o que vai para o Netlify.
Precisa do Node (usa o esbuild via npx para juntar os módulos JavaScript).
"""
import base64
import subprocess
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
DIST = AQUI / "dist"


def main() -> None:
    DIST.mkdir(exist_ok=True)
    js = subprocess.run(
        ["npx", "--yes", "esbuild@0.24.0", str(AQUI / "js" / "jogo.js"), "--bundle", "--format=iife",
         "--minify", "--target=es2020", "--legal-comments=none"],
        check=True, capture_output=True, text=True).stdout
    html = (AQUI / "index.html").read_text(encoding="utf-8")
    mqtt = (AQUI / "vendor" / "mqtt.min.js").read_text(encoding="utf-8")
    # "</script" dentro do código fecharia a tag antes da hora
    seguro = lambda codigo: codigo.replace("</script", "<\\/script")
    html = html.replace('<script src="vendor/mqtt.min.js"></script>', "<script>" + seguro(mqtt) + "</script>")
    html = html.replace('<script type="module" src="js/jogo.js"></script>', "<script>" + seguro(js) + "</script>")
    fonte = base64.b64encode((AQUI / "vendor" / "pixelify-sans.woff2").read_bytes()).decode()
    html = html.replace("url(vendor/pixelify-sans.woff2)", "url(data:font/woff2;base64," + fonte + ")")
    assert 'src="js/' not in html and 'src="vendor/' not in html
    (DIST / "index.html").write_text(html, encoding="utf-8")
    print(f"{DIST / 'index.html'}: {len(html.encode()) // 1024} KB")


if __name__ == "__main__":
    sys.exit(main())
