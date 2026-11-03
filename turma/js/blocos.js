// Blocos do BRIGHT (jogo da turma) e as texturas (desenhadas aqui mesmo, em pixel art 16x16).

export const AR = 0;

// id: [nome, textura topo, lados, baixo, transparente?]
export const BLOCOS = [
  null,
  ["Grama", "grama_topo", "grama_lado", "terra"],
  ["Terra", "terra", "terra", "terra"],
  ["Pedra", "pedra", "pedra", "pedra"],
  ["Areia", "areia", "areia", "areia"],
  ["Tronco", "tronco_topo", "tronco", "tronco_topo"],
  ["Folhas", "folhas", "folhas", "folhas", true],
  ["Tábuas", "tabuas", "tabuas", "tabuas"],
  ["Tijolo", "tijolo", "tijolo", "tijolo"],
  ["Vidro", "vidro", "vidro", "vidro", true],
  ["Lã amarela", "la_amarela", "la_amarela", "la_amarela"],
  ["Lã preta", "la_preta", "la_preta", "la_preta"],
  ["Lã branca", "la_branca", "la_branca", "la_branca"],
  ["Pedregulho", "pedregulho", "pedregulho", "pedregulho"],
  ["Colmeia", "colmeia", "colmeia", "colmeia"],
  ["Lã azul", "la_azul", "la_azul", "la_azul"],
  ["Lã vermelha", "la_vermelha", "la_vermelha", "la_vermelha"],
  ["Lã verde", "la_verde", "la_verde", "la_verde"],
  ["Concreto", "concreto", "concreto", "concreto"],
  ["Bloco Bright", "bright_topo", "bright", "bright_topo"],
  ["Rocha-mãe", "rocha", "rocha", "rocha"],
  ["Lã laranja", "la_laranja", "la_laranja", "la_laranja"],
  ["Lã roxa", "la_roxa", "la_roxa", "la_roxa"],
  ["Estante", "tabuas", "estante", "tabuas"],
  ["Luminária", "luz", "luz", "luz"],
  ["Água", "agua", "agua", "agua", true],
  ["Minério de carvão", "min_carvao", "min_carvao", "min_carvao"],
  ["Minério de ferro", "min_ferro", "min_ferro", "min_ferro"],
  ["Minério de ouro", "min_ouro", "min_ouro", "min_ouro"],
  ["Minério de diamante", "min_diamante", "min_diamante", "min_diamante"],
  ["Flor amarela", "flor_amarela", "flor_amarela", "flor_amarela", true],
  ["Flor vermelha", "flor_vermelha", "flor_vermelha", "flor_vermelha", true],
  ["Baú", "bau_topo", "bau_frente", "bau_topo"],
  ["Bancada de trabalho", "bancada_topo", "bancada_lado", "tabuas"],          // 33
  ["Porta", "porta", "porta", "porta"],                                     // 34 fechada
  ["Porta aberta", "porta_aberta", "porta_aberta", "porta_aberta", true],   // 35 (dá para passar)
  ["Pedra lisa", "pedra_lisa", "pedra_lisa", "pedra_lisa"],
  ["Tijolo de pedra", "tijolo_pedra", "tijolo_pedra", "tijolo_pedra"],
  ["Tábuas escuras", "tabuas_escuras", "tabuas_escuras", "tabuas_escuras"],
  ["Lã rosa", "la_rosa", "la_rosa", "la_rosa"],
  ["Lã ciano", "la_ciano", "la_ciano", "la_ciano"],
  ["Terracota", "terracota", "terracota", "terracota"],
  ["Abóbora", "abobora_topo", "abobora_lado", "abobora_topo"],
  ["Melancia", "melancia_topo", "melancia_lado", "melancia_topo"],
  ["Feno", "feno_topo", "feno_lado", "feno_topo"],
  ["Quartzo", "quartzo", "quartzo", "quartzo"],
  ["Bloco de ouro", "ouro", "ouro", "ouro"],
  ["Bloco de diamante", "diamante", "diamante", "diamante"],                // 47
  ["Fornalha", "fornalha_topo", "fornalha", "fornalha_topo"],              // 48
  ["Fornalha acesa", "fornalha_topo", "fornalha_acesa", "fornalha_topo"],  // 49
  ["Totem misterioso", "totem_topo", "totem", "totem_topo"],               // 50 (pistas do Modo Voo)
  ["Pedra marcada", "pedra_marcada", "pedra_marcada", "pedra_marcada"],    // 51 (trilha do Modo Voo)
  ["Bloco de ferro", "ferro", "ferro", "ferro"],                            // 52
];
export const BANCADA = 33, PORTA = 34, PORTA_ABERTA = 35;
export const BAU = 32;
export const FORNALHA = 48, FORNALHA_ACESA = 49, TOTEM = 50, PEDRA_MARCADA = 51;
export const ROCHA = 20;
export const AGUA = 25;
export const FLORES = new Set([30, 31]);
/** Blocos que não seguram ninguém (dá para atravessar). */
export const PASSAVEL = id => id === AR || id === AGUA || id === 35 || FLORES.has(id);
export const QUEBRAVEL = id => id !== AR && id !== ROCHA && id !== 32 && id !== 50 && id !== 51;   // baús e pistas ficam no lugar
export const TRANSPARENTE = id => id === AR || !!(BLOCOS[id] && BLOCOS[id][4]);
export const PALETA_INICIAL = [1, 2, 3, 7, 8, 9, 10, 11, 14];
export const NAO_MIRA = id => id === AGUA;

