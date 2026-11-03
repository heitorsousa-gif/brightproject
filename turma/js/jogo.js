// CajuCraft da Turma: tela de entrada, controles, física, construção e jogadores da sala.
import * as THREE from "../vendor/three.module.min.js";
import { AGUA, AR, BLOCOS, FLORES, PALETA_INICIAL, PASSAVEL, QUEBRAVEL, icone } from "./blocos.js";
import { Abelhas, Vagalumes, claridade, corDoCeu, horaDoDia } from "./efeitos.js";
import { Mundo, L, H, geometriaBloco } from "./mundo.js";
import { Boneco, OPCOES, aparenciaAleatoria, criaBraco, limpaAparencia } from "./aluno.js";
import { BROKERS, Rede, leCodigo, novoCodigo, novoId } from "./rede.js";
import { BALAO, Combate, iconeBalao } from "./combate.js";

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const guarda = {
  get(k) { try { return JSON.parse(localStorage.getItem("cct_" + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem("cct_" + k, JSON.stringify(v)); } catch { /* aba anônima */ } },
};

// ================================================================= entrada
let aparencia = limpaAparencia(guarda.get("aparencia") || aparenciaAleatoria());
$("nome").value = guarda.get("nome") || "";
if (params.get("sala")) $("codigo").value = params.get("sala").toUpperCase();

const FRASES = ["Boas férias!", "Feito pela turma!", "Agora com abelhas!", "Bright!", "Cuidado com o balão!", "100% caju!",
  "Também tem vaga-lume!", "Minere com cuidado!", "Construa junto!", "Sem lag no Chromebook!"];
$("splash").textContent = FRASES[Math.floor(Math.random() * FRASES.length)];
const SENHA_PROFESSOR = 2504397398;           // hash da senha de criação de mundo
function hashSenha(t) {
  let h = 2166136261;
  for (const ch of "cajucraft-turma:" + t) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}

// fundo do menu: um mundo girando devagar, como a tela inicial do Minecraft
const fundo = (() => {
  const cv = $("fundo");
  let r, cena, cam, m, ativo = true, ang = 0;
  try {
    r = new THREE.WebGLRenderer({ canvas: cv, antialias: false });
    r.setPixelRatio(0.75);
    m = new Mundo("BOASFERIAS");
    m.raio = 3;
    cena = new THREE.Scene();
    cena.background = new THREE.Color(0x8fd0f2);
    cena.fog = new THREE.Fog(0x8fd0f2, 25, 46);
    cena.add(m.grupo, new THREE.AmbientLight(0xffffff, 1.5));
    cam = new THREE.PerspectiveCamera(70, 1, 0.1, 90);
    const [cx, cy, cz] = m.centro;
    do m.atualiza(64, cx, cz); while (m.pendentes > 0);
    const anima = () => {
      if (!ativo) return;
      const w = innerWidth, h = innerHeight;
      if (cv.width !== Math.floor(w * 0.75)) { r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
      ang += 0.0016;
      cam.position.set(cx + Math.sin(ang) * 16, cy + 9, cz + Math.cos(ang) * 16);
      cam.lookAt(cx, cy + 5, cz);
      r.render(cena, cam);
      requestAnimationFrame(anima);
    };
    requestAnimationFrame(anima);
  } catch { /* sem WebGL no menu: fica o fundo azul */ }
  return { para() { ativo = false; r?.dispose(); m = null; } };
})();

function montaOpcoes() {
  const grupo = (id, itens, chave) => {
    $(id).innerHTML = "";
    for (const [valor, rotulo] of itens) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = typeof rotulo === "string" && rotulo.startsWith("#") ? "cor" : "op";
      if (b.className === "cor") b.style.background = rotulo; else b.textContent = rotulo;
      b.setAttribute("aria-pressed", String(aparencia[chave] === valor));
      b.onclick = () => { aparencia[chave] = valor; guarda.set("aparencia", aparencia); montaOpcoes(); previa.setAparencia(aparencia); };
      $(id).appendChild(b);
    }
  };
  grupo("opCamisa", Object.entries(OPCOES.camisa), "camisa");
  grupo("opBaixo", Object.entries(OPCOES.baixo), "baixo");
  grupo("opCabelo", Object.entries(OPCOES.cabelo), "cabelo");
  grupo("opCabeloCor", OPCOES.cabeloCor.map((c, i) => [i, c]), "cabeloCor");
  grupo("opPele", OPCOES.pele.map((c, i) => [i, c]), "pele");
  const gr = guarda.get("graficos") || "normal";
  $("opGraficos").innerHTML = "";
  for (const [v, t] of [["leve", "Leve"], ["normal", "Normal"], ["longe", "Longe"]]) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "op"; b.textContent = t;
    b.setAttribute("aria-pressed", String(gr === v));
    b.onclick = () => { guarda.set("graficos", v); montaOpcoes(); };
    $("opGraficos").appendChild(b);
  }
}

// prévia 3D girando
const previa = (() => {
  const cv = $("previa");
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, alpha: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  const cena = new THREE.Scene();
  cena.add(new THREE.AmbientLight(0xffffff, 1.6));
  const sol = new THREE.DirectionalLight(0xffffff, 1.4); sol.position.set(2, 3, -3); cena.add(sol);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  cam.position.set(0, 1.15, -4.6); cam.lookAt(0, 0.95, 0);
  let boneco = new Boneco(aparencia);
  cena.add(boneco.grupo);
  let ativo = true;
  const anima = t => {
    if (!ativo) return;
    const w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== w || cv.height !== h) { r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    boneco.grupo.rotation.y = Math.sin(t / 1600) * 0.9;
    boneco.anima(1 / 60, 2.2);
    r.render(cena, cam);
    requestAnimationFrame(anima);
  };
  requestAnimationFrame(anima);
  return {
    setAparencia(ap) { boneco.setAparencia(ap); },
    para() { ativo = false; r.dispose(); },
  };
})();
montaOpcoes();

function erro(t) { $("erro").textContent = t; }
function nomeValido() {
  const n = $("nome").value.trim().replace(/\s+/g, " ");
  if (n.length < 2) { erro("Escreva seu nome (pelo menos 2 letras)."); $("nome").focus(); return null; }
  guarda.set("nome", n);
  return n.slice(0, 16);
}
function urlBroker(indice) {
  return params.get("broker") || BROKERS[Math.min(indice, BROKERS.length - 1)];
}

$("criar").onclick = async () => {
  const nome = nomeValido(); if (!nome) return;
  if (hashSenha($("senha").value.trim()) !== SENHA_PROFESSOR) { erro("Senha do professor errada."); $("senha").focus(); return; }
  erro("Criando a sala…");
  for (let b = 0; b < BROKERS.length; b++) {     // usa o primeiro servidor de mensagens que responder
    const sala = novoCodigo(b);
    try { await inicia({ nome, sala, url: urlBroker(b), criar: true }); return; }
    catch (e) { erro(`Servidor ${b + 1} não respondeu, tentando outro…`); }
  }
  erro("Não consegui falar com nenhum servidor de mensagens. Confira a internet.");
};
$("entrar").onclick = async () => {
  const nome = nomeValido(); if (!nome) return;
  const c = leCodigo($("codigo").value);
  if (!c) { erro("O código tem 4 letras e 1 número, como ABCD1."); $("codigo").focus(); return; }
  erro("Entrando na sala " + c.sala + "…");
  try { await inicia({ nome, sala: c.sala, url: urlBroker(c.broker), criar: false }); }
  catch (e) { erro(e.message); }
};
$("codigo").addEventListener("keydown", e => { if (e.key === "Enter") $("entrar").click(); });

// ================================================================= jogo
let mundo, rede, renderer, cena, camera, eu, meuBoneco;
const outros = new Map();       // id -> {boneco, alvo, rot, v, f}
const teclas = new Set();
let selecionado = 0, paleta = guarda.get("paleta") || PALETA_INICIAL.slice();
let travado = false, terceiraPessoa = false, chatAberto = false;
let modo = "sobrevivencia";                 // o professor troca para "criativo" com /criativo
const inventario = new Map();               // id do bloco -> quantidade (sobrevivência)
let vida = 20, abelhas, vagalumes;
let combate;
let cenaMao, cameraMao, mao, braco, blocoMao, blocoMaoId = -1, balanco = 0, passos = 0;

// tempo (s) para quebrar cada bloco com a mão; o que cai quando quebra
const DUREZA = { 1: 0.6, 2: 0.5, 3: 2.2, 4: 0.5, 5: 1.4, 6: 0.25, 7: 1.2, 8: 2.0, 9: 0.3, 13: 2.0, 14: 0.6, 18: 2.4,
  19: 1.0, 23: 1.2, 24: 0.4, 26: 2.6, 27: 2.8, 28: 3.0, 29: 3.4, 30: 0.05, 31: 0.05 };
const SOLTA = { 1: 2, 3: 13, 9: 0, 6: 0 };   // grama vira terra, pedra vira pedregulho, vidro e folhas somem
const RECEITAS = [
  { faz: [7, 4], pede: [[5, 1]], nome: "4 Tábuas" },
  { faz: [23, 1], pede: [[7, 3], [26, 1]], nome: "Estante" },
  { faz: [9, 2], pede: [[4, 2], [26, 1]], nome: "2 Vidros (areia + carvão)" },
  { faz: [8, 4], pede: [[13, 4]], nome: "4 Tijolos" },
  { faz: [18, 4], pede: [[13, 2], [4, 2]], nome: "4 Concretos" },
  { faz: [24, 2], pede: [[7, 1], [26, 1]], nome: "2 Luminárias" },
  { faz: [10, 2], pede: [[30, 2]], nome: "2 Lãs amarelas (flores amarelas)" },
  { faz: [16, 2], pede: [[31, 2]], nome: "2 Lãs vermelhas (flores vermelhas)" },
  { faz: [12, 1], pede: [[10, 1], [16, 1]], nome: "Lã branca" },
  { faz: [11, 2], pede: [[12, 1], [26, 1]], nome: "2 Lãs pretas" },
  { faz: [19, 1], pede: [[14, 1], [28, 1]], nome: "Bloco Bright (colmeia + ouro)" },
  { faz: [14, 2], pede: [[30, 1], [31, 1], [7, 1]], nome: "2 Colmeias" },
];
const criativo = () => modo === "criativo";
const quantos = id => (id === BALAO ? (combate?.podeBrigar() ? combate.baloes : 0) : criativo() ? Infinity : inventario.get(id) || 0);
const nomeItem = id => (id === BALAO ? "Balão d'água" : BLOCOS[id]?.[0] || "");
const iconeItem = (id, t) => (id === BALAO ? iconeBalao(t) : icone(id, t));
function ganha(id, n = 1) {
  if (!id || criativo()) return;
  inventario.set(id, (inventario.get(id) || 0) + n);
  if (!paleta.includes(id)) {                 // entra na barra no primeiro espaço vazio
    const vazio = paleta.findIndex(b => !quantos(b));
    if (vazio >= 0) paleta[vazio] = id;
  }
  montaBarra();
}
function gasta(id) {
  if (criativo()) return true;
  const n = inventario.get(id) || 0;
  if (n <= 0) return false;
  inventario.set(id, n - 1);
  montaBarra();
  return true;
}

async function inicia({ nome, sala, url, criar }) {
  const id = novoId();
  mundo = new Mundo(sala);
  rede = new Rede({
    url, sala, id, nome, aparencia, criar,
    mundo: () => ({ exporta: () => mundo.exportaEdicoes(), importa: d => mundo.importaEdicoes(d) }),
    ganchos: {
      status: t => { $("status").textContent = t; },
      edicao: (x, y, z, b) => { if (b === AR || BLOCOS[b]) mundo.set(x, y, z, b); },
      chat: m => mensagem(m.aviso ? "" : m.nome, m.texto, !m.id, m.aviso),
      jogadores: () => {},
      host: sim => { if (sim && !criar) mensagem("", "Você agora é o anfitrião da sala.", true); },
      trava: sim => { travado = sim; $("travado").classList.toggle("esconde", !sim); },
      modo: m => trocaModo(m),
      combate: sim => { combate?.libera(sim); ajustaBalao(); },
      evento: m => combate?.recebe(m),
      expulso: () => { alert("O professor tirou você da sala."); location.reload(); },
    },
  });
  await rede.conecta();
  if (!criar && !(await rede.esperaSala())) {
    rede.cli.end(true);
    throw new Error(`Não achei a sala ${sala}. Confira o código ou peça para o professor criar de novo.`);
  }
  previa.para();
  fundo.para();
  $("entrada").classList.add("esconde");
  $("tela").classList.remove("esconde");
  $("hud").classList.remove("esconde");
  history.replaceState(null, "", "?sala=" + sala + (params.get("broker") ? "&broker=" + encodeURIComponent(params.get("broker")) : ""));
  montaCena();
  eu = { pos: new THREE.Vector3(...mundo.spawn), vel: new THREE.Vector3(), yaw: Math.PI, pitch: 0, chao: false, voando: false, nome, caiuDe: null };
  if (!criativo()) paleta = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  montaBarra();
  montaInventario();
  mensagem("", criar ? `Sala criada! Código: ${sala}. Mostre para a turma.` : `Você entrou na sala ${sala}.`, true);
  if (criar) aviso(`Código da sala: ${sala}`, 15000);
  $("clique").classList.remove("esconde");
  setInterval(() => rede.vigia(), 1000);
  setInterval(atualizaInfo, 500);
  window.addEventListener("beforeunload", () => rede.cli?.end(true));
  ultimo = performance.now();
  requestAnimationFrame(quadro);
}

function montaCena() {
  renderer = new THREE.WebGLRenderer({ canvas: $("tela"), antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(params.get("hd") ? Math.min(devicePixelRatio, 2) : 1);   // Chromebook: 1 pixel por pixel
  cena = new THREE.Scene();
  const ceu = new THREE.Color(0x8fd0f2);
  cena.background = ceu;
  // distância de visão: leve (3 pedaços) para Chromebook fraco, normal (4) ou longe (6)
  mundo.raio = { leve: 3, normal: 4, longe: 6 }[guarda.get("graficos") || "normal"] || 4;
  const alcance = mundo.raio * 16;
  cena.fog = new THREE.Fog(ceu, alcance * 0.55, alcance - 2);
  camera = new THREE.PerspectiveCamera(75, 1, 0.05, alcance + 24);
  cena.add(mundo.grupo);
  const amb = new THREE.AmbientLight(0xffffff, 1.5); amb.userData.base = 1.5; cena.add(amb);
  const sol = new THREE.DirectionalLight(0xffffff, 1.2); sol.userData.base = 1.2; sol.position.set(0.4, 1, 0.3); cena.add(sol);
  cena.userData.luzes = [amb, sol];
  // contorno do bloco mirado
  const borda = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)),
    new THREE.LineBasicMaterial({ color: 0x000000 }));
  borda.visible = false;
  cena.add(borda);
  cena.userData.borda = borda;
  // mão em primeira pessoa: cena própria, desenhada por cima do mundo
  cenaMao = new THREE.Scene();
  const luzMao = new THREE.AmbientLight(0xffffff, 1.4); luzMao.userData.base = 1.4;
  const solMao = new THREE.DirectionalLight(0xffffff, 1.3); solMao.userData.base = 1.3; solMao.position.set(-0.3, 1, 0.6);
  cenaMao.add(luzMao, solMao);
  cena.userData.luzes.push(luzMao, solMao);
  cameraMao = new THREE.PerspectiveCamera(70, 1, 0.01, 10);
  mao = new THREE.Group();
  braco = criaBraco(aparencia);
  braco.rotation.set(-1.15, 0.25, 0.2);
  braco.position.set(0.05, 0.02, 0.05);
  blocoMao = new THREE.Mesh(new THREE.BufferGeometry(), mundo.material);
  blocoMao.scale.setScalar(0.24);
  blocoMao.rotation.set(0.25, 0.75, 0);
  blocoMao.position.set(0.02, 0.06, -0.14);
  mao.add(braco, blocoMao);
  cenaMao.add(mao);
  renderer.autoClear = false;
  combate = new Combate({ cena, rede, eu: () => eu, outros, solido: (x, y, z) => solido(x, y, z),
    dano: (n, motivo, pvp) => dano(n, motivo, pvp), mensagem });
  meuBoneco = new Boneco(aparencia);
  meuBoneco.grupo.visible = false;
  cena.add(meuBoneco.grupo);
  abelhas = new Abelhas(cena, mundo.colmeias, 3);
  vagalumes = new Vagalumes(cena, [[...mundo.centro, 12], ...mundo.colmeias.map(c => [c[0], c[1] - 3, c[2], 3])], 80);
  // rachaduras do bloco que está sendo minerado
  const racha = new THREE.Mesh(new THREE.BoxGeometry(1.01, 1.01, 1.01),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false }));
  cena.add(racha);
  cena.userData.racha = racha;
  const [sx, , sz] = mundo.spawn;
  do mundo.atualiza(64, sx, sz); while (mundo.pendentes > 0);
  setInterval(() => mundo.passoAgua(400), 200);
  redimensiona();
  window.addEventListener("resize", redimensiona);
}

