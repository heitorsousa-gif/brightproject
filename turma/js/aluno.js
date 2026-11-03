// Alunos: uniforme da escola Bright desenhado em alta resolução e o boneco 3D (estilo Minecraft).
import * as THREE from "../vendor/three.module.min.js";

export const OPCOES = {
  camisa: { branca: "Camisa branca", polo: "Polo preta" },
  baixo: { calca: "Calça preta", bermuda: "Bermuda preta", saia: "Saia amarela" },
  pele: ["#f3cfb0", "#e2b48c", "#c68f63", "#a06c45", "#7a4c2e", "#4f301d"],
  cabeloCor: ["#1b1311", "#3b2417", "#6b4423", "#a8743f", "#e2c27a", "#a8401f"],
  cabelo: { curto: "Curto", comprido: "Comprido", cacheado: "Cacheado", coque: "Coque", raspado: "Raspado" },
};

export function aparenciaAleatoria() {
  const pega = l => l[Math.floor(Math.random() * l.length)];
  return {
    camisa: pega(Object.keys(OPCOES.camisa)), baixo: pega(Object.keys(OPCOES.baixo)),
    pele: Math.floor(Math.random() * OPCOES.pele.length), cabeloCor: Math.floor(Math.random() * OPCOES.cabeloCor.length),
    cabelo: pega(Object.keys(OPCOES.cabelo)),
  };
}

/** Garante que uma aparência vinda da rede só tenha valores conhecidos. */
export function limpaAparencia(a) {
  const ok = (v, lista) => (lista.includes(v) ? v : lista[0]);
  a = a && typeof a === "object" ? a : {};
  const num = (v, n) => (Number.isInteger(v) && v >= 0 && v < n ? v : 0);
  return {
    camisa: ok(a.camisa, Object.keys(OPCOES.camisa)), baixo: ok(a.baixo, Object.keys(OPCOES.baixo)),
    pele: num(a.pele, OPCOES.pele.length), cabeloCor: num(a.cabeloCor, OPCOES.cabeloCor.length),
    cabelo: ok(a.cabelo, Object.keys(OPCOES.cabelo)),
  };
}

// ---------------------------------------------------------------- textura (skin 64x64 em escala 4)
const E = 4;               // pixels de textura por pixel de skin
const TAM = 64 * E;
// regiões do modelo clássico de skin: [u, v, largura, altura, profundidade]
const PARTES = {
  cabeca: [0, 0, 8, 8, 8], corpo: [16, 16, 8, 12, 4], bracoD: [40, 16, 4, 12, 4], bracoE: [32, 48, 4, 12, 4],
  pernaD: [0, 16, 4, 12, 4], pernaE: [16, 48, 4, 12, 4], saia: [0, 32, 9, 6, 5], chapeu: [32, 0, 8, 8, 8],
};

function faces([u, v, w, h, d]) {
  return {
    topo: [u + d, v, w, d], baixo: [u + d + w, v, w, d], dir: [u, v + d, d, h],
    frente: [u + d, v + d, w, h], esq: [u + d + w, v + d, d, h], tras: [u + d + w + d, v + d, w, h],
  };
}

function escurece(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const c = s => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * f)));
  return `rgb(${c(16)},${c(8)},${c(0)})`;
}