// ---------------------------------------------------------------- texturas
const T = 16;
const NOMES = [...new Set(BLOCOS.filter(Boolean).flatMap(b => b.slice(1, 4)))];
export const COLUNAS = 8;
export const ATLAS_PX = COLUNAS * T;

function rnd(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

function pintor(ctx, ox, oy) {
  return {
    px(x, y, cor, a = 255) {
      const [r, g, b] = typeof cor === "string" ? hex(cor) : cor;
      ctx.fillStyle = `rgba(${r},${g},${b},${a / 255})`;
      ctx.fillRect(ox + x, oy + y, 1, 1);
    },
    ruido(paleta, seed) {
      const r = rnd(seed);
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) this.px(x, y, paleta[Math.floor(r() * paleta.length)]);
    },
  };
}

const DESENHOS = {
  grama_topo: p => p.ruido(["#5fae3e", "#57a338", "#67b846", "#4f9a33", "#6cbd4b"], 11),
  terra: p => p.ruido(["#8a5a3b", "#7b4f33", "#946243", "#6f472e", "#9a6a49"], 12),
  grama_lado(p) {
    p.ruido(["#8a5a3b", "#7b4f33", "#946243", "#6f472e"], 13);
    const r = rnd(14);
    for (let x = 0; x < T; x++) {
      const h = 3 + Math.floor(r() * 3);
      for (let y = 0; y < h; y++) p.px(x, y, ["#5fae3e", "#57a338", "#67b846"][Math.floor(r() * 3)]);
    }
  },
  pedra: p => p.ruido(["#8b8b8b", "#7f7f7f", "#959595", "#747474", "#9c9c9c"], 15),
  rocha: p => p.ruido(["#3a3a3a", "#2a2a2a", "#4a4a4a", "#555555", "#1f1f1f"], 16),
  areia: p => p.ruido(["#e3d39a", "#d9c88d", "#ecdca6", "#d1bf83"], 17),
  pedregulho(p) {
    p.ruido(["#7a7a7a", "#8e8e8e", "#6b6b6b"], 18);
    const r = rnd(19);
    for (let i = 0; i < 14; i++) {
      const x = Math.floor(r() * 14), y = Math.floor(r() * 14);
      p.px(x, y, "#a5a5a5"); p.px(x + 1, y, "#a5a5a5"); p.px(x, y + 1, "#5a5a5a");
    }
  },
  tronco(p) {
    const r = rnd(20);
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++)
      p.px(x, y, x % 4 === 0 ? "#4e3a22" : ["#6b4f2e", "#73552f", "#5f4527"][Math.floor(r() * 3)]);
  },
  tronco_topo(p) {
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
      p.px(x, y, d > 6.5 ? "#5f4527" : Math.floor(d) % 2 ? "#b08a55" : "#9c7746");
    }
  },
  folhas(p) {
    const r = rnd(21);
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      if (r() < 0.12) continue;   // buraquinhos (transparentes)
      p.px(x, y, ["#3f8f2f", "#357a27", "#4a9e38", "#2d6b21"][Math.floor(r() * 4)]);
    }
  },
  tabuas(p) {
    const r = rnd(22);
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const borda = y % 4 === 3 || (x === ((y >> 2) % 2 ? 4 : 11));
      p.px(x, y, borda ? "#7a5a32" : ["#b8894f", "#ad7f47", "#c19256"][Math.floor(r() * 3)]);
    }
  },
  tijolo(p) {
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const linha = y % 4 === 3, junta = (x + ((y >> 2) % 2) * 4) % 8 === 7;
      p.px(x, y, linha || junta ? "#cfc6bc" : ((x * 7 + y * 3) % 5 ? "#a8432f" : "#93392a"));
    }
  },
  vidro(p) {
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const borda = x === 0 || y === 0 || x === 15 || y === 15;
      if (borda) p.px(x, y, "#d8eef5");
      else if (x === y + 3 || x === y + 4 || x === y - 6) p.px(x, y, "#ffffff", 200);
    }
  },
  concreto: p => p.ruido(["#a7aaad", "#9fa2a5", "#adb0b3"], 23),
  colmeia(p) {
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const cx = (x + (Math.floor(y / 4) % 2) * 2) % 4, cy = y % 4;
      const borda = cx === 0 || cy === 0;
      p.px(x, y, borda ? "#b8860b" : ((x + y) % 3 ? "#f6c22d" : "#ffd84a"));
    }
  },
  bright_topo(p) {
    p.ruido(["#f6c22d", "#f1b81f", "#ffd040"], 24);
    for (let i = 0; i < T; i++) { p.px(i, 0, "#1d1d1f"); p.px(i, 15, "#1d1d1f"); p.px(0, i, "#1d1d1f"); p.px(15, i, "#1d1d1f"); }
  },
  bright(p) {
    DESENHOS.bright_topo(p);
    abelha(p, 3, 4);
  },
  bau_topo(p) {
    const r = rnd(51);
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const borda = x === 0 || y === 0 || x === 15 || y === 15;
      p.px(x, y, borda ? "#4a2f14" : ["#a0682c", "#97612a", "#aa7232"][Math.floor(r() * 3)]);
    }
  },
  bau_frente(p) {
    DESENHOS.bau_topo(p);
    for (let x = 1; x < 15; x++) p.px(x, 5, "#4a2f14");
    for (let y = 4; y < 9; y++) for (let x = 6; x < 10; x++) p.px(x, y, y === 4 || y === 8 || x === 6 || x === 9 ? "#3a3a3a" : "#c9c9c9");
  },
  agua(p) {
    const r = rnd(31);
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++)
      p.px(x, y, ["#2f6fd6", "#3a7ae0", "#2a63c4", "#4686e8"][Math.floor(r() * 4)], 170);
  },
  luz(p) {
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const d = Math.hypot(x - 7.5, y - 7.5);
      p.px(x, y, x % 5 === 0 || y % 5 === 0 ? "#b58b3c" : d < 4 ? "#fff6c8" : "#ffe27a");
    }
  },
  estante(p) {
    DESENHOS.tabuas(p);
    const cores = ["#b03a2e", "#2e6db0", "#3a9a4a", "#d9a21f", "#6b3fa0"];
    for (const y0 of [1, 9]) for (let x = 1; x < 15; x++) {
      const c = cores[(x * 3 + y0) % cores.length];
      for (let y = y0; y < y0 + 6; y++) if (x % 3 !== 0) p.px(x, y, c);
    }
  },
};
for (const [nome, cor, seed] of [["min_carvao", "#1e1e1e", 41], ["min_ferro", "#d8a27e", 42], ["min_ouro", "#f5d33b", 43], ["min_diamante", "#5fe3e0", 44]]) {
  DESENHOS[nome] = p => {
    DESENHOS.pedra(p);
    const r = rnd(seed);
    for (let i = 0; i < 6; i++) {
      const x = 1 + Math.floor(r() * 12), y = 1 + Math.floor(r() * 12);
      p.px(x, y, cor); p.px(x + 1, y, cor); p.px(x, y + 1, cor); p.px(x + 1, y + 1, "#ffffff", 90);
    }
  };
}
for (const [nome, cor] of [["flor_amarela", "#ffd83b"], ["flor_vermelha", "#e23a3a"]]) {
  DESENHOS[nome] = p => {
    for (let y = 7; y < 16; y++) p.px(7, y, "#3f8f2f");
    p.px(6, 11, "#4a9e38"); p.px(5, 10, "#4a9e38"); p.px(8, 12, "#4a9e38"); p.px(9, 11, "#4a9e38");
    for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1], [0, 0]]) p.px(7 + dx, 5 + dy, dx || dy ? cor : "#f7e7a1");
  };
}
const LAS = { la_amarela: "#f2c12e", la_preta: "#1f1f22", la_branca: "#e9ecef", la_azul: "#2f5fb3",
  la_vermelha: "#b8322b", la_verde: "#4f8a2b", la_laranja: "#e3782a", la_roxa: "#7a3fa8", la_rosa: "#e98bb0", la_ciano: "#2a9a9e" };
