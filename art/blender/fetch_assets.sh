#!/usr/bin/env bash
# Baixa os dados CC0 do MakeHuman (corpo-base, targets, esqueleto) usados
# pelos scripts de personagem. Fica fora do git (art/blender/vendor/).
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p vendor
if [ ! -d vendor/makehuman ]; then
  git clone -q --depth 1 --filter=blob:none --no-checkout https://github.com/makehumancommunity/makehuman.git vendor/makehuman
  cd vendor/makehuman
  git sparse-checkout init --no-cone
  git sparse-checkout set "makehuman/data/3dobjs/*" "makehuman/data/rigs/*" "makehuman/data/targets/*" "makehuman/data/eyes/*"
  git checkout -q HEAD
fi
echo "MakeHuman pronto em art/blender/vendor/makehuman/makehuman/data"