function redimensiona() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (cameraMao) { cameraMao.aspect = w / h; cameraMao.updateProjectionMatrix(); }
}

// ---------------------------------------------------------------- HUD
function montaBarra() {
  $("barra").innerHTML = "";
  paleta.forEach((id, i) => {
    const d = document.createElement("div");
    d.className = "slot" + (i === selecionado ? " ativo" : "");
    const tem = id && quantos(id) > 0;
    if (tem) d.appendChild(iconeItem(id, 36));
    const n = document.createElement("i"); n.textContent = i + 1; d.appendChild(n);
    if (tem && (!criativo() || id === BALAO)) { const c = document.createElement("u"); c.textContent = quantos(id); d.appendChild(c); }
    $("barra").appendChild(d);
  });
  mostraNomeBloco();
  mostraVida();
}
let tNomeBloco;
function mostraNomeBloco() {
  const el = $("nomebloco");
  const id = paleta[selecionado];
  el.textContent = id && quantos(id) > 0 ? nomeItem(id) : "";
  el.style.opacity = 1;
  clearTimeout(tNomeBloco);
  tNomeBloco = setTimeout(() => (el.style.opacity = 0), 1500);
}
function mostraVida() {
  const v = $("vida");
  v.classList.toggle("esconde", criativo() && !combate?.podeBrigar());
  v.textContent = "";
  for (let i = 0; i < 10; i++) {
    const s = document.createElement("span");
    s.textContent = vida >= (i + 1) * 2 ? "♥" : vida === i * 2 + 1 ? "❥" : "♡";
    v.appendChild(s);
  }
}
function trocaModo(m) {
  if (m === modo) return;
  modo = m;
  if (!eu) return;                            // ainda entrando: a barra é montada depois
  if (criativo()) { paleta = guarda.get("paleta") || PALETA_INICIAL.slice(); vida = 20; }
  else {
    eu.voando = false;
    paleta = paleta.map(id => (inventario.get(id) ? id : 0));
  }
  mensagem("", criativo() ? "Modo criativo: blocos infinitos, F voa." : "Modo sobrevivência: minere, junte blocos e construa!", true);
  montaBarra(); montaInventario();
}
/** Balão d'água entra na barra quando o modo batalha liga e sai quando desliga. */
function ajustaBalao() {
  const tem = paleta.indexOf(BALAO);
  if (combate?.podeBrigar()) { if (tem < 0) { const vazio = paleta.findIndex(b => !quantos(b)); paleta[vazio >= 0 ? vazio : 8] = BALAO; } }
  else if (tem >= 0) paleta[tem] = 0;
  $("batalha").classList.toggle("esconde", !combate?.podeBrigar());
  montaBarra();
}
let ultimoDano = 0;
function dano(n, motivo, pvp = false) {
  if ((criativo() && !pvp) || n <= 0) return;
  ultimoDano = performance.now();
  vida = Math.max(0, vida - n);
  mostraVida();
  $("tela").style.filter = "brightness(1.4) sepia(1) hue-rotate(-50deg) saturate(4)";
  setTimeout(() => ($("tela").style.filter = ""), 180);
  if (vida === 0) {
    mensagem("", `Você ${motivo}. Voltou para a praça (o inventário continua com você).`, true);
    rede.enviaChat(`${eu.nome} ${motivo}.`);
    eu.pos.set(...mundo.spawn); eu.vel.set(0, 0, 0); vida = 20; mostraVida();
  }
}
function escolhe(i) { selecionado = (i + paleta.length) % paleta.length; montaBarra(); }

