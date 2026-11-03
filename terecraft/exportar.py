#!/usr/bin/env python3
"""Empacota o mundo construído pelo construir.py para ir junto com o mod.

    python exportar.py <pasta_do_mundo>

Ajusta o level.dat (modo criativo, comandos liberados, nascendo virado para o nº 2040),
compacta o mundo e grava em meu-mod/src/client/resources/terecraft/TereCraft.zip.
Requer o pacote nbtlib (pip install nbtlib).
"""

import hashlib
import sys
import zipfile
from pathlib import Path

import nbtlib
from nbtlib.tag import Byte, Float, Int

RAIZ = Path(__file__).resolve().parent.parent
DESTINO = RAIZ / "meu-mod" / "src" / "client" / "resources" / "terecraft" / "TereCraft.zip"
IGNORAR = {"session.lock", "players", "playerdata", "stats", "advancements", "level.dat_old"}


def main(pasta: Path) -> None:
    nivel = nbtlib.load(pasta / "level.dat")
    dados = nivel["Data"]
    dados["allowCommands"] = Byte(1)
    dados["GameType"] = Int(1)
    dados["LevelName"] = nbtlib.String("TereCraft")
    dados["spawn"]["yaw"] = Float(-90.0)        # olhando para o leste, de frente para o 2040
    nivel.save()

    arquivos = sorted(p for p in pasta.rglob("*")
                      if p.is_file() and not (set(p.relative_to(pasta).parts) & IGNORAR))
    h = hashlib.sha1()
    for p in arquivos:
        if "region" in p.parts or p.name == "level.dat":
            h.update(p.read_bytes())
    versao = h.hexdigest()[:12]

    DESTINO.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(DESTINO, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for p in arquivos:
            zf.write(p, p.relative_to(pasta).as_posix())
        zf.writestr("terecraft.versao", versao)
    print(f"{DESTINO} ({DESTINO.stat().st_size // 1024} KB), versão {versao}")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