export function desenhaSkin(ap) {
  ap = limpaAparencia(ap);
  const cv = document.createElement("canvas");
  cv.width = cv.height = TAM;
  const g = cv.getContext("2d");
  const pele = OPCOES.pele[ap.pele], cabelo = OPCOES.cabeloCor[ap.cabeloCor];
  const preto = "#1c1c20", branco = "#f4f5f7", amarelo = "#f2c12e";
  const camisaCor = ap.camisa === "polo" ? preto : branco;
  const ret = (x, y, w, h, cor) => { g.fillStyle = cor; g.fillRect(x * E, y * E, w * E, h * E); };
  const retFino = (x, y, w, h, cor) => { g.fillStyle = cor; g.fillRect(x, y, w, h); };   // em pixels de textura
  const pinta = (parte, cor) => { for (const [x, y, w, h] of Object.values(faces(PARTES[parte]))) ret(x, y, w, h, cor); };
  const textura = (parte, cor, var1) => {   // tecido com leve variação
    for (const [x, y, w, h] of Object.values(faces(PARTES[parte]))) {
      ret(x, y, w, h, cor);
      for (let i = 0; i < w * h * 3; i++) {
        const px = x * E + ((i * 37) % (w * E)), py = y * E + ((i * 53) % (h * E));
        retFino(px, py, 1, 1, var1);
      }
    }
  };

  // ---- cabeça
  pinta("cabeca", pele);
  const cab = faces(PARTES.cabeca);
  ret(...cab.topo, cabelo);
  const [fx, fy] = cab.frente;
  // cabelo nas laterais e atrás conforme o estilo
  const altCabelo = { curto: 2, comprido: 7, cacheado: 3, coque: 2, raspado: 1 }[ap.cabelo];
  for (const f of ["dir", "esq", "tras"]) {
    const [x, y, w] = cab[f];
    ret(x, y, w, f === "tras" ? Math.max(altCabelo, 3) : altCabelo, cabelo);
  }
  ret(fx, fy, 8, ap.cabelo === "raspado" ? 1 : 2, cabelo);           // franja
  if (ap.cabelo === "comprido") { ret(fx, fy + 2, 1, 5, cabelo); ret(fx + 7, fy + 2, 1, 5, cabelo); }
  if (ap.cabelo === "cacheado") cachos(g, faces(PARTES.chapeu), cabelo);
  if (ap.cabelo === "coque") { const [x, y] = cab.tras; ret(x + 3, y, 2, 2, escurece(cabelo, 0.8)); }
  // rosto
  retFino(fx * E + 4, (fy + 3) * E + 1, E * 3 - 4, E - 2, escurece(cabelo, 1));     // sobrancelhas
  retFino((fx + 5) * E, (fy + 3) * E + 1, E * 3 - 4, E - 2, escurece(cabelo, 1));
  ret(fx + 1, fy + 4, 2, 1, "#ffffff"); ret(fx + 5, fy + 4, 2, 1, "#ffffff");      // olhos
  ret(fx + 2, fy + 4, 1, 1, "#2b2b33"); ret(fx + 5, fy + 4, 1, 1, "#2b2b33");
  retFino((fx + 2) * E + 1, (fy + 4) * E + 1, 2, 2, "#ffffff");
  retFino((fx + 5) * E + 1, (fy + 4) * E + 1, 2, 2, "#ffffff");
  ret(fx + 3, fy + 5, 2, 1, escurece(pele, 0.85));                                  // nariz
  ret(fx + 3, fy + 6, 2, 1, "#9b4a4a");                                              // boca

  // ---- camisa (corpo e mangas curtas)
  textura("corpo", camisaCor, ap.camisa === "polo" ? "#26262b" : "#e6e8ec");
  const corpo = faces(PARTES.corpo);
  const [cx, cy] = corpo.frente;
  if (ap.camisa === "polo") {
    ret(cx + 2, cy, 4, 1, "#2e2e34"); ret(cx + 3, cy + 1, 2, 2, "#2e2e34");          // gola e carcela
    retFino((cx + 3) * E + 6, (cy + 1) * E + 2, 3, 3, amarelo); retFino((cx + 3) * E + 6, (cy + 2) * E + 2, 3, 3, amarelo);
    ret(cx + 1, cy, 1, 1, "#3a3a40"); ret(cx + 6, cy, 1, 1, "#3a3a40");
  } else {
    ret(cx + 3, cy, 2, 1, pele);                                                    // gola careca
    retFino((cx + 2) * E, (cy + 1) * E - 2, 4 * E, 2, "#d5d8dc");
  }
  // logo: "bright" + abelha no peito (lado esquerdo do aluno = direita de quem olha)
  logoBright(g, cx * E + 5, (cy + 3) * E, ap.camisa === "polo" ? amarelo : preto);   // centralizado no peito
  for (const b of ["bracoD", "bracoE"]) {
    pinta(b, pele);
    for (const f of ["frente", "tras", "dir", "esq"]) { const [x, y, w] = faces(PARTES[b])[f]; ret(x, y, w, 4, camisaCor); }
    const [x, y, w] = faces(PARTES[b]).topo; ret(x, y, w, 4, camisaCor);
    if (ap.camisa === "polo") for (const f of ["frente", "tras", "dir", "esq"]) { const [x, y2, w] = faces(PARTES[b])[f]; ret(x, y2 + 3, w, 1, "#2e2e34"); }
  }

  // ---- parte de baixo
  const meiaETenis = perna => {
    const fs = faces(PARTES[perna]);
    for (const f of ["frente", "tras", "dir", "esq"]) {
      const [x, y, w, h] = fs[f];
      ret(x, y + h - 2, w, 2, preto);                                // tênis
      retFino(x * E, (y + h) * E - 3, w * E, 3, "#e9e9e9");           // sola
      if (ap.baixo !== "calca") ret(x, y + h - 4, w, 2, branco);     // meia
    }
    ret(...fs.baixo, "#e9e9e9");
  };
  for (const p of ["pernaD", "pernaE"]) {
    const fs = faces(PARTES[p]);
    if (ap.baixo === "calca") textura(p, preto, "#26262b");
    else {
      pinta(p, pele);
      if (ap.baixo === "bermuda") for (const f of ["frente", "tras", "dir", "esq"]) { const [x, y, w] = fs[f]; ret(x, y, w, 6, preto); }
      if (ap.baixo === "bermuda") ret(...fs.topo, preto);
    }
    meiaETenis(p);
  }
  // barra da camisa sobre a parte de baixo
  for (const f of ["frente", "tras", "dir", "esq"]) { const [x, y, w, h] = corpo[f]; ret(x, y + h - 1, w, 1, ap.baixo === "saia" ? amarelo : preto); }
  // saia (peça própria em volta do quadril, com pregas)
  if (ap.baixo === "saia") {
    textura("saia", amarelo, "#f7cf45");
    for (const [x, y, w, h] of Object.values(faces(PARTES.saia)))
      for (let i = 1; i < w; i += 2) retFino((x + i) * E, (y + 1) * E, 2, (h - 1) * E, "#d9a71f");
  }
  return cv;
}