function montaInventario() {
  const g = $("inventario").querySelector(".grade");
  const titulo = $("inventario").querySelector("h2"), dica = $("inventario").querySelector("p");
  g.innerHTML = "";
  const poeNaBarra = id => { paleta[selecionado] = id; if (criativo()) guarda.set("paleta", paleta); montaBarra(); fechaPaineis(); };
  if (criativo()) {
    titulo.textContent = "Todos os blocos";
    dica.textContent = "Clique num bloco para colocá-lo no espaço selecionado da barra.";
    BLOCOS.forEach((def, id) => {
      if (!def || id === 20 || id === AGUA) return;
      const b = document.createElement("button");
      b.appendChild(icone(id, 40)); b.appendChild(document.createTextNode(def[0]));
      b.onclick = () => poeNaBarra(id);
      g.appendChild(b);
    });
    return;
  }
  titulo.textContent = "Inventário e receitas";
  dica.textContent = "Clique num bloco para pôr na barra. Embaixo, as receitas: clique para fazer.";
  const meus = [...inventario].filter(([, n]) => n > 0);
  if (!meus.length) g.appendChild(Object.assign(document.createElement("div"), { textContent: "Ainda vazio: segure o clique num bloco para minerar.", style: "color:#bbb;grid-column:1/-1" }));
  for (const [id, n] of meus) {
    const b = document.createElement("button");
    b.appendChild(icone(id, 40)); b.appendChild(document.createTextNode(`${BLOCOS[id][0]} ×${n}`));
    b.onclick = () => poeNaBarra(id);
    g.appendChild(b);
  }
  const t = document.createElement("h2"); t.textContent = "Receitas"; t.style.cssText = "grid-column:1/-1;margin:12px 0 0";
  g.appendChild(t);
  for (const r of RECEITAS) {
    const pode = r.pede.every(([id, n]) => (inventario.get(id) || 0) >= n);
    const b = document.createElement("button");
    b.className = "receita"; b.disabled = !pode;
    b.appendChild(icone(r.faz[0], 40));
    b.appendChild(document.createTextNode(r.nome));
    const pede = document.createElement("small");
    pede.textContent = r.pede.map(([id, n]) => `${n} ${BLOCOS[id][0]}`).join(" + ");
    b.appendChild(pede);
    b.onclick = () => {
      if (!r.pede.every(([id, n]) => (inventario.get(id) || 0) >= n)) return;
      for (const [id, n] of r.pede) inventario.set(id, inventario.get(id) - n);
      ganha(r.faz[0], r.faz[1]);
      montaInventario();
    };
    g.appendChild(b);
  }
}