for (const [nome, base] of Object.entries(LAS)) {
  DESENHOS[nome] = p => {
    const [r, g, b] = hex(base);
    const v = d => [Math.max(0, Math.min(255, r + d)), Math.max(0, Math.min(255, g + d)), Math.max(0, Math.min(255, b + d))];
    const rr = rnd(nome.length * 97);
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) p.px(x, y, v(((x + y * 2) % 4 === 0 ? -12 : 0) + Math.floor(rr() * 10) - 5));
  };
}

// ---- blocos novos
const madeira = (p, cores, borda, seed) => {
  const r = rnd(seed);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++)
    p.px(x, y, y % 4 === 3 || x === ((y >> 2) % 2 ? 4 : 11) ? borda : cores[Math.floor(r() * cores.length)]);
};
Object.assign(DESENHOS, {
  bancada_topo(p) {
    madeira(p, ["#b8894f", "#ad7f47", "#c19256"], "#7a5a32", 61);
    for (let i = 0; i < T; i++) { p.px(i, 0, "#5a4026"); p.px(i, 15, "#5a4026"); p.px(0, i, "#5a4026"); p.px(15, i, "#5a4026"); }
    for (let i = 3; i < 13; i++) { p.px(i, 7, "#5a4026"); p.px(7, i, "#5a4026"); }   // grade da bancada
  },
  bancada_lado(p) {
    madeira(p, ["#9c7444", "#916a3d", "#a67c49"], "#6b4e2b", 62);
    for (let x = 2; x < 6; x++) for (let y = 3; y < 7; y++) p.px(x, y, "#8d8d8d");        // martelo e serrote
    for (let y = 7; y < 13; y++) p.px(4, y, "#5a4026");
    for (let x = 9; x < 14; x++) for (let y = 4; y < 6; y++) p.px(x, y, "#b9b9b9");
  },
  porta(p) {
    madeira(p, ["#a8784a", "#9e7043", "#b28050"], "#6e4f2c", 63);
    for (let i = 0; i < T; i++) { p.px(0, i, "#5a3f22"); p.px(15, i, "#5a3f22"); }
    for (let x = 3; x < 13; x++) for (let y = 2; y < 7; y++) p.px(x, y, x === 7 || x === 8 ? "#6e4f2c" : "#c9e6f0");   // janelinha
    p.px(12, 9, "#f2c12e"); p.px(12, 10, "#c79a1f");                                                       // maçaneta
  },
  porta_aberta(p) {                       // só o batente: o resto é vazio para passar
    for (let i = 0; i < T; i++) { p.px(0, i, "#6e4f2c"); p.px(1, i, "#8a6238"); p.px(i, 0, "#6e4f2c"); }
  },
  pedra_lisa(p) {
    p.ruido(["#9a9a9a", "#a2a2a2", "#959595"], 64);
    for (let i = 0; i < T; i++) { p.px(i, 0, "#b3b3b3"); p.px(i, 15, "#7a7a7a"); p.px(0, i, "#b3b3b3"); p.px(15, i, "#7a7a7a"); }
  },
  tijolo_pedra(p) {
    p.ruido(["#8c8c8c", "#858585", "#939393"], 65);
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++)
      if (y % 8 === 7 || (x + ((y >> 3) % 2) * 8) % 16 === 15) p.px(x, y, "#5e5e5e");
  },
  tabuas_escuras: p => madeira(p, ["#5c3d22", "#53361e", "#664427"], "#3a2614", 66),
  terracota: p => p.ruido(["#a35a3c", "#9c5536", "#ab6142", "#96503a"], 67),
  abobora_topo(p) { p.ruido(["#d9851e", "#cf7c1a", "#e08f27"], 68); for (let y = 6; y < 10; y++) for (let x = 6; x < 10; x++) p.px(x, y, "#4f6b21"); },
  abobora_lado(p) { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) p.px(x, y, x % 4 === 0 ? "#b5661a" : (x + y) % 5 ? "#e08f27" : "#d4821f"); },
  melancia_topo(p) { p.ruido(["#3f8a2a", "#4c9a31", "#35761f"], 69); for (let y = 6; y < 10; y++) for (let x = 6; x < 10; x++) p.px(x, y, "#6b4b1f"); },
  melancia_lado(p) { for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) p.px(x, y, (x + Math.floor(y / 3)) % 4 < 2 ? "#2f6d1f" : "#5aa83a"); },
  feno_topo(p) { p.ruido(["#d6b33c", "#c9a634", "#e0bd47"], 70); for (let i = 2; i < 14; i++) { p.px(i, 5, "#8f4b23"); p.px(i, 10, "#8f4b23"); } },
  feno_lado(p) {
    const r = rnd(71);
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) p.px(x, y, ["#d6b33c", "#c9a634", "#b8962b"][Math.floor(r() * 3)]);
    for (let x = 0; x < T; x++) { p.px(x, 3, "#8f4b23"); p.px(x, 12, "#8f4b23"); }
  },
  quartzo(p) { p.ruido(["#ece6df", "#e5dfd7", "#f3eee8"], 72); for (let i = 0; i < T; i++) { p.px(i, 0, "#fffaf4"); p.px(0, i, "#fffaf4"); p.px(i, 15, "#cfc7bd"); p.px(15, i, "#cfc7bd"); } },
  ouro(p) { p.ruido(["#f5cc2e", "#f0c020", "#fbd94a", "#e3ae17"], 73); for (let i = 1; i < 15; i++) { p.px(i, 1, "#fff2a6"); p.px(1, i, "#fff2a6"); } },
  fornalha_topo(p) { p.ruido(["#7a7a7a", "#8e8e8e", "#6b6b6b", "#848484"], 75); },
  fornalha(p) {
    DESENHOS.fornalha_topo(p);
    for (let i = 0; i < T; i++) { p.px(i, 0, "#5a5a5a"); p.px(i, 15, "#5a5a5a"); p.px(0, i, "#5a5a5a"); p.px(15, i, "#5a5a5a"); }
    for (let y = 8; y < 14; y++) for (let x = 3; x < 13; x++) p.px(x, y, y === 8 || x === 3 || x === 12 ? "#3a3a3a" : "#1a1a1a");
  },
  fornalha_acesa(p) {
    DESENHOS.fornalha(p);
    const r = rnd(76);
    for (let y = 9; y < 14; y++) for (let x = 4; x < 12; x++) p.px(x, y, y > 11 ? "#ff6a00" : ["#ffb000", "#ff8a00", "#ffd84a", "#1a1a1a"][Math.floor(r() * (y < 10 ? 4 : 3))]);
  },
  totem_topo(p) { p.ruido(["#3b2a5c", "#45326b", "#33244f"], 77); for (let y = 6; y < 10; y++) for (let x = 6; x < 10; x++) p.px(x, y, "#ffd84a"); },
  totem(p) {
    p.ruido(["#3b2a5c", "#45326b", "#33244f", "#4c3878"], 78);
    for (let i = 0; i < T; i++) { p.px(i, 0, "#ffd84a"); p.px(i, 15, "#ffd84a"); }
    abelha(p, 3, 4);
  },
  pedra_marcada(p) {
    p.ruido(["#8b8b8b", "#7f7f7f", "#959595"], 79);
    for (let i = 0; i < T; i++) { p.px(i, 0, "#f6c22d"); p.px(i, 15, "#f6c22d"); p.px(0, i, "#f6c22d"); p.px(15, i, "#f6c22d"); }
    abelha(p, 3, 4);
  },
  ferro(p) { p.ruido(["#d8d8d8", "#cfcfcf", "#e4e4e4", "#c4c4c4"], 80); for (let i = 1; i < 15; i++) { p.px(i, 1, "#f4f4f4"); p.px(1, i, "#f4f4f4"); p.px(i, 14, "#a8a8a8"); } },
  diamante(p) { p.ruido(["#5fe3e0", "#4fd6d3", "#7debe8", "#3cc2bf"], 74); for (let i = 1; i < 15; i++) { p.px(i, 1, "#d6ffff"); p.px(1, i, "#d6ffff"); } },
});

