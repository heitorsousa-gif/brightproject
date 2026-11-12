#!/usr/bin/env node
/** Gera os ícones PNG do app a partir de SVG (usa o Chromium do Playwright). */
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
// Playwright não é dependência do projeto: usa o instalado na máquina.
const { chromium } = require(process.env.PLAYWRIGHT_PATH ?? "playwright");
import path from "node:path";

const hex = (cx, cy, r) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(" ");

const logo = ({ fundo, raio, cantos }) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect width="512" height="512" rx="${cantos}" fill="${fundo}"/>
  <polygon points="${hex(256, 256, raio)}" fill="#f2b705" stroke="#f2b705" stroke-width="${raio * 0.12}" stroke-linejoin="round"/>
  <text x="256" y="256" dy="0.36em" text-anchor="middle" font-family="Arial Black, Arial, sans-serif"
        font-weight="900" font-size="${raio * 1.15}" fill="#1c2130">B</text>
</svg>`;

const icones = [
  { arquivo: "icone-512.png", tamanho: 512, svg: logo({ fundo: "#1c2130", raio: 190, cantos: 112 }) },
  { arquivo: "icone-192.png", tamanho: 192, svg: logo({ fundo: "#1c2130", raio: 190, cantos: 112 }) },
  { arquivo: "icone-apple.png", tamanho: 180, svg: logo({ fundo: "#1c2130", raio: 185, cantos: 0 }) },
  { arquivo: "icone-maskable.png", tamanho: 512, svg: logo({ fundo: "#1c2130", raio: 140, cantos: 0 }) },
  {
    arquivo: "icone-badge.png",
    tamanho: 96,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
      <polygon points="${hex(256, 256, 220)}" fill="#fff"/></svg>`,
  },
];

const navegador = await chromium.launch();
const pagina = await navegador.newPage();
for (const { arquivo, tamanho, svg } of icones) {
  await pagina.setViewportSize({ width: tamanho, height: tamanho });
  await pagina.setContent(
    `<style>html,body{margin:0;background:transparent}svg{width:${tamanho}px;height:${tamanho}px;display:block}</style>${svg}`,
  );
  await pagina.screenshot({ path: path.join("public", arquivo), omitBackground: true });
  console.log("public/" + arquivo);
}
await navegador.close();