function mensagem(nome, texto, sistema = false, ehAviso = false) {
  if (ehAviso) aviso(texto);
  const d = document.createElement("div");
  d.className = "msg" + (sistema ? " sis" : "");
  if (nome) { const b = document.createElement("b"); b.textContent = nome + ": "; d.appendChild(b); }
  d.appendChild(document.createTextNode(texto));
  $("chat").appendChild(d);
  while ($("chat").children.length > 12) $("chat").firstChild.remove();
}
let tAviso;
function aviso(texto, ms = 8000) {
  $("aviso").textContent = texto;
  $("aviso").classList.remove("esconde");
  clearTimeout(tAviso);
  tAviso = setTimeout(() => $("aviso").classList.add("esconde"), ms);
}

function tempo(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
function atualizaInfo() {
  if (!rede) return;
  const n = outros.size + 1;
  const passou = Date.now() - rede.inicio, falta = 40 * 60000 - passou;
  $("info").innerHTML = "";
  const linhas = [["Sala ", rede.sala], ["Na sala: ", n + (n === 1 ? " aluno" : " alunos")],
    ["Aula: ", tempo(passou) + (falta > 0 ? ` (faltam ${tempo(falta)})` : " (40 min!)")]];
  if (rede.ehHost) linhas.push(["", "você é o anfitrião"]);
  for (const [a, b] of linhas) {
    const div = document.createElement("div");
    if (a) { const s = document.createElement("b"); s.textContent = a; div.appendChild(s); }
    div.appendChild(document.createTextNode(b));
    $("info").appendChild(div);
  }
  if (!$("lista").classList.contains("esconde")) mostraLista();
}
function mostraLista() {
  const l = $("lista");
  l.innerHTML = "<h3>Na sala</h3>";
  const nomes = [[eu.nome + " (você)", rede.ehHost]];
  for (const [id, o] of outros) nomes.push([o.nome || "?", id === rede.hostId]);
  for (const [n, host] of nomes) { const d = document.createElement("div"); d.textContent = (host ? "★ " : "") + n; l.appendChild(d); }
}

// ---------------------------------------------------------------- controles
const tela = () => $("tela");
document.addEventListener("pointerlockchange", () => {
  const preso = document.pointerLockElement === tela();
  $("clique").classList.toggle("esconde", preso || chatAberto || algumPainel());
});
$("clique").onclick = () => tela().requestPointerLock();
const algumPainel = () => !$("inventario").classList.contains("esconde") || !$("ajuda").classList.contains("esconde");
function fechaPaineis() {
  $("inventario").classList.add("esconde"); $("ajuda").classList.add("esconde");
  tela().requestPointerLock();
}
function abrePainel(id) {
  document.exitPointerLock();
  $(id).classList.remove("esconde");
  $("clique").classList.add("esconde");
}
for (const id of ["inventario", "ajuda"]) $(id).addEventListener("click", e => { if (e.target.id === id) fechaPaineis(); });

document.addEventListener("mousemove", e => {
  if (document.pointerLockElement !== tela() || !eu) return;
  eu.yaw -= e.movementX * 0.0024;
  eu.pitch = Math.max(-1.55, Math.min(1.55, eu.pitch - e.movementY * 0.0024));
});
let minerando = false, alvoMinerando = null, progresso = 0;
document.addEventListener("mousedown", e => {
  if (document.pointerLockElement !== tela() || !eu) return;
  if (e.button === 0) {
    if (combate.soca(olho(), direcaoOlhar())) { bate(); return; }
    minerando = true; if (criativo()) quebra();
  }
  if (e.button === 2) {
    if (paleta[selecionado] === BALAO) { combate.joga(olho(), direcaoOlhar()); bate(); montaBarra(); return; }
    coloca();
  }
});
document.addEventListener("mouseup", e => { if (e.button === 0) { minerando = false; progresso = 0; } });
document.addEventListener("contextmenu", e => e.preventDefault());
document.addEventListener("wheel", e => { if (document.pointerLockElement === tela()) escolhe(selecionado + Math.sign(e.deltaY)); });

document.addEventListener("keydown", e => {
  if (!eu) return;
  if (chatAberto) {
    if (e.key === "Enter") enviaDigitado();
    if (e.key === "Escape") fechaChat();
    return;
  }
  if (e.key === "Tab") { e.preventDefault(); mostraLista(); $("lista").classList.remove("esconde"); return; }
  if (algumPainel()) {
    if (e.key === "Escape" || e.key === "h" || e.key === "H" || e.key === "e" || e.key === "E") fechaPaineis();
    return;
  }
  const k = e.key.toLowerCase();
  teclas.add(e.code);
  if (k >= "1" && k <= "9") escolhe(Number(k) - 1);
  if (k === "f") {
    if (!criativo()) mensagem("", "Voar só no modo criativo.", true);
    else { eu.voando = !eu.voando; eu.vel.y = 0; mensagem("", eu.voando ? "Voo ligado (espaço sobe, Shift desce)." : "Voo desligado.", true); }
  }
  if (k === "v") terceiraPessoa = !terceiraPessoa;
  if (k === "b") { combate.alterna(); ajustaBalao(); mostraVida(); }
  if (k === "e") { montaInventario(); abrePainel("inventario"); }
  if (k === "h") abrePainel("ajuda");
  if (k === "r") { eu.pos.set(...mundo.spawn); eu.vel.set(0, 0, 0); }
  if (k === "t" || e.key === "Enter" || e.key === "/") { e.preventDefault(); abreChat(e.key === "/" ? "/" : ""); }
  if (e.code === "Space") e.preventDefault();
});
document.addEventListener("keyup", e => {
  teclas.delete(e.code);
  if (e.key === "Tab") $("lista").classList.add("esconde");
});
window.addEventListener("blur", () => teclas.clear());

function abreChat(inicio) {
  chatAberto = true;
  teclas.clear();
  document.exitPointerLock();
  $("chat").classList.add("aberto");
  $("digita").classList.remove("esconde");
  $("digita").value = inicio;
  setTimeout(() => $("digita").focus(), 0);
}
function fechaChat() {
  chatAberto = false;
  $("chat").classList.remove("aberto");
  $("digita").classList.add("esconde");
  $("digita").blur();
  tela().requestPointerLock();
}
function enviaDigitado() {
  const t = $("digita").value.trim();
  fechaChat();
  if (!t) return;
  if (t.startsWith("/")) return comando(t);
  rede.enviaChat(t);
}
function comando(t) {
  const [cmd, ...resto] = t.slice(1).split(" ");
  const arg = resto.join(" ").trim();
  const soHost = () => { if (!rede.ehHost) { mensagem("", "Só o anfitrião (quem criou a sala) pode usar esse comando.", true); return false; } return true; };
  switch (cmd.toLowerCase()) {
    case "aviso": if (soHost() && arg) rede.enviaChat(arg, true); break;
    case "travar": if (soHost()) { rede.trava(true); rede.enviaChat("Construção travada pelo professor.", true); } break;
    case "destravar": if (soHost()) { rede.trava(false); rede.enviaChat("Construção liberada!", true); } break;
    case "expulsar": if (soHost()) {
      const alvo = [...outros].find(([, o]) => (o.nome || "").toLowerCase() === arg.toLowerCase());
      if (alvo) { rede.expulsa(alvo[0]); mensagem("", `${arg} foi tirado da sala.`, true); }
      else mensagem("", `Não achei ninguém chamado "${arg}".`, true);
    } break;
    case "combate": if (soHost()) {
      const liga = !rede.combate;
      rede.defineCombate(liga);
      rede.enviaChat(liga ? "Combate liberado! Aperte B para o modo batalha (só acerta quem também ligou)." : "Combate desligado.", true);
    } break;
    case "criativo": if (soHost()) { rede.defineModo("criativo"); rede.enviaChat("Modo criativo ligado para todos!", true); } break;
    case "sobrevivencia": case "sobrevivência": if (soHost()) { rede.defineModo("sobrevivencia"); rede.enviaChat("Modo sobrevivência para todos!", true); } break;
    case "encerrar": if (soHost() && confirm("Encerrar a sala para todo mundo?")) { rede.encerra(); setTimeout(() => location.reload(), 600); } break;
    default: mensagem("", "Comandos do professor: /aviso, /combate, /criativo, /sobrevivencia, /travar, /destravar, /expulsar nome, /encerrar.", true);
  }
}

// ---------------------------------------------------------------- construir
function direcaoOlhar() {
  return new THREE.Vector3(-Math.sin(eu.yaw) * Math.cos(eu.pitch), Math.sin(eu.pitch), -Math.cos(eu.yaw) * Math.cos(eu.pitch));
}
function olho() { return new THREE.Vector3(eu.pos.x, eu.pos.y + 1.62, eu.pos.z); }
function alvo() { return mundo.mira(olho(), direcaoOlhar(), 6); }

function bate() { balanco = 1; }
function quebra() {
  bate();
  if (travado && !rede.ehHost) return mensagem("", "A construção está travada pelo professor.", true);
  const a = alvo();
  if (!a || !QUEBRAVEL(a.b)) return;
  if (mundo.set(a.x, a.y, a.z, AR)) {
    rede.enviaEdicao(a.x, a.y, a.z, AR);
    ganha(a.b in SOLTA ? SOLTA[a.b] : a.b);
    // flor em cima de um bloco quebrado cai junto
    const cima = mundo.get(a.x, a.y + 1, a.z);
    if (FLORES.has(cima) && mundo.set(a.x, a.y + 1, a.z, AR)) { rede.enviaEdicao(a.x, a.y + 1, a.z, AR); ganha(cima); }
  }
}
/** Sobrevivência: segura o clique; cada bloco leva um tempo para quebrar. */
function minera(dt) {
  const racha = cena.userData.racha;
  const travaOk = document.pointerLockElement === tela() || window.__semTrava;   // __semTrava: só nos testes automáticos
  if (!minerando || criativo() || !travaOk) { racha.material.opacity = 0; progresso = 0; return; }
  const a = alvo();
  if (!a || !QUEBRAVEL(a.b)) { racha.material.opacity = 0; progresso = 0; return; }
  const chave = a.x + "," + a.y + "," + a.z;
  if (chave !== alvoMinerando) { alvoMinerando = chave; progresso = 0; }
  progresso += dt / (DUREZA[a.b] || 1);
  if (balanco <= 0) balanco = 1;              // continua batendo enquanto minera
  racha.position.set(a.x + 0.5, a.y + 0.5, a.z + 0.5);
  racha.material.opacity = Math.min(0.6, progresso * 0.6);
  if (progresso >= 1) { quebra(); progresso = 0; alvoMinerando = null; racha.material.opacity = 0; }
}
function coloca() {
  if (travado && !rede.ehHost) return mensagem("", "A construção está travada pelo professor.", true);
  const a = alvo();
  if (!a || !a.face) return;
  const x = a.x + a.face[0], y = a.y + a.face[1], z = a.z + a.face[2];
  const ali = mundo.get(x, y, z);
  if (y < 1 || y >= H || (ali !== AR && ali !== AGUA)) return;
  // não deixa colocar bloco dentro de alguém
  const ocupa = p => x + 1 > p.x - 0.3 && x < p.x + 0.3 && z + 1 > p.z - 0.3 && z < p.z + 0.3 && y + 1 > p.y && y < p.y + 1.8;
  if (ocupa(eu.pos)) return;
  for (const o of outros.values()) if (ocupa(o.boneco.grupo.position)) return;
  const b = paleta[selecionado];
  if (!b || b === BALAO || quantos(b) <= 0) return;
  bate();
  if (FLORES.has(b) && mundo.get(x, y - 1, z) !== 1 && mundo.get(x, y - 1, z) !== 2) return;   // flor só na grama/terra
  if (!gasta(b)) return;
  if (mundo.set(x, y, z, b)) rede.enviaEdicao(x, y, z, b);
}

// ---------------------------------------------------------------- física
const LARG = 0.3, ALT = 1.8;
function solido(x, y, z) { return !PASSAVEL(mundo.get(x, y, z)); }
function colide(p) {
  for (let x = Math.floor(p.x - LARG); x <= Math.floor(p.x + LARG - 1e-6); x++)
    for (let y = Math.floor(p.y); y <= Math.floor(p.y + ALT - 1e-6); y++)
      for (let z = Math.floor(p.z - LARG); z <= Math.floor(p.z + LARG - 1e-6); z++)
        if (solido(x, y, z)) return true;
  return false;
}
function move(dt) {
  const frente = (teclas.has("KeyW") ? 1 : 0) - (teclas.has("KeyS") ? 1 : 0);
  const lado = (teclas.has("KeyD") ? 1 : 0) - (teclas.has("KeyA") ? 1 : 0);
  // correr no Shift (Ctrl+W fecharia a aba do navegador)
  const corre = !eu.voando && (teclas.has("ShiftLeft") || teclas.has("ShiftRight"));
  const vel = (eu.voando ? 9 : corre ? 5.6 : 4.3);
  const sx = Math.sin(eu.yaw), cz = Math.cos(eu.yaw);
  let dx = -sx * frente + cz * lado, dz = -cz * frente - sx * lado;
  const n = Math.hypot(dx, dz) || 1;
  dx = dx / n * vel; dz = dz / n * vel;
  if (!frente && !lado) { dx = 0; dz = 0; }
  const suave = eu.chao || eu.voando ? 0.35 : 0.08;
  eu.vel.x += (dx - eu.vel.x) * Math.min(1, suave * dt * 60);
  eu.vel.z += (dz - eu.vel.z) * Math.min(1, suave * dt * 60);
  if (eu.voando) {
    const sobe = (teclas.has("Space") ? 1 : 0) - (teclas.has("ShiftLeft") || teclas.has("ShiftRight") ? 1 : 0);
    eu.vel.y += (sobe * 7 - eu.vel.y) * Math.min(1, 0.3 * dt * 60);
  } else {
    eu.vel.y -= 28 * dt;
    if (eu.vel.y < -40) eu.vel.y = -40;
    if (teclas.has("Space") && eu.chao) { eu.vel.y = 8.6; eu.chao = false; }
  }
  // move por eixo, desfazendo o que bater
  const p = eu.pos;
  for (const eixo of ["x", "z", "y"]) {
    const antes = p[eixo];
    p[eixo] += eu.vel[eixo] * dt;
    if (colide(p)) {
      if (eixo !== "y" && eu.chao && !eu.voando) {      // sobe degrau de meio bloco? não: tenta 1 bloco só ao pular
        p[eixo] = antes; eu.vel[eixo] = 0;
      } else {
        p[eixo] = antes;
        if (eixo === "y") {
          if (eu.vel.y < 0) {
            eu.chao = true;
            if (eu.caiuDe !== null) { dano(Math.floor(eu.caiuDe - p.y - 3.5), "caiu de um lugar alto"); eu.caiuDe = null; }
          }
          eu.vel.y = 0;
        }
        else eu.vel[eixo] = 0;
      }
    } else if (eixo === "y") {
      eu.chao = false;
      if (eu.vel.y < 0 && eu.caiuDe === null && !eu.voando) eu.caiuDe = p.y;
      if (eu.vel.y >= 0 || eu.voando) eu.caiuDe = null;
    }
  }
  // limites do mundo
  p.x = Math.max(0.4, Math.min(L - 0.4, p.x));
  p.z = Math.max(0.4, Math.min(L - 0.4, p.z));
  // na água: afunda devagar e nada com o espaço; não machuca ao cair nela
  const naAgua = mundo.get(Math.floor(p.x), Math.floor(p.y + 0.4), Math.floor(p.z)) === AGUA;
  if (naAgua && !eu.voando) {
    eu.caiuDe = null;
    eu.vel.y = Math.max(eu.vel.y, -2.5);
    if (teclas.has("Space")) eu.vel.y = Math.min(eu.vel.y + 40 * 0.016, 3.2);
    eu.vel.x *= 0.92; eu.vel.z *= 0.92;
  }
  if (p.y < -10) { p.set(...mundo.spawn); eu.vel.set(0, 0, 0); }
  if (p.y > H + 20) p.y = H + 20;
}

// ---------------------------------------------------------------- outros jogadores
function sincronizaOutros(dt) {
  const vivos = new Set();
  for (const [id, j] of rede.jogadores) {
    if (id === rede.id || !j.p) continue;
    vivos.add(id);
    let o = outros.get(id);
    if (!o) {
      o = { boneco: new Boneco(j.ap || {}, j.n), nome: j.n };
      o.boneco.grupo.position.set(...j.p);
      cena.add(o.boneco.grupo);
      outros.set(id, o);
      mensagem("", `${j.n} entrou na sala.`, true);
    }
    if (j.ap) o.boneco.setAparencia(j.ap);
    o.batalha = !!j.b;
    const rotulo = (j.n || o.nome) + (j.b ? " ⚔" : "");
    if (j.n) o.nome = j.n;
    o.boneco.setNome(rotulo);
    const g = o.boneco.grupo;
    const k = Math.min(1, dt * 10);
    g.position.x += (j.p[0] - g.position.x) * k;
    g.position.y += (j.p[1] - g.position.y) * k;
    g.position.z += (j.p[2] - g.position.z) * k;
    let dyaw = j.r[0] - g.rotation.y;
    dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
    g.rotation.y += dyaw * k;
    o.boneco.anima(dt, j.v || 0, j.r[1] || 0, !!j.f);
  }
  for (const [id, o] of outros) if (!vivos.has(id)) {
    cena.remove(o.boneco.grupo);
    o.boneco.libera();
    outros.delete(id);
    mensagem("", `${o.nome || "Alguém"} saiu da sala.`, true);
  }
}

// ---------------------------------------------------------------- mão em primeira pessoa
function atualizaMao(dt, velH) {
  const id = paleta[selecionado];
  const segura = id && quantos(id) > 0 ? id : 0;
  if (segura !== blocoMaoId) {
    blocoMaoId = segura;
    if (segura && segura !== BALAO) { blocoMao.geometry.dispose(); blocoMao.geometry = geometriaBloco(segura); }
    else if (segura === BALAO) { blocoMao.geometry.dispose(); blocoMao.geometry = new THREE.SphereGeometry(0.4, 12, 10); }
    blocoMao.material = segura === BALAO ? combate.matBalao : mundo.material;
    blocoMao.visible = !!segura;
    braco.visible = !segura;                    // mão vazia mostra o braço; com bloco, mostra o bloco
  }
  if (eu.chao && velH > 0.5) passos += dt * velH * 1.9;
  const bob = Math.sin(passos) * 0.035, bobY = Math.abs(Math.cos(passos)) * 0.03;
  balanco = Math.max(0, balanco - dt * 4.2);
  const s = Math.sin((1 - balanco) * Math.PI) * (balanco > 0 ? 1 : 0);
  mao.position.set(0.42 + bob - s * 0.18, -0.4 - bobY + s * 0.1, -0.62 - s * 0.12);
  mao.rotation.set(-s * 0.9, s * 0.35, s * 0.25);
}

// ---------------------------------------------------------------- quadro
let ultimo = 0, ultEnvio = 0, ultPos = new THREE.Vector3();
function quadro(agora) {
  const dt = Math.min(0.05, (agora - ultimo) / 1000);
  ultimo = agora;
  move(dt);
  minera(dt);
  mundo.atualiza(2, eu.pos.x, eu.pos.z);
  // dia e noite (mesma hora para todos: conta a partir do início da sala)
  const hora = horaDoDia(Date.now() - rede.inicio), luz = claridade(hora);
  corDoCeu(hora, cena.background);
  cena.fog.color.copy(cena.background);
  const tom = 0.28 + 0.72 * luz;
  mundo.material.color.setRGB(tom, tom, tom * (0.9 + 0.1 * luz) + (1 - luz) * 0.08);
  cena.userData.luzes.forEach(l => (l.intensity = l.userData.base * (0.35 + 0.65 * luz)));
  const t = agora / 1000;
  combate.atualiza(dt);
  if (vida < 20 && performance.now() - ultimoDano > 5000 && (agora % 3000) < dt * 1000) { vida++; mostraVida(); }
  if (combate.podeBrigar() && paleta[selecionado] === BALAO && (agora % 500) < dt * 1000) montaBarra();
  abelhas.atualiza(t, luz);
  vagalumes.atualiza(t, luz);
  // câmera
  const o = olho();
  if (terceiraPessoa) {
    const d = direcaoOlhar();
    camera.position.copy(o).addScaledVector(d, -4);
    camera.lookAt(o);
  } else {
    camera.position.copy(o);
    camera.rotation.set(eu.pitch, eu.yaw, 0, "YXZ");
  }
  meuBoneco.grupo.visible = terceiraPessoa;
  meuBoneco.grupo.position.copy(eu.pos);
  meuBoneco.grupo.rotation.y = eu.yaw;
  const velH = Math.hypot(eu.vel.x, eu.vel.z);
  meuBoneco.anima(dt, velH, eu.pitch, eu.voando);
  // contorno do bloco mirado
  const a = alvo(), borda = cena.userData.borda;
  borda.visible = !!a && document.pointerLockElement === tela();
  if (a) borda.position.set(a.x + 0.5, a.y + 0.5, a.z + 0.5);
  // rede: 8x por segundo andando, 1x parado
  const mexeu = ultPos.distanceToSquared(eu.pos) > 0.0004;
  if (agora - ultEnvio > (mexeu ? 125 : 1000)) {
    ultEnvio = agora; ultPos.copy(eu.pos);
    rede.enviaEstado([eu.pos.x, eu.pos.y, eu.pos.z], [eu.yaw, eu.pitch], velH, eu.voando, combate.podeBrigar());
  }
  sincronizaOutros(dt);
  renderer.clear();
  renderer.render(cena, camera);
  if (!terceiraPessoa) { atualizaMao(dt, velH); renderer.clearDepth(); renderer.render(cenaMao, cameraMao); }
  requestAnimationFrame(quadro);
}

// ganchos para os testes automáticos (?teste=1)
if (params.get("teste")) {
  window.__jogo = {
    modo: () => modo,
    batalha: () => { combate.alterna(); ajustaBalao(); return combate.podeBrigar(); },
    jogaBalao: () => { const i = paleta.indexOf(BALAO); if (i >= 0) selecionado = i; combate.joga(olho(), direcaoOlhar()); return combate.baloes; },
    inventario: () => Object.fromEntries(inventario),
    minerar: (sim) => { minerando = sim; window.__semTrava = true; },
    receita: nome => { montaInventario(); [...document.querySelectorAll("#inventario button.receita")].find(b => b.textContent.includes(nome))?.click(); },
    estado: () => ({ sala: rede?.sala, pronto: !!eu, conectado: !!rede?.cli?.connected, host: rede?.ehHost, outros: [...outros.values()].map(o => o.nome), vida,
      pos: eu && [eu.pos.x, eu.pos.y, eu.pos.z], edicoes: mundo?.edicoes.size, bloco: (x, y, z) => mundo.get(x, y, z) }),
    bloco: (x, y, z) => mundo.get(x, y, z),
    poe: (x, y, z, b) => { if (mundo.set(x, y, z, b)) rede.enviaEdicao(x, y, z, b); },
    vai: (x, y, z, yaw = 0, pitch = 0) => { eu.pos.set(x, y, z); eu.yaw = yaw; eu.pitch = pitch; eu.vel.set(0, 0, 0); },
    tecla: (code, sim) => (sim ? teclas.add(code) : teclas.delete(code)),
    chat: t => rede.enviaChat(t),
    comando: t => comando(t),
    voar: () => { eu.voando = true; },
    terceira: sim => { terceiraPessoa = sim; },
    fecharClique: () => $("clique").classList.add("esconde"),
    chatTexto: () => [...$("chat").children].map(d => d.textContent),
  };
}