/** Abelhinha 10x8 (a mesma do uniforme, em versão bloco). */
export function abelha(p, ox, oy) {
  const m = [
    "..WW..WW..",
    ".WWWWWWWW.",
    "..YYKKYY..",
    ".YKKYYKKY.",
    "KYKKYYKKYK",
    ".YKKYYKKY.",
    "..YYKKYY..",
    "....KK....",
  ];
  const c = { W: "#dff3ff", Y: "#f6c22d", K: "#1d1d1f" };
  m.forEach((l, y) => [...l].forEach((ch, x) => { if (c[ch]) p.px(ox + x, oy + y, c[ch]); }));
}

let _atlas = null;
/** Canvas com todas as texturas lado a lado e a posição de cada uma. */
export function atlas() {
  if (_atlas) return _atlas;
  const linhas = Math.ceil(NOMES.length / COLUNAS);
  const cv = document.createElement("canvas");
  cv.width = ATLAS_PX; cv.height = Math.max(ATLAS_PX, linhas * T);
  const ctx = cv.getContext("2d");
  const pos = {};
  NOMES.forEach((nome, i) => {
    const ox = (i % COLUNAS) * T, oy = Math.floor(i / COLUNAS) * T;
    pos[nome] = [ox, oy];
    (DESENHOS[nome] || (p => p.ruido(["#ff00ff", "#000000"], 1)))(pintor(ctx, ox, oy));
  });
  _atlas = { canvas: cv, pos, largura: cv.width, altura: cv.height, T };
  return _atlas;
}

/** UV (0..1) do canto de uma textura no atlas. */
export function uvDe(nome) {
  const a = atlas();
  const [ox, oy] = a.pos[nome];
  return [ox / a.largura, oy / a.altura, (ox + T) / a.largura, (oy + T) / a.altura];
}

/** Ícone de um bloco para a barra de itens (canvas 2D com a face lateral). */
export function icone(id, tamanho = 40) {
  const a = atlas();
  const cv = document.createElement("canvas");
  cv.width = cv.height = tamanho;
  const ctx = cv.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  const [ox, oy] = a.pos[BLOCOS[id][2]];
  ctx.drawImage(a.canvas, ox, oy, T, T, 0, 0, tamanho, tamanho);
  return cv;
}