/** Cachos: bolinhas de cabelo com sombra e brilho, cobrindo topo, lados e nuca; na frente só a franja. */
function cachos(g, fs, cor) {
  // cachos em pixel art (como numa skin do Minecraft): cada cachinho é um bloco 2x2 de pixels com
  // um lado claro e outro escuro, desencontrados a cada linha; a franja tem a borda irregular
  const escuro = escurece(cor, 0.6), claro = escurece(cor, 1.3), base = cor, fundo = escurece(cor, 0.78);
  let semente = 7;
  const r = () => ((semente = (semente * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (const [nome, [u, v, w, h]] of Object.entries(fs)) {
    if (nome === "baixo") continue;
    for (let px = 0; px < w; px++) {
      // até onde o cabelo desce em cada coluna
      let ate = h;
      if (nome === "frente") ate = (px === 0 || px === w - 1) ? 4 + Math.round(r()) : 2 + Math.round(r());
      else if (nome !== "topo" && nome !== "tras") ate = h - 2 + Math.round(r());
      for (let py = 0; py < ate; py++) {
        const desloca = Math.floor(py / 2) % 2;
        const qx = (px + desloca) % 2, qy = py % 2;
        let c = qx === 0 && qy === 0 ? claro : qx === 1 && qy === 1 ? escuro : base;
        if (r() < 0.12) c = fundo;
        g.fillStyle = c;
        g.fillRect((u + px) * E, (v + py) * E, E, E);
      }
    }
  }
}

/** Logotipo do uniforme: abelhinha e a palavra "bright" (fonte de 3x5 em pixels de textura). */
export function logoBright(g, x, y, corTexto) {
  const abelha = ["..WW.WW..", ".WWWWWWW.", "..YKYKY..", ".YKYKYKY.", "KYKYKYKYK", ".YKYKYKY.", "..YKYKY..", "....K...."];
  const c = { W: "#cfefff", Y: "#f6c22d", K: "#1d1d1f" };
  abelha.forEach((l, j) => [...l].forEach((ch, i) => { if (c[ch]) { g.fillStyle = c[ch]; g.fillRect(x + 5 + i, y + j, 1, 1); } }));
  const fonte = {
    b: ["100", "100", "110", "101", "110"], r: ["000", "000", "110", "100", "100"], i: ["010", "000", "010", "010", "010"],
    g: ["000", "011", "101", "011", "001", "110"], h: ["100", "100", "110", "101", "101"], t: ["010", "111", "010", "010", "011"],
  };
  let cx = x, cy = y + 10;
  g.fillStyle = corTexto;
  for (const ch of "bright") {
    fonte[ch].forEach((l, j) => [...l].forEach((bit, i) => { if (bit === "1") g.fillRect(cx + i, cy + j, 1, 1); }));
    cx += ch === "i" ? 2 : 4;
  }
}

// ---------------------------------------------------------------- boneco 3D
const PX = 1.8 / 32;   // tamanho de 1 pixel da skin em blocos

function caixa(parte, w, h, d, tex) {
  const [u0, v0] = PARTES[parte];
  const fs = faces([u0, v0, w, h, d]);
  const hx = w / 2 * PX, hy = h / 2 * PX, hz = d / 2 * PX;
  const pos = [], uv = [], ind = [];
  const quad = (cantos, [fu, fv, fw, fh]) => {
    const b = pos.length / 3;
    cantos.forEach(c => pos.push(c[0] * hx, c[1] * hy, c[2] * hz));
    const U0 = fu * E / TAM, U1 = (fu + fw) * E / TAM, V0 = 1 - (fv + fh) * E / TAM, V1 = 1 - fv * E / TAM;
    uv.push(U0, V0, U1, V0, U1, V1, U0, V1);
    ind.push(b, b + 1, b + 2, b, b + 2, b + 3);
  };
  // frente em -Z; lado direito do aluno em +X (ver comentário no README da turma)
  quad([[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], fs.frente);
  quad([[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], fs.tras);
  quad([[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], fs.dir);
  quad([[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], fs.esq);
  quad([[1, 1, -1], [-1, 1, -1], [-1, 1, 1], [1, 1, 1]], fs.topo);
  quad([[1, -1, 1], [-1, -1, 1], [-1, -1, -1], [1, -1, -1]], fs.baixo);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(ind);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, tex);
}

function etiqueta(texto) {
  const cv = document.createElement("canvas");
  const g = cv.getContext("2d");
  g.font = "bold 40px sans-serif";
  const w = Math.ceil(g.measureText(texto).width) + 28;
  cv.width = w; cv.height = 56;
  g.font = "bold 40px sans-serif";
  g.fillStyle = "rgba(0,0,0,0.45)";
  g.fillRect(0, 0, w, 56);
  g.fillStyle = "#ffffff";
  g.textBaseline = "middle";
  g.fillText(texto, 14, 30);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: true, transparent: true }));
  sp.scale.set(w / 56 * 0.3, 0.3, 1);
  return sp;
}

const GEO_ASA = new THREE.PlaneGeometry(7 * PX, 15 * PX).translate(0, -7.5 * PX, 0);
const MAT_ASA = new THREE.MeshLambertMaterial({ color: 0x9b8fd6, side: THREE.DoubleSide, transparent: true, opacity: 0.92 });

export class Boneco {
  constructor(aparencia, nome = "") {
    this.grupo = new THREE.Group();
    this.fase = 0;
    this.nome = null;
    this.setAparencia(aparencia);
    this.setNome(nome);
  }

  setAparencia(ap) {
    this.aparencia = limpaAparencia(ap);
    const chave = JSON.stringify(this.aparencia);
    if (chave === this._chave) return;
    this._chave = chave;
    if (this.corpo) { this.grupo.remove(this.corpo); this.material.map.dispose(); }
    const tex = new THREE.CanvasTexture(desenhaSkin(this.aparencia));
    tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.material = new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5 });
    const m = this.material;
    const c = new THREE.Group();
    // pivôs: quadril (pernas), ombros (braços), pescoço (cabeça); origem nos pés
    const peca = (parte, w, h, d, px, py, pz, pivoY) => {
      const piv = new THREE.Group();
      piv.position.set(px * PX, pivoY * PX, pz * PX);
      const mesh = caixa(parte, w, h, d, m);
      mesh.position.y = (py - pivoY) * PX;
      piv.add(mesh);
      c.add(piv);
      return piv;
    };
    this.pernaD = peca("pernaD", 4, 12, 4, 2, 6, 0, 12);
    this.pernaE = peca("pernaE", 4, 12, 4, -2, 6, 0, 12);
    this.tronco = peca("corpo", 8, 12, 4, 0, 18, 0, 12);
    this.bracoD = peca("bracoD", 4, 12, 4, 6, 18, 0, 22);
    this.bracoE = peca("bracoE", 4, 12, 4, -6, 18, 0, 22);
    this.cabeca = peca("cabeca", 8, 8, 8, 0, 28, 0, 24);
    if (this.aparencia.cabelo === "cacheado") {             // volume dos cachos (camada de fora, um pouco maior)
      const vol = caixa("chapeu", 8, 8, 8, m);
      vol.scale.setScalar(1.12);
      vol.position.y = 4 * PX + 0.4 * PX;
      this.cabeca.add(vol);
    }
    if (this.aparencia.baixo === "saia") {
      const s = caixa("saia", 9, 6, 5, m);
      s.position.y = 10.5 * PX;
      c.add(s);
    }
    // asas do Modo Voo (aparecem só voando)
    this.asas = new THREE.Group();
    for (const lado of [1, -1]) {
      const asa = new THREE.Mesh(GEO_ASA, MAT_ASA);
      asa.position.set(lado * 2 * PX, 5 * PX, 2.4 * PX);
      asa.rotation.set(0.12, lado * 0.35, lado * 0.22);
      this.asas.add(asa);
    }
    this.asas.visible = false;
    this.tronco.add(this.asas);
    this.corpo = c;
    this.grupo.add(c);
  }

  setNome(nome) {
    if (nome === this.nome) return;
    this.nome = nome;
    if (this.placa) { this.grupo.remove(this.placa); this.placa.material.map.dispose(); }
    if (!nome) { this.placa = null; return; }
    this.placa = etiqueta(nome);
    this.placa.position.y = 2.15;
    this.grupo.add(this.placa);
  }

  fazEmote(nome) { this.emote = nome; this.tEmote = 0; }
  bate() { this.golpe = 1; }
  machuca() { this.dor = 0.35; }

  /** Anda (balança braços e pernas conforme a velocidade), vira a cabeça, faz emotes e golpes. */
  anima(dt, velocidade, pitch = 0, voando = false, agachado = false) {
    this.fase += dt * Math.min(velocidade, 6) * 2.2;
    const amp = Math.min(1, velocidade / 4) * 0.7 * (voando ? 0.2 : 1);
    const a = Math.sin(this.fase) * amp;
    this.pernaD.rotation.x = a; this.pernaE.rotation.x = -a;
    this.bracoD.rotation.set(-a, 0, 0); this.bracoE.rotation.set(a, 0, 0);
    this.cabeca.rotation.x = pitch * 0.8;
    this.tronco.rotation.x = agachado ? -0.45 : 0;     // o boneco olha para -z: ângulo negativo inclina para a frente
    this.corpo.position.y = agachado ? -0.12 : 0;
    this.asas.visible = voando;
    if (voando) this.asas.children.forEach((a, i) => (a.rotation.z = (i ? -1 : 1) * (0.22 + Math.sin(this.fase * 0.5 + performance.now() / 260) * 0.08)));
    // emotes (3 s)
    if (this.emote) {
      this.tEmote += dt;
      const t = this.tEmote;
      if (velocidade > 1.5 || t > 3.2) this.emote = null;
      // ângulo x positivo leva o braço para a FRENTE do boneco (ele olha para -z)
      else if (this.emote === "67") {               // as duas mãos para a frente, subindo e descendo alternadas
        const s = Math.sin(t * 9) * 0.38;
        this.bracoD.rotation.set(1.25 + s, 0, -0.15); this.bracoE.rotation.set(1.25 - s, 0, 0.15);
      } else if (this.emote === "tchau") {
        this.bracoD.rotation.set(2.7, 0, Math.sin(t * 10) * 0.45);
      } else if (this.emote === "danca") {
        const s = Math.sin(t * 7);
        this.bracoD.rotation.set(2.5, 0, s * 0.5); this.bracoE.rotation.set(2.5, 0, s * 0.5);
        this.corpo.rotation.z = s * 0.12; this.pernaD.rotation.x = s * 0.4; this.pernaE.rotation.x = -s * 0.4;
      } else if (this.emote === "jamal") {         // passinho: pés abrindo e fechando, braços cruzando na frente
        const s = Math.sin(t * 8), c = Math.sin(t * 16);
        this.pernaD.rotation.set(0, 0, 0.35 * Math.max(0, s)); this.pernaE.rotation.set(0, 0, -0.35 * Math.max(0, -s));
        this.bracoD.rotation.set(1.1 + c * 0.25, 0, -0.55 * s); this.bracoE.rotation.set(1.1 - c * 0.25, 0, -0.55 * s);
        this.corpo.rotation.z = s * 0.1; this.corpo.position.y = -Math.abs(c) * 0.06;
      } else if (this.emote === "palmas") {
        const s = (Math.sin(t * 14) + 1) / 2;
        this.bracoD.rotation.set(1.4, 0, -0.42 * s - 0.08); this.bracoE.rotation.set(1.4, 0, 0.42 * s + 0.08);   // mãos se encontram no meio
      }
    }
    if (this.emote !== "danca" && this.emote !== "jamal") this.corpo.rotation.z = 0;
    if (this.emote !== "jamal") { this.pernaD.rotation.z = 0; this.pernaE.rotation.z = 0; }
    // golpe: o braço direito bate para a frente
    if (this.golpe > 0) {
      this.golpe = Math.max(0, this.golpe - dt * 4);
      this.bracoD.rotation.x = Math.sin((1 - this.golpe) * Math.PI) * 1.6;
    }
    // vermelho por um instante ao levar golpe
    if (this.dor > 0) { this.dor -= dt; this.material.color.setRGB(1, 0.45, 0.45); }
    else if (this.dor !== undefined) { this.dor = undefined; this.material.color.setRGB(1, 1, 1); }
  }

  libera() {
    this.grupo.traverse(o => { if (o.geometry && o.geometry !== GEO_ASA) o.geometry.dispose(); });
    if (this.material) this.material.map.dispose();
    if (this.placa) this.placa.material.map.dispose();
  }
}


/** Braço direito do aluno para a visão em primeira pessoa (mesma textura do uniforme). */
export function criaBraco(aparencia) {
  const tex = new THREE.CanvasTexture(desenhaSkin(aparencia));
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return caixa("bracoD", 4, 12, 4, new THREE.MeshLambertMaterial({ map: tex }));
}
