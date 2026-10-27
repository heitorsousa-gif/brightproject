#!/usr/bin/env python3
"""Gera docs/index.html (versão instalável no celular) a partir de src/app.html."""
from pathlib import Path

root = Path(__file__).parent
app = (root / "src" / "app.html").read_text(encoding="utf-8")

head = """<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#1f3fbf">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Bomba Sandero">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="icon-192.png">
<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>
</head>
<body>
"""

tail = """
<script>
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
</script>
</body>
</html>
"""

out = root / "docs" / "index.html"
out.write_text(head + app + tail, encoding="utf-8")
print(f"ok: {out}")

# Versão do APK: mesma página, com a fonte embutida para funcionar sem internet
FONT_LINK = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Comic+Neue:wght@400;700&display=swap">'
assert FONT_LINK in app, "link da fonte mudou; atualize build.py"
local_font = """<style>
@font-face { font-family: "Comic Neue"; font-weight: 400; src: url("fonts/ComicNeue-400.woff2") format("woff2"); }
@font-face { font-family: "Comic Neue"; font-weight: 700; src: url("fonts/ComicNeue-700.woff2") format("woff2"); }
</style>"""
android_app = "\n".join(l for l in app.replace(FONT_LINK, local_font).splitlines() if "fonts.g" not in l)
android_head = head.replace('<link rel="manifest" href="manifest.webmanifest">\n', "").replace('<link rel="icon" href="icon.svg" type="image/svg+xml">\n', "").replace('<link rel="apple-touch-icon" href="icon-192.png">\n', "")
out = root / "android" / "app" / "src" / "main" / "assets" / "index.html"
out.write_text(android_head + android_app + "\n</body>\n</html>\n", encoding="utf-8")
print(f"ok: {out}")
