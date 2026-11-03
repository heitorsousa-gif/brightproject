// Mundo de blocos: geração (igual em todos os computadores, a partir do código da sala),
// montagem das malhas por pedaço (chunk) e mira (raycast).
import * as THREE from "../vendor/three.module.min.js";
import { AGUA, AR, BAU, BLOCOS, FLORES, NAO_MIRA, PEDRA_MARCADA, ROCHA, TOTEM, TRANSPARENTE, atlas, uvDe } from "./blocos.js";

export const L = 240;       // largura e profundidade (blocos; no máximo 255, as edições usam 1 byte por coordenada)
export const H = 64;        // altura
export const CH = 16;       // tamanho do pedaço
const idx = (x, y, z) => x + z * L + y * L * L;

export class Mundo {
  constructor(semente) {
    this.blocos = new Uint8Array(L * L * H);
    this.nivel = new Uint8Array(L * L * H);   // água: 0 nascente, 1-7 escorrendo, 8 caindo
    this.filaAgua = new Set();
    this.raio = 4;                            // pedaços desenhados em volta do jogador
    this.semente = semente;
    this.edicoes = new Map();          // "x,y,z" -> bloco (o que mudou desde a geração)
    this.malhas = new Map();           // "cx,cz" -> THREE.Mesh
    this.sujos = new Set();
    this.grupo = new THREE.Group();
    this.gera();
    const a = atlas();
    const tex = new THREE.CanvasTexture(a.canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.material = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, alphaTest: 0.5, side: THREE.FrontSide });
    // terreno sólido sem "recorte": a placa de vídeo descarta logo o que fica escondido (bem mais rápido)
    this.materialOpaco = new THREE.MeshBasicMaterial({ map: tex, vertexColors: true, side: THREE.FrontSide });
    this.materialOpaco.color = this.material.color;      // dia e noite mudam os dois juntos
    this.materiais = [this.materialOpaco, this.material];
    for (let cx = 0; cx < L / CH; cx++) for (let cz = 0; cz < L / CH; cz++) this.sujos.add(cx + "," + cz);
  }

  get(x, y, z) {
    if (x < 0 || z < 0 || x >= L || z >= L || y < 0) return AR;     // a ilha flutua: fora dela é vazio
    if (y >= H) return AR;
    return this.blocos[idx(x, y, z)];
  }

  /** Muda um bloco e marca os pedaços que precisam ser redesenhados. Devolve true se mudou. */
  set(x, y, z, b, registrar = true) {
    if (x < 0 || z < 0 || x >= L || z >= L || y < 1 || y >= H) return false;
    if (this.protegido(x, y, z)) return false;
    const i = idx(x, y, z);
    if (this.blocos[i] === b) return false;
    this.blocos[i] = b;
    this.nivel[i] = 0;
    if (registrar) this.edicoes.set(x + "," + y + "," + z, b);
    this.acordaAgua(x, y, z);
    this.marca(x, z);
    return true;
  }

  marca(x, z) {
    const cx = Math.floor(x / CH), cz = Math.floor(z / CH);
    this.sujos.add(cx + "," + cz);
    if (x % CH === 0 && cx > 0) this.sujos.add(cx - 1 + "," + cz);
    if (x % CH === CH - 1 && cx < L / CH - 1) this.sujos.add(cx + 1 + "," + cz);
    if (z % CH === 0 && cz > 0) this.sujos.add(cx + "," + (cz - 1));
    if (z % CH === CH - 1 && cz < L / CH - 1) this.sujos.add(cx + "," + (cz + 1));
  }

  // ---------------------------------------------------------------- água que escorre
  acordaAgua(x, y, z) {
    for (const [dx, dy, dz] of [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const xx = x + dx, yy = y + dy, zz = z + dz;
      if (xx >= 0 && zz >= 0 && xx < L && zz < L && yy > 0 && yy < H) this.filaAgua.add(idx(xx, yy, zz));
    }
  }

  poeAgua(x, y, z, nivel) {           // água criada pela simulação (não conta como construção de ninguém)
    const i = idx(x, y, z);
    if (nivel < 0) { this.blocos[i] = AR; this.nivel[i] = 0; }
    else { this.blocos[i] = AGUA; this.nivel[i] = nivel; }
    this.acordaAgua(x, y, z);
    this.marca(x, z);
  }

  /** Um passo da água (chamado 5x por segundo): escorre, cai, seca quando perde a nascente. */
  passoAgua(limite = 400) {
    const fila = [...this.filaAgua].slice(0, limite);
    for (const i of fila) this.filaAgua.delete(i);
    const livre = b => b === AR || FLORES.has(b);
    for (const i of fila) {
      const x = i % L, z = Math.floor(i / L) % L, y = Math.floor(i / (L * L));
      if (this.blocos[i] !== AGUA) continue;
      let nv = this.nivel[i];
      const viz = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      if (nv !== 0) {                       // água escorrendo: precisa de algo que a alimente
        let novo = 99, nascentes = 0;
        if (this.get(x, y + 1, z) === AGUA) novo = 8;
        for (const [dx, dz] of viz) {
          if (this.get(x + dx, y, z + dz) !== AGUA) continue;
          const n2 = this.nivel[idx(x + dx, y, z + dz)];
          if (n2 === 0) nascentes++;
          const ef = n2 === 8 ? 0 : n2;
          if (ef + 1 < novo && novo !== 8) novo = ef + 1;
        }
        const baixo = this.get(x, y - 1, z);
        if (nascentes >= 2 && (baixo !== AR && (baixo !== AGUA || this.nivel[idx(x, y - 1, z)] === 0))) novo = 0;  // vira nascente
        if (novo > 7 && novo !== 8) { this.poeAgua(x, y, z, -1); continue; }
        if (novo !== nv) { this.nivel[i] = novo; nv = novo; this.acordaAgua(x, y, z); this.marca(x, z); }
      }
      // espalha
      const baixo = this.get(x, y - 1, z);
      if (y > 1 && livre(baixo)) { this.poeAgua(x, y - 1, z, 8); continue; }
      const ef = nv === 8 ? 0 : nv;
      if (ef >= 7 || (baixo === AGUA && this.nivel[idx(x, y - 1, z)] !== 0 && nv !== 0)) continue;
      for (const [dx, dz] of viz) {
        const xx = x + dx, zz = z + dz;
        if (xx < 0 || zz < 0 || xx >= L || zz >= L) continue;
        const b = this.blocos[idx(xx, y, zz)];
        if (livre(b)) this.poeAgua(xx, y, zz, ef + 1);
        else if (b === AGUA && this.nivel[idx(xx, y, zz)] > ef + 1 && this.nivel[idx(xx, y, zz)] !== 8) {
          this.nivel[idx(xx, y, zz)] = ef + 1; this.acordaAgua(xx, y, zz); this.marca(xx, zz);
        }
      }
    }
  }

  // ---------------------------------------------------------------- geração
  /** Mundo normal: morros, florestas, lagos, praias, cavernas e minérios; no centro, a praça BOAS FÉRIAS. */
  gera() {
    const s = hashTexto(this.semente);
    const ruido = (x, z, escala, sal) => valorSuave(x / escala, z / escala, s + sal);
    const MAR = 14, meio = L / 2;
    const alturas = new Int16Array(L * L);
    const fundoIlha = new Int16Array(L * L);      // a ilha afina por baixo até a borda
    for (let x = 0; x < L; x++) for (let z = 0; z < L; z++) {
      const morro = Math.max(0, ruido(x, z, 30, 3)) ** 2 * 14;          // montanhas de vez em quando
      let h = 16 + ruido(x, z, 24, 1) * 5 + ruido(x, z, 9, 2) * 2 + morro;
      const d = Math.hypot(x - meio, z - meio);
      const praca = Math.max(0, 1 - Math.max(0, d - 9) / 8);          // centro plano para a placa
      h = Math.round(h * (1 - praca) + 18 * praca);
      // borda da ilha flutuante (contorno irregular); perto dela não tem lago, para a água não vazar
      const borda = L / 2 - 6 + ruido(x, z, 18, 11) * 5;
      if (d > borda) { alturas[x + z * L] = -1; continue; }
      if (d > borda - 10) h = Math.max(h, MAR + 2);
      alturas[x + z * L] = Math.max(4, Math.min(H - 8, h));
      fundoIlha[x + z * L] = Math.max(1, Math.round(h - (3 + (borda - d) * 0.9 + ruido(x, z, 6, 12) * 2)));
    }
    for (let x = 0; x < L; x++) for (let z = 0; z < L; z++) {
      const h = alturas[x + z * L];
      if (h < 0) continue;                          // fora da ilha: céu
      const praia = h <= MAR + 1;
      const montanha = h >= 27;
      const fundo = fundoIlha[x + z * L];
      for (let y = 0; y < H; y++) {
        let b = AR;
        if (y < fundo) b = AR;
        else if (y === 0 || y === fundo || (y === fundo + 1 && (x * 31 + z * 17) % 3 === 0)) b = ROCHA;   // rocha-mãe embaixo da ilha
        else if (y < h - 3) b = 3;
        else if (y < h) b = praia ? 4 : montanha ? 3 : 2;
        else if (y === h) b = praia ? 4 : montanha ? (h >= 31 ? 12 : 3) : 1;   // neve (lã branca) no topo dos picos
        else if (y <= MAR) b = AGUA;
        this.blocos[idx(x, y, z)] = b;
      }
    }
    // cavernas (minhoca de ruído 3D) e minérios
    for (let x = 1; x < L - 1; x++) for (let z = 1; z < L - 1; z++) {
      const h = alturas[x + z * L];
      for (let y = Math.max(2, fundoIlha[x + z * L] + 3); y < h - 4; y++) {
        const c = valorSuave3(x / 11, y / 7, z / 11, s + 9);
        if (Math.abs(c) < 0.075 && Math.hypot(x - meio, z - meio) > 12) { this.blocos[idx(x, y, z)] = AR; continue; }
        if (this.blocos[idx(x, y, z)] !== 3) continue;
        const r = ruidoInteiro(x * 7 + y, z * 13 - y, s + 21);
        let min = 0, tam = 0;
        if (r < 0.006) { min = 26; tam = 6; }                       // carvão (veios grandes)
        else if (r < 0.0105 && y < 20) { min = 27; tam = 5; }       // ferro
        else if (r < 0.0128 && y < 13) { min = 28; tam = 4; }       // ouro
        else if (r < 0.0138 && y < 9) { min = 29; tam = 3; }        // diamante, bem fundo
        if (!min) continue;
        this.blocos[idx(x, y, z)] = min;
        let vx = x, vy = y, vz = z;                                  // veio: vai grudando blocos vizinhos
        for (let k = 0; k < tam; k++) {
          const q = ruidoInteiro(x * 3 + k, z * 5 - k * 7, s + 23 + y);
          const d = Math.floor(q * 6);
          vx += d === 0 ? 1 : d === 1 ? -1 : 0; vy += d === 2 ? 1 : d === 3 ? -1 : 0; vz += d === 4 ? 1 : d === 5 ? -1 : 0;
          if (vx > 0 && vz > 0 && vx < L - 1 && vz < L - 1 && vy > 1 && this.blocos[idx(vx, vy, vz)] === 3) this.blocos[idx(vx, vy, vz)] = min;
        }
      }
    }
    // árvores (mais nas florestas) e flores
    const r = aleatorio(s + 7);
    const k2 = (L / 192) ** 2;            // mapa maior: mais árvores, flores e baús na mesma proporção
    for (let i = 0; i < 1100 * k2; i++) {
      const x = 3 + Math.floor(r() * (L - 6)), z = 3 + Math.floor(r() * (L - 6));
      if (Math.hypot(x - meio, z - meio) < 15) continue;
      const floresta = ruido(x, z, 20, 5) > 0.15;
      if (!floresta && r() > 0.25) continue;
      const y = this.topo(x, z);
      if (this.get(x, y, z) !== 1) continue;
      this.arvore(x, y, z, 4 + Math.floor(r() * 3));
    }
    // abóboras e melancias em moitinhas pela grama
    for (let i = 0; i < 70 * k2; i++) {
      const x = 4 + Math.floor(r() * (L - 8)), z = 4 + Math.floor(r() * (L - 8)), tipo = r() < 0.5 ? 42 : 43;
      for (let k = 0; k < 3; k++) {
        const xx = x + Math.floor(r() * 3) - 1, zz = z + Math.floor(r() * 3) - 1, y = this.topo(xx, zz);
        if (this.get(xx, y, zz) === 1 && this.get(xx, y + 1, zz) === AR) this.blocos[idx(xx, y + 1, zz)] = tipo;
      }
    }
    for (let i = 0; i < 900 * k2; i++) {
      const x = 1 + Math.floor(r() * (L - 2)), z = 1 + Math.floor(r() * (L - 2));
      const y = this.topo(x, z);
      if (this.get(x, y, z) === 1 && this.get(x, y + 1, z) === AR) this.blocos[idx(x, y + 1, z)] = r() < 0.5 ? 30 : 31;
    }
    this.boasFerias(meio, 18, meio);
    // baús de tesouro escondidos pela ilha (em cima do chão, longe da praça)
    const rb = aleatorio(s + 31);
    for (let i = 0, feitos = 0; i < 600 && feitos < 40; i++) {
      const x = 8 + Math.floor(rb() * (L - 16)), z = 8 + Math.floor(rb() * (L - 16));
      if (Math.hypot(x - meio, z - meio) < 20) continue;
      const y = this.topo(x, z);
      const chao = this.get(x, y, z);
      if (y < 2 || (chao !== 1 && chao !== 4 && chao !== 3) || this.get(x, y + 1, z) !== AR) continue;
      this.blocos[idx(x, y + 1, z)] = BAU;
      this.baus.push({ x, y: y + 1, z, tipo: "tesouro" });
      feitos++;
    }
    this.trilhaVoo(meio, alturas, s);
  }

  /** Chão de verdade numa coluna (ignora árvores, flores e abóboras). */
  chaoDe(x, z) {
    for (let y = H - 1; y > 0; y--) {
      const b = this.blocos[idx(x, y, z)];
      if (b === AR || b === AGUA || b === 5 || b === 6 || b === 42 || b === 43 || FLORES.has(b)) continue;
      return y;
    }
    return 0;
  }

  /** Segredo do Modo Voo: totem na praça, trilha de pedras marcadas e uma sala enterrada com o baú. */
  trilhaVoo(meio, alturas, s) {
    const r = aleatorio(s + 77), MAR = 14;
    const tx = meio, tz = meio + 11, tch = this.chaoDe(tx, tz);
    this.blocos[idx(tx, tch + 1, tz)] = TOTEM; this.blocos[idx(tx, tch + 2, tz)] = TOTEM;
    // a trilha sai do totem para longe da praça, fazendo curvas
    let ang = Math.PI / 2 + (r() - 0.5) * 1.6, x = tx + 0.5, z = tz + 3.5, andou = 0;
    const fora = (xx, zz) => xx < 2 || zz < 2 || xx >= L - 2 || zz >= L - 2 || alturas[xx + zz * L] < 0;
    for (let tent = 0; andou < 82 && tent < 2000; tent++) {
      ang += (r() - 0.5) * 0.35;
      const nx = x + Math.cos(ang), nz = z + Math.sin(ang);
      const ax = Math.floor(nx + Math.cos(ang) * 16), az = Math.floor(nz + Math.sin(ang) * 16);
      if (fora(ax, az)) { ang += 0.5; continue; }                // borda da ilha perto: vira
      x = nx; z = nz; andou++;
      if (andou % 3) continue;
      const bx = Math.floor(x), bz = Math.floor(z), g = this.chaoDe(bx, bz);
      if (this.blocos[idx(bx, g + 1, bz)] === AGUA || g < MAR) this.blocos[idx(bx, MAR, bz)] = PEDRA_MARCADA;   // pedrinha no lago
      else {
        this.blocos[idx(bx, g, bz)] = PEDRA_MARCADA;
        for (let y = g + 1; y < g + 3; y++) { const b = this.blocos[idx(bx, y, bz)]; if (b === 6 || FLORES.has(b) || b === 42 || b === 43) this.blocos[idx(bx, y, bz)] = AR; }
      }
    }
    // fim da trilha: placa 3x3 marcada com outro totem
    const ex = Math.max(5, Math.min(L - 6, Math.floor(x))), ez = Math.max(5, Math.min(L - 6, Math.floor(z))), eg = Math.max(14, this.chaoDe(ex, ez));
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
      for (let y = eg + 1; y < Math.min(H, eg + 8); y++) this.blocos[idx(ex + dx, y, ez + dz)] = AR;
      for (let y = eg - 1; y > 0 && this.blocos[idx(ex + dx, y, ez + dz)] === AR; y--) this.blocos[idx(ex + dx, y, ez + dz)] = 2;
      this.blocos[idx(ex + dx, eg, ez + dz)] = Math.abs(dx) <= 1 && Math.abs(dz) <= 1 ? PEDRA_MARCADA : 1;
    }
    this.blocos[idx(ex, eg + 1, ez)] = TOTEM; this.blocos[idx(ex, eg + 2, ez)] = TOTEM;
    // sala secreta 8 blocos embaixo
    const sy = eg - 9;
    for (let dx = -3; dx <= 3; dx++) for (let dz = -3; dz <= 3; dz++) for (let dy = -1; dy <= 3; dy++) {
      const parede = Math.abs(dx) === 3 || Math.abs(dz) === 3 || dy === -1 || dy === 3;
      this.blocos[idx(ex + dx, sy + dy, ez + dz)] = parede ? (dy === -1 ? 45 : 37) : AR;
    }
    for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) { this.blocos[idx(ex + dx, sy, ez + dz)] = 46; this.blocos[idx(ex + dx, sy + 1, ez + dz)] = 24; }
    this.blocos[idx(ex, sy, ez)] = BAU;
    this.baus.push({ x: ex, y: sy, z: ez, tipo: "voo" });
    this.voo = { totem: [tx, tch + 1, tz], fim: [ex, eg + 1, ez], bau: [ex, sy, ez] };
  }

  arvore(x, y, z, alt) {
    for (let k = 1; k <= alt; k++) if (y + k < H) this.blocos[idx(x, y + k, z)] = 5;
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) for (let dy = alt - 2; dy <= alt + 1; dy++) {
      if (Math.abs(dx) + Math.abs(dz) + Math.max(0, dy - alt + 1) * 2 > 3 + (dy < alt ? 1 : 0)) continue;
      const xx = x + dx, zz = z + dz, yy = y + dy;
      if (yy < H && this.get(xx, yy, zz) === AR) this.blocos[idx(xx, yy, zz)] = 6;
    }
  }

  /** A placa BOAS FÉRIAS (painel e postes) não pode ser quebrada nem trocada. */
  protegido(x, y, z) {
    const p = this.placa;
    return !!p && x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1 && y >= p.y0 && y <= p.y1 && this.blocos[idx(x, y, z)] !== AR;
  }

  topo(x, z) {
    for (let y = H - 1; y > 0; y--) { const b = this.blocos[idx(x, y, z)]; if (b !== AR && b !== AGUA && !FLORES.has(b)) return y; }
    return 0;
  }

  /** Praça do centro: placa BOAS FÉRIAS (letras pretas em painel amarelo), colmeias e flores. */
  boasFerias(cx, chao, cz) {
    const b = (x, y, z, id) => { if (x >= 0 && z >= 0 && x < L && z < L && y > 0 && y < H) this.blocos[idx(x, y, z)] = id; };
    // grama na praça e caminho de pedregulho
    for (let x = cx - 14; x <= cx + 14; x++) for (let z = cz - 14; z <= cz + 14; z++) {
      if (Math.hypot(x - cx, z - cz) > 14) continue;
      for (let y = chao + 1; y < chao + 12; y++) b(x, y, z, AR);
      b(x, chao, z, Math.abs(z - cz - 4) <= 1 || Math.abs(x - cx) <= 1 && z > cz ? 13 : 1);
    }
    const letras = {
      B: ["110", "101", "110", "101", "110"], O: ["111", "101", "101", "101", "111"], A: ["010", "101", "111", "101", "101"],
      S: ["011", "100", "010", "001", "110"], F: ["111", "100", "110", "100", "100"], E: ["111", "100", "110", "100", "111"],
      R: ["110", "101", "110", "101", "101"], I: ["111", "010", "010", "010", "111"], " ": ["000", "000", "000", "000", "000"],
    };
    const texto = "BOAS FERIAS", larg = texto.length * 4 - 1;
    const x0 = cx - Math.floor(larg / 2), topo = chao + 13, z = cz;
    // a placa é mais larga que a praça: abre uma faixa sem morro nem árvore para nada tampar as letras
    for (let x = x0 - 6; x <= x0 + larg + 5; x++) for (let zz = z - 5; zz <= z + 6; zz++) {
      if (x < 1 || zz < 1 || x >= L - 1 || zz >= L - 1) continue;
      if (this.blocos[idx(x, chao, zz)] === AR && this.blocos[idx(x, chao - 1, zz)] === AR) continue;   // borda da ilha
      for (let y = chao + 1; y < H; y++) b(x, y, zz, AR);
      if (this.blocos[idx(x, chao, zz)] !== 13) b(x, chao, zz, 1);
      for (let y = chao - 1; y > 0 && this.blocos[idx(x, y, zz)] === AR; y--) b(x, y, zz, 2);
    }
    // painel (dos dois lados) e postes
    for (const zz of [z, z + 1]) {
      for (let x = x0 - 2; x <= x0 + larg + 1; x++) for (let y = topo - 8; y <= topo; y++) {
        const borda = x === x0 - 2 || x === x0 + larg + 1 || y === topo - 8 || y === topo;
        b(x, y, zz, borda ? 11 : 10);
      }
      for (const x of [x0, x0 + larg - 1]) for (let y = chao + 1; y < topo - 8; y++) b(x, y, zz, 5);
    }
    // camada da frente (z) lida de quem está em -z; camada de trás (z+1) lida de quem está em +z
    const escreve = (xDe, zz) => {
      [...texto].forEach((ch, i) => letras[ch].forEach((linha, rr) => [...linha].forEach((bit, c) => {
        if (bit === "1") b(xDe(i * 4 + c), topo - 2 - rr, zz, 11);
      })));
      b(xDe(6 * 4 + 1), topo - 1, zz, 11);           // acento do É (sétima letra: B O A S _ F E)
    };
    escreve(k => x0 + larg - 1 - k, z);
    escreve(k => x0 + k, z + 1);
    // colmeias em postes, com flores em volta (as abelhas voam aqui)
    this.colmeias = [];
    for (const [hx, hz] of [[cx - 9, cz - 6], [cx + 9, cz - 6], [cx - 8, cz + 8], [cx + 8, cz + 8]]) {
      for (let y = chao + 1; y <= chao + 2; y++) b(hx, y, hz, 5);
      b(hx, chao + 3, hz, 14); b(hx, chao + 4, hz, 19);
      this.colmeias.push([hx + 0.5, chao + 4.5, hz + 0.5]);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) b(hx + dx, chao + 1, hz + dz, (dx + dz) % 2 ? 30 : 31);
    }
    this.baus = [];
    for (const [bx, bz] of [[cx - 4, cz - 3], [cx + 4, cz - 3], [cx - 4, cz + 4], [cx + 4, cz + 4]]) {
      b(bx, chao + 1, bz, BAU);
      this.baus.push({ x: bx, y: chao + 1, z: bz, tipo: "materiais" });
    }
    this.placa = { x0: x0 - 2, x1: x0 + larg + 1, z0: z, z1: z + 1, y0: chao + 1, y1: topo };
    // árvores em volta da praça, fora da faixa da placa (enfeitam sem tampar)
    for (let k = 0; k < 18; k++) {
      const ang = (k / 18) * Math.PI * 2 + 0.17, raio = 17.5 + (k % 3);
      const ax = Math.round(cx + Math.cos(ang) * raio), az = Math.round(cz + Math.sin(ang) * raio);
      if (Math.abs(az - cz) < 9) continue;
      const ay = this.topo(ax, az), chaoA = this.get(ax, ay, az);
      if ((chaoA === 1 || chaoA === 2) && this.get(ax, ay + 1, az) === AR) this.arvore(ax, ay, az, 5 + (k % 2));
    }
    this.centro = [cx + 0.5, chao + 1, cz + 0.5];
    this.spawn = [cx + 0.5, chao + 1, cz - 13.5];
  }

  // ---------------------------------------------------------------- malhas
  /** Redesenha até `limite` pedaços por quadro (para não travar o Chromebook). */
  /** Desenha os pedaços sujos mais perto de (px, pz) e libera os que ficaram longe. */
  atualiza(limite = 3, px = L / 2, pz = L / 2) {
    const pcx = Math.floor(px / CH), pcz = Math.floor(pz / CH), r = this.raio;
    for (const [chave, m] of this.malhas) {
      const [cx, cz] = chave.split(",").map(Number);
      if (Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz)) > r + 1) {
        this.grupo.remove(m); m.geometry.dispose(); this.malhas.delete(chave);
      }
    }
    const perto = [];
    for (let cx = Math.max(0, pcx - r); cx <= Math.min(L / CH - 1, pcx + r); cx++)
      for (let cz = Math.max(0, pcz - r); cz <= Math.min(L / CH - 1, pcz + r); cz++) {
        const chave = cx + "," + cz;
        if (this.sujos.has(chave) || !this.malhas.has(chave) && !this.vazios?.has(chave)) perto.push([(cx - pcx) ** 2 + (cz - pcz) ** 2, cx, cz]);
      }
    perto.sort((a, b) => a[0] - b[0]);
    this.pendentes = perto.length;
    let feitos = 0;
    for (const [, cx, cz] of perto) {
      const chave = cx + "," + cz;
      this.sujos.delete(chave);
      const antiga = this.malhas.get(chave);
      if (antiga) { this.grupo.remove(antiga); antiga.geometry.dispose(); }
      const geo = this.malhaDoPedaco(cx, cz);
      if (geo) {
        const m = new THREE.Mesh(geo, this.materiais);
        this.malhas.set(chave, m);
        this.grupo.add(m);
        this.vazios?.delete(chave);
      } else { this.malhas.delete(chave); (this.vazios ||= new Set()).add(chave); }
      if (++feitos >= limite) break;
    }
  }

  malhaDoPedaco(cx, cz) {
    const pos = [], uv = [], cor = [], indO = [], indT = [];   // sólidos e recortados (folhas, vidro, água, flores)
    const x0 = cx * CH, z0 = cz * CH;
    for (let y = 1; y < H; y++) for (let z = z0; z < z0 + CH; z++) for (let x = x0; x < x0 + CH; x++) {
      const b = this.blocos[idx(x, y, z)];
      if (b === AR) continue;
      const def = BLOCOS[b];
      if (FLORES.has(b)) {                     // flor: duas folhas cruzadas, visíveis dos dois lados
        const [u0, v0, u1, v1] = uvDe(def[2]);
        for (const [ax, az, bx, bz] of [[0.15, 0.15, 0.85, 0.85], [0.85, 0.15, 0.15, 0.85], [0.85, 0.85, 0.15, 0.15], [0.15, 0.85, 0.85, 0.15]]) {
          const base = pos.length / 3;
          pos.push(x + ax, y, z + az, x + bx, y, z + bz, x + bx, y + 1, z + bz, x + ax, y + 1, z + az);
          for (let k = 0; k < 4; k++) cor.push(0.9, 0.9, 0.9);
          uv.push(u0, 1 - v1, u1, 1 - v1, u1, 1 - v0, u0, 1 - v0);
          indT.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
        continue;
      }
      for (const f of FACES) {
        const v = this.get(x + f.n[0], y + f.n[1], z + f.n[2]);
        if (!TRANSPARENTE(v) || v === b) continue;
        if (b === AGUA && v !== AR) continue;      // água só mostra a superfície com o ar
        const [u0, v0, u1, v1] = uvDe(def[f.tex]);
        const base = pos.length / 3;
        let topoAgua = 1;
        if (b === AGUA && this.get(x, y + 1, z) !== AGUA) {
          const nv = this.nivel[idx(x, y, z)];
          topoAgua = nv === 8 ? 0.9 : 0.875 - nv * 0.1;
        }
        f.cantos.forEach(([dx, dy, dz], k) => {
          pos.push(x + dx, y + (dy ? topoAgua : 0), z + dz);
          const ao = this.oclusao(x, y, z, f, k);
          const s = f.luz * (0.55 + 0.45 * ao);
          cor.push(s, s, s);
        });
        uv.push(u0, 1 - v1, u1, 1 - v1, u1, 1 - v0, u0, 1 - v0);
        (TRANSPARENTE(b) ? indT : indO).push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
    }
    if (!pos.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(cor, 3));
    g.setIndex(indO.concat(indT));
    g.addGroup(0, indO.length, 0);
    g.addGroup(indO.length, indT.length, 1);
    g.computeBoundingSphere();
    return g;
  }

  /** Sombrinha nos cantos (ambient occlusion simples): 1 = aberto, 0 = canto fechado. */
  oclusao(x, y, z, f, k) {
    const [ax, ay, az] = f.ao[k][0], [bx, by, bz] = f.ao[k][1];
    const n = f.n;
    const s1 = !TRANSPARENTE(this.get(x + n[0] + ax, y + n[1] + ay, z + n[2] + az));
    const s2 = !TRANSPARENTE(this.get(x + n[0] + bx, y + n[1] + by, z + n[2] + bz));
    const c = !TRANSPARENTE(this.get(x + n[0] + ax + bx, y + n[1] + ay + by, z + n[2] + az + bz));
    if (s1 && s2) return 0;
    return (3 - (s1 + s2 + c)) / 3;
  }

  // ---------------------------------------------------------------- mira
  /** Bloco que a câmera está mirando (até `alcance` blocos) e a face atingida. */
  mira(origem, direcao, alcance = 6) {
    let x = Math.floor(origem.x), y = Math.floor(origem.y), z = Math.floor(origem.z);
    const passo = [Math.sign(direcao.x), Math.sign(direcao.y), Math.sign(direcao.z)];
    const delta = [Math.abs(1 / direcao.x), Math.abs(1 / direcao.y), Math.abs(1 / direcao.z)];
    const prox = d => passo[d] === 0 ? Infinity : (passo[d] > 0 ? Math.floor(origem.getComponent(d)) + 1 - origem.getComponent(d) : origem.getComponent(d) - Math.floor(origem.getComponent(d))) * delta[d];
    let t = [prox(0), prox(1), prox(2)];
    let face = null, dist = 0;
    while (dist <= alcance) {
      const b = this.get(x, y, z);
      if (b !== AR && !NAO_MIRA(b) && y < H) return { x, y, z, b, face };
      const eixo = t[0] < t[1] ? (t[0] < t[2] ? 0 : 2) : (t[1] < t[2] ? 1 : 2);
      dist = t[eixo];
      t[eixo] += delta[eixo];
      if (eixo === 0) x += passo[0]; else if (eixo === 1) y += passo[1]; else z += passo[2];
      face = [0, 0, 0]; face[eixo] = -passo[eixo];
    }
    return null;
  }

  // ---------------------------------------------------------------- edições em formato compacto
  /** Edições como base64: 4 bytes por bloco (x, y, z, id). */
  exportaEdicoes() {
    const bytes = new Uint8Array(this.edicoes.size * 4);
    let i = 0;
    for (const [k, b] of this.edicoes) {
      const [x, y, z] = k.split(",").map(Number);
      bytes[i++] = x; bytes[i++] = y; bytes[i++] = z; bytes[i++] = b;
    }
    let s = "";
    for (let j = 0; j < bytes.length; j += 8192) s += String.fromCharCode(...bytes.subarray(j, j + 8192));
    return btoa(s);
  }

  /** Aplica um retrato completo das edições (corrige quem ficou dessincronizado). */
  importaEdicoes(b64) {
    const s = atob(b64);
    const novas = new Map();
    for (let i = 0; i + 3 < s.length; i += 4)
      novas.set(s.charCodeAt(i) + "," + s.charCodeAt(i + 1) + "," + s.charCodeAt(i + 2), s.charCodeAt(i + 3));
    // desfaz o que este computador tinha e o retrato não tem (volta ao terreno original)
    if ([...this.edicoes.keys()].some(k => !novas.has(k))) {
      const original = new Mundo.Gerador(this.semente);
      for (const k of this.edicoes.keys()) if (!novas.has(k)) {
        const [x, y, z] = k.split(",").map(Number);
        this.set(x, y, z, original.blocos[idx(x, y, z)], false);
      }
    }
    this.edicoes = new Map();
    for (const [k, b] of novas) {
      const [x, y, z] = k.split(",").map(Number);
      this.set(x, y, z, b, false);
      this.edicoes.set(k, b);
    }
  }
}

/** Só gera o terreno (sem malhas), para consultar o mundo original. */
Mundo.Gerador = class {
  constructor(semente) {
    const m = Object.create(Mundo.prototype);
    m.blocos = new Uint8Array(L * L * H);
    m.semente = semente;
    m.gera();
    this.blocos = m.blocos;
  }
};

// faces: normal, cantos (ordem anti-horária vista de fora), índice da textura (1 topo, 2 lado, 3 baixo), luz
const FACES = [
  { n: [0, 1, 0], tex: 1, luz: 1.0, cantos: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { n: [0, -1, 0], tex: 3, luz: 0.5, cantos: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [1, 0, 0], tex: 2, luz: 0.8, cantos: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { n: [-1, 0, 0], tex: 2, luz: 0.8, cantos: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { n: [0, 0, 1], tex: 2, luz: 0.65, cantos: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { n: [0, 0, -1], tex: 2, luz: 0.65, cantos: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
];
// vizinhos de cada canto para a sombrinha: dois eixos da face, com o sinal do canto
for (const f of FACES) {
  const eixos = [0, 1, 2].filter(e => f.n[e] === 0);
  f.ao = f.cantos.map(c => eixos.map(e => { const v = [0, 0, 0]; v[e] = c[e] ? 1 : -1; return v; }));
}

// ---------------------------------------------------------------- ruído determinístico
export function hashTexto(t) {
  let h = 2166136261;
  for (const ch of String(t)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function aleatorio(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
function ruidoInteiro(x, z, s) {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function valorSuave3(x, y, z, s) {
  const a = valorSuave(x, z + y * 31.7, s), b = valorSuave(x + 57.3, z + (y + 1) * 31.7, s);
  const t = y - Math.floor(y);
  return a + (b - a) * t * t * (3 - 2 * t);
}
function valorSuave(x, z, s) {
  const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = ruidoInteiro(xi, zi, s), b = ruidoInteiro(xi + 1, zi, s), c = ruidoInteiro(xi, zi + 1, s), d = ruidoInteiro(xi + 1, zi + 1, s);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}


/** Cubo de um bloco só (para a mão em primeira pessoa e os ícones 3D). */
export function geometriaBloco(id) {
  const def = BLOCOS[id];
  const pos = [], uv = [], cor = [], ind = [];
  for (const f of FACES) {
    const [u0, v0, u1, v1] = uvDe(def[f.tex]);
    const base = pos.length / 3;
    f.cantos.forEach(([dx, dy, dz]) => { pos.push(dx - 0.5, dy - 0.5, dz - 0.5); cor.push(f.luz, f.luz, f.luz); });
    uv.push(u0, 1 - v1, u1, 1 - v1, u1, 1 - v0, u0, 1 - v0);
    ind.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(cor, 3));
  g.setIndex(ind);
  return g;
}
