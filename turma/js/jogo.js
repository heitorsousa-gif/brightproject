// BRIGHT (jogo da turma): tela de entrada, controles, física, construção e jogadores da sala.
import * as THREE from "../vendor/three.module.min.js";
import { AGUA, AR, BANCADA, BAU, BLOCOS, FLORES, FORNALHA, FORNALHA_ACESA, PALETA_INICIAL, PASSAVEL, PORTA, PORTA_ABERTA, QUEBRAVEL, TOTEM, icone } from "./blocos.js";
import { Abelhas, Ceu, Vagalumes, claridade, corDoCeu, horaDoDia } from "./efeitos.js";
import { som } from "./som.js";
import { Mundo, L, H, geometriaBloco } from "./mundo.js";
import { Boneco, OPCOES, aparenciaAleatoria, criaBraco, limpaAparencia } from "./aluno.js";
import { BROKERS, Rede, leCodigo, normNome, novoCodigo, novoId } from "./rede.js";
import { TURMAS } from "./turmas.js";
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

// lista da turma: primeiros nomes que podem entrar (fica guardada neste computador do professor)
let turmaEscolhida = guarda.get("turma") || "ambas";
function leLista() {
  const daTurma = turmaEscolhida === "ambas" ? [...TURMAS.G7M1, ...TURMAS.G7M2] : TURMAS[turmaEscolhida] || [];
  const extras = $("listaTurma").value.split(/[\n,;]+/);
  return [...new Set([...daTurma, ...extras].map(normNome).filter(n => n.length >= 2))];
}
for (const [valor, rotulo] of [["G7M1", "G7M1"], ["G7M2", "G7M2"], ["ambas", "As duas"]]) {
  const b = document.createElement("button");
  b.className = "op"; b.textContent = rotulo;
  b.setAttribute("aria-pressed", String(turmaEscolhida === valor));
  b.onclick = () => {
    turmaEscolhida = valor; guarda.set("turma", valor);
    for (const o of $("opTurma").children) o.setAttribute("aria-pressed", String(o === b));
    contaLista();
  };
  $("opTurma").appendChild(b);
}
$("listaTurma").value = guarda.get("listaTurma") || "";
function contaLista() { const n = leLista().length; $("contaLista").textContent = `${n} primeiros nomes podem entrar. Você (professor) entra com qualquer nome.`; }
$("listaTurma").addEventListener("input", () => { guarda.set("listaTurma", $("listaTurma").value); contaLista(); });
contaLista();
const ehProfessor = () => hashSenha($("senha").value.trim()) === SENHA_PROFESSOR;

$("criar").onclick = async () => {
  const nome = nomeValido(); if (!nome) return;
  if (!ehProfessor()) { erro("Senha do professor errada."); $("senha").focus(); return; }
  erro("Criando a sala…");
  const lista = leLista();
  for (let b = 0; b < BROKERS.length; b++) {     // usa o primeiro servidor de mensagens que responder
    const sala = novoCodigo(b);
    try { await inicia({ nome, sala, url: urlBroker(b), criar: true, lista }); return; }
    catch (e) { erro(`Servidor ${b + 1} não respondeu, tentando outro…`); }
  }
  erro("Não consegui falar com nenhum servidor de mensagens. Confira a internet.");
};
$("entrar").onclick = async () => {
  const nome = nomeValido(); if (!nome) return;
  const c = leCodigo($("codigo").value);
  if (!c) { erro("O código tem 4 letras e 1 número, como ABCD1."); $("codigo").focus(); return; }
  erro("Entrando na sala " + c.sala + "…");
  try { await inicia({ nome, sala: c.sala, url: urlBroker(c.broker), criar: false }); }   // com a senha preenchida entra como professor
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
let combate, ceu;
let mostraFps = !!guarda.get("fps"), sensib = guarda.get("sensib") || 1;
let baloesLigados = guarda.get("baloes") !== false;    // quem só quer construir desliga e não é molhado
som.liga(guarda.get("som") !== false);
let cenaMao, cameraMao, mao, braco, blocoMao, blocoMaoId = -1, balanco = 0, passos = 0;

// tempo (s) para quebrar cada bloco com a mão; o que cai quando quebra
const DUREZA = { 1: 0.6, 2: 0.5, 3: 2.2, 4: 0.5, 5: 1.4, 6: 0.25, 7: 1.2, 8: 2.0, 9: 0.3, 13: 2.0, 14: 0.6, 18: 2.4,
  19: 1.0, 23: 1.2, 24: 0.4, 26: 2.6, 27: 2.8, 28: 3.0, 29: 3.4, 30: 0.05, 31: 0.05,
  33: 1.4, 34: 1.2, 35: 1.2, 36: 2.2, 37: 2.2, 38: 1.2, 41: 1.8, 42: 0.8, 43: 0.8, 44: 0.5, 45: 2.0, 46: 3.0, 47: 3.5,
  48: 2.5, 49: 2.5, 52: 3.0 };
const SOLTA = { 1: 2, 3: 13, 9: 0, 6: 0, 35: 34, 26: 108, 49: 48 };   // minério de carvão solta carvão   // grama vira terra, pedra vira pedregulho, vidro e folhas somem
// ferramentas (itens, não blocos): cada uma acelera um tipo de bloco
const PEDRAS = new Set([3, 8, 13, 18, 26, 27, 28, 29, 36, 37, 41, 45, 46, 47, 48, 49, 52]);
const MADEIRAS = new Set([5, 7, 23, 33, 34, 35, 38, 42, 43]);
const TERRAS = new Set([1, 2, 4, 44]);
const FERRAMENTAS = {
  101: { nome: "Picareta de madeira", tipo: PEDRAS, forca: 2, cabo: "#8a6238", ponta: "#b8894f", forma: "picareta" },
  102: { nome: "Picareta de pedra", tipo: PEDRAS, forca: 4, cabo: "#8a6238", ponta: "#8b8b8b", forma: "picareta" },
  103: { nome: "Picareta de ferro", tipo: PEDRAS, forca: 6, cabo: "#8a6238", ponta: "#e6e6e6", forma: "picareta" },
  104: { nome: "Machado de pedra", tipo: MADEIRAS, forca: 4, cabo: "#8a6238", ponta: "#8b8b8b", forma: "machado" },
  105: { nome: "Pá de pedra", tipo: TERRAS, forca: 4, cabo: "#8a6238", ponta: "#8b8b8b", forma: "pa" },
  109: { nome: "Machado de ferro", tipo: MADEIRAS, forca: 6, cabo: "#8a6238", ponta: "#e6e6e6", forma: "machado" },
  110: { nome: "Pá de ferro", tipo: TERRAS, forca: 6, cabo: "#8a6238", ponta: "#e6e6e6", forma: "pa" },
  111: { nome: "Picareta de diamante", tipo: PEDRAS, forca: 9, cabo: "#8a6238", ponta: "#5fe3e0", forma: "picareta" },
};
// materiais (itens que não são blocos): saem da fornalha ou do minério
const MATERIAIS = {
  106: { nome: "Barra de ferro", ponta: "#e6e6e6", sombra: "#9a9a9a", forma: "barra" },
  107: { nome: "Barra de ouro", ponta: "#fbd94a", sombra: "#c79a1f", forma: "barra" },
  108: { nome: "Carvão", ponta: "#2b2b2b", sombra: "#111111", forma: "carvao" },
};
const OBJETOS = { ...FERRAMENTAS, ...MATERIAIS };
const ehBloco = id => id > 0 && id < 100 && !!BLOCOS[id];
const iconesFerramenta = {};
function iconeFerramenta(id, tam = 40) {
  if (!iconesFerramenta[id]) {
    const f = OBJETOS[id], cv = document.createElement("canvas");
    cv.width = cv.height = 16;
    const g = cv.getContext("2d"), px = (x, y, c) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
    if (f.forma === "barra") for (let y = 6; y < 11; y++) for (let x = 2 + (10 - y); x < 14 - (y - 6) * 0.3; x++) px(x, y, y === 6 ? "#ffffff" : y > 8 ? f.sombra : f.ponta);
    if (f.forma === "carvao") for (let y = 4; y < 13; y++) for (let x = 4; x < 12; x++) if ((x - 8) ** 2 + (y - 8.5) ** 2 < 17) px(x, y, (x + y) % 3 ? f.ponta : f.sombra);
    if (f.cabo) for (let i = 0; i < 11; i++) { px(3 + i, 12 - i, f.cabo); px(3 + i, 13 - i, "#5a3f22"); }    // cabo na diagonal
    if (f.forma === "picareta") for (let i = 0; i < 9; i++) { px(6 + i, 2 + Math.abs(i - 4) * 0.5 | 0, f.ponta); px(6 + i, 3 + Math.abs(i - 4) * 0.5 | 0, f.ponta); }
    if (f.forma === "machado") for (let y = 1; y < 7; y++) for (let x = 10; x < 15; x++) if (x - 10 + y > 2) px(x, y, f.ponta);
    if (f.forma === "pa") for (let y = 1; y < 6; y++) for (let x = 10; x < 15; x++) px(x, y, f.ponta);
    iconesFerramenta[id] = cv;
  }
  const out = document.createElement("canvas");
  out.width = out.height = tam;
  const o = out.getContext("2d"); o.imageSmoothingEnabled = false;
  o.drawImage(iconesFerramenta[id], 0, 0, tam, tam);
  return out;
}
const RECEITAS = [
  { faz: [7, 4], pede: [[5, 1]], nome: "4 Tábuas" },
  { faz: [23, 1], pede: [[7, 3], [108, 1]], nome: "Estante" },
  { faz: [9, 2], pede: [[4, 2], [108, 1]], nome: "2 Vidros (areia + carvão)" },
  { faz: [8, 4], pede: [[13, 4]], nome: "4 Tijolos" },
  { faz: [18, 4], pede: [[13, 2], [4, 2]], nome: "4 Concretos" },
  { faz: [24, 2], pede: [[7, 1], [108, 1]], nome: "2 Luminárias" },
  { faz: [10, 2], pede: [[30, 2]], nome: "2 Lãs amarelas (flores amarelas)" },
  { faz: [16, 2], pede: [[31, 2]], nome: "2 Lãs vermelhas (flores vermelhas)" },
  { faz: [12, 1], pede: [[10, 1], [16, 1]], nome: "Lã branca" },
  { faz: [11, 2], pede: [[12, 1], [108, 1]], nome: "2 Lãs pretas" },
  { faz: [19, 1], pede: [[14, 1], [107, 1]], nome: "Bloco Bright (colmeia + barra de ouro)" },
  { faz: [14, 2], pede: [[30, 1], [31, 1], [7, 1]], nome: "2 Colmeias" },
  { faz: [BANCADA, 1], pede: [[7, 4]], nome: "Bancada de trabalho" },
  // estas precisam de uma bancada perto (até 4 blocos)
  { faz: [101, 1], pede: [[7, 5]], nome: "Picareta de madeira", bancada: true },
  { faz: [102, 1], pede: [[13, 3], [7, 2]], nome: "Picareta de pedra", bancada: true },
  { faz: [FORNALHA, 1], pede: [[13, 8]], nome: "Fornalha", bancada: true },
  { faz: [103, 1], pede: [[106, 3], [7, 2]], nome: "Picareta de ferro", bancada: true },
  { faz: [109, 1], pede: [[106, 3], [7, 2]], nome: "Machado de ferro", bancada: true },
  { faz: [110, 1], pede: [[106, 1], [7, 2]], nome: "Pá de ferro", bancada: true },
  { faz: [111, 1], pede: [[29, 3], [7, 2]], nome: "Picareta de diamante", bancada: true },
  { faz: [104, 1], pede: [[13, 3], [7, 2]], nome: "Machado de pedra", bancada: true },
  { faz: [105, 1], pede: [[13, 1], [7, 2]], nome: "Pá de pedra", bancada: true },
  { faz: [PORTA, 1], pede: [[7, 6]], nome: "Porta", bancada: true },
  { faz: [36, 4], pede: [[13, 4]], nome: "4 Pedras lisas", bancada: true },
  { faz: [37, 4], pede: [[36, 4]], nome: "4 Tijolos de pedra", bancada: true },
  { faz: [38, 4], pede: [[7, 4], [108, 1]], nome: "4 Tábuas escuras", bancada: true },
  { faz: [41, 4], pede: [[2, 4], [108, 1]], nome: "4 Terracotas", bancada: true },
  { faz: [45, 4], pede: [[36, 4], [9, 1]], nome: "4 Quartzos", bancada: true },
  { faz: [39, 2], pede: [[12, 1], [31, 1]], nome: "2 Lãs rosas" },
  { faz: [40, 2], pede: [[15, 1], [17, 1]], nome: "2 Lãs ciano" },
  { faz: [46, 1], pede: [[107, 4]], nome: "Bloco de ouro", bancada: true },
  { faz: [52, 1], pede: [[106, 4]], nome: "Bloco de ferro", bancada: true },
  { faz: [47, 1], pede: [[29, 4]], nome: "Bloco de diamante", bancada: true },
];
function bancadaPerto() {
  const x0 = Math.floor(eu.pos.x), y0 = Math.floor(eu.pos.y), z0 = Math.floor(eu.pos.z);
  for (let x = x0 - 4; x <= x0 + 4; x++) for (let y = y0 - 2; y <= y0 + 3; y++) for (let z = z0 - 4; z <= z0 + 4; z++)
    if (mundo.get(x, y, z) === BANCADA) return true;
  return false;
}
const criativo = () => modo === "criativo";
const quantos = id => (id === BALAO ? (combate && baloesLigados ? combate.baloes : 0) : criativo() ? Infinity : inventario.get(id) || 0);
const nomeItem = id => (id === BALAO ? "Balão d'água" : OBJETOS[id] ? OBJETOS[id].nome : BLOCOS[id]?.[0] || "");
const iconeItem = (id, t) => (id === BALAO ? iconeBalao(t) : OBJETOS[id] ? iconeFerramenta(id, t) : icone(id, t));
// fornalha: derrete minério (e mais umas coisas) gastando carvão
const DERRETE = [
  { de: 27, faz: 106, nome: "Barra de ferro" }, { de: 28, faz: 107, nome: "Barra de ouro" },
  { de: 4, faz: 9, nome: "Vidro" }, { de: 13, faz: 3, nome: "Pedra" }, { de: 2, faz: 41, nome: "Terracota" },
  { de: 5, faz: 108, nome: "Carvão (sem gastar carvão)", semCarvao: true },
];
function ganha(id, n = 1) {
  if (!id || criativo()) return;
  inventario.set(id, (inventario.get(id) || 0) + n);
  if (!paleta.includes(id)) {                 // entra na barra no primeiro espaço vazio
    const vazio = paleta.findIndex((b, i) => (i !== 8 || !baloesLigados) && !quantos(b));   // o 9 é do balão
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

let souProfessor = false;
// Modo Voo escondido: 0 nada, 1 fez a dança no totem da praça, 2 leu a dica do totem do fim da trilha
let temVoo = false, etapaVoo = 0, seqEmote = [];
const SEQ_VOO = ["danca", "67", "danca", "tchau", "palmas"];
const NOME_EMOTE = { danca: "dançar", 67: "67", tchau: "tchau", palmas: "palmas", jamal: "passinho do Jamal" };
const podeVoar = () => criativo() || temVoo || souProfessor;
// /foto: todo mundo parado na frente da placa, fazendo emote, até fotoAte
let fotoAte = 0, fotoEmote = "danca", ultEmoteFoto = 0, fotoHud = false;
async function inicia({ nome, sala, url, criar, lista = [] }) {
  const id = novoId();
  souProfessor = criar || ehProfessor();
  temVoo = !!guarda.get("voo_" + sala); etapaVoo = guarda.get("etapaVoo_" + sala) || 0;
  mundo = new Mundo(sala);
  rede = new Rede({
    url, sala, id, nome, aparencia, criar, lista, professor: souProfessor,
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
      voo: vo => achouVoo(vo),
      evento: m => {
        if (m.tipo === "foto") { if (m.i === rede.hostId) recebeFoto(m); return; }
        if (m.tipo === "bate") outros.get(m.i)?.boneco.bate();
        else if (m.tipo === "emote" && typeof m.e === "string") outros.get(m.i)?.boneco.fazEmote(m.e);
        else combate?.recebe(m);
      },
      expulso: () => { alert("O professor tirou você da sala."); location.reload(); },
    },
  });
  await rede.conecta();
  if (!criar && !(await rede.esperaSala())) {
    rede.cli.end(true);
    throw new Error(`Não achei a sala ${sala}. Confira o código ou peça para o professor criar de novo.`);
  }
  if (!souProfessor && rede.lista.length && !rede.lista.includes(normNome(nome))) {
    rede.cli.end(true);
    throw new Error(`O nome "${nome}" não está na lista da turma. Escreva o seu primeiro nome, do jeito que o professor cadastrou.`);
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
  paleta[8] = BALAO;                           // todo mundo começa com balões d'água no último espaço
  montaBarra();
  montaInventario();
  mensagem("", criar ? `Sala criada! Código: ${sala}. Mostre para a turma.` : `Você entrou na sala ${sala}.`, true);
  if (criar) aviso(`Código da sala: ${sala}`, 15000);
  $("fps").classList.toggle("esconde", !mostraFps);
  abrePausa();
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
  const corCeu = new THREE.Color(0x8fd0f2);
  cena.background = corCeu;
  // distância de visão: leve (3 pedaços) para Chromebook fraco, normal (4) ou longe (6)
  mundo.raio = { leve: 3, normal: 4, longe: 6 }[guarda.get("graficos") || "normal"] || 4;
  const alcance = mundo.raio * 16;
  cena.fog = new THREE.Fog(corCeu.clone(), alcance * 0.55, alcance - 2);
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
  // o braço gira em volta do ombro, que fica fora da tela (embaixo, à direita), então nunca "solta" do corpo
  mao = new THREE.Group();
  mao.position.set(0.6, -0.85, -0.2);
  braco = criaBraco(aparencia);
  braco.position.set(0, -0.34, 0);          // o ombro é a ponta de cima do braço
  braco.scale.set(0.95, 1.25, 0.95);
  const ombro = new THREE.Group();
  ombro.add(braco);
  mao.add(ombro);
  mao.userData.ombro = ombro;
  blocoMao = new THREE.Mesh(new THREE.BufferGeometry(), mundo.material);
  blocoMao.scale.setScalar(0.26);
  blocoMao.rotation.set(0.25, 0.75, 0);
  blocoMao.position.set(-0.2, 0.42, -0.55);
  mao.add(blocoMao);
  cenaMao.add(mao);
  renderer.autoClear = false;
  combate = new Combate({ cena, rede, eu: () => eu, outros, solido: (x, y, z) => solido(x, y, z),
    dano: (n, motivo, pvp) => dano(n, motivo, pvp), mensagem,
    empurra: kb => { eu.vel.x += kb[0]; eu.vel.z += kb[2]; eu.vel.y = Math.max(eu.vel.y, kb[1]); eu.empurrado = 0.45; eu.chao = false; som.toca("soco"); },
    molhado: () => { som.toca("respingo"); molha(); } });
  ceu = new Ceu(cena, H + 14);
  combate.baloesLigados = baloesLigados;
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
  // o balão d'água mora sempre no último espaço (9) e não sai de lá (se a brincadeira estiver ligada)
  for (let i = 0; i < 8; i++) if (paleta[i] === BALAO) paleta[i] = 0;
  if (baloesLigados) paleta[8] = BALAO;
  else if (paleta[8] === BALAO) paleta[8] = 0;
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
  if (criativo()) { paleta = (guarda.get("paleta") || PALETA_INICIAL.slice()).slice(0, 8).concat(BALAO); vida = 20; }
  else {
    if (!podeVoar()) eu.voando = false;
    paleta = paleta.map(id => (id === BALAO || inventario.get(id) ? id : 0));
  }
  mensagem("", criativo() ? "Modo criativo: blocos infinitos, F voa." : "Modo sobrevivência: minere, junte blocos e construa!", true);
  montaBarra(); montaInventario();
}
/** Balão d'água entra na barra quando o modo batalha liga e sai quando desliga. */
function ajustaBalao() {
  if (baloesLigados && !paleta.includes(BALAO)) paleta[8] = BALAO;
  $("batalha").classList.toggle("esconde", !combate?.podeBrigar());
  montaBarra();
}
let ultimoDano = 0;
function dano(n, motivo, pvp = false) {
  if ((criativo() && !pvp) || n <= 0) return;
  ultimoDano = performance.now();
  vida = Math.max(0, vida - n);
  som.toca("dano");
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
  const poeNaBarra = id => {
    const i = selecionado === 8 && baloesLigados ? 0 : selecionado;   // o último espaço é dos balões
    paleta[i] = id; selecionado = i;
    if (criativo()) guarda.set("paleta", paleta.slice(0, 8)); montaBarra(); fechaPaineis();
  };
  if (criativo()) {
    titulo.textContent = "Todos os blocos";
    dica.textContent = "Clique num bloco para colocá-lo no espaço selecionado da barra.";
    const ids = [];
    BLOCOS.forEach((def, id) => { if (def && id !== 20 && id !== BAU && id !== PORTA_ABERTA && id !== AGUA && id !== FORNALHA_ACESA && id !== TOTEM && id !== 51) ids.push(id); });
    for (const id of [...ids, ...Object.keys(OBJETOS).map(Number)]) {
      const b = document.createElement("button");
      b.appendChild(iconeItem(id, 40)); b.appendChild(document.createTextNode(nomeItem(id)));
      b.onclick = () => poeNaBarra(id);
      g.appendChild(b);
    }
    return;
  }
  titulo.textContent = "Inventário e receitas";
  dica.textContent = "Clique num bloco para pôr na barra. Embaixo, as receitas: clique para fazer.";
  const meus = [...inventario].filter(([, n]) => n > 0);
  if (!meus.length) g.appendChild(Object.assign(document.createElement("div"), { textContent: "Ainda vazio: segure o clique num bloco para minerar.", style: "color:#bbb;grid-column:1/-1" }));
  for (const [id, n] of meus) {
    const b = document.createElement("button");
    b.appendChild(iconeItem(id, 40)); b.appendChild(document.createTextNode(`${nomeItem(id)} ×${n}`));
    b.onclick = () => poeNaBarra(id);
    g.appendChild(b);
  }
  const temBancada = bancadaPerto();
  const t = document.createElement("h2");
  t.textContent = temBancada ? "Receitas (bancada perto: todas liberadas)" : "Receitas (fique perto de uma bancada para as de ferramenta e porta)";
  t.style.cssText = "grid-column:1/-1;margin:12px 0 0;font-size:17px";
  g.appendChild(t);
  for (const r of RECEITAS) {
    const pode = r.pede.every(([id, n]) => (inventario.get(id) || 0) >= n) && (!r.bancada || temBancada);
    const b = document.createElement("button");
    b.className = "receita"; b.disabled = !pode;
    b.appendChild(iconeItem(r.faz[0], 40));
    b.appendChild(document.createTextNode(r.nome));
    const pede = document.createElement("small");
    pede.textContent = r.pede.map(([id, n]) => `${n} ${nomeItem(id)}`).join(" + ") + (r.bancada && !temBancada ? " · precisa de bancada" : "");
    b.appendChild(pede);
    b.onclick = () => {
      if (!r.pede.every(([id, n]) => (inventario.get(id) || 0) >= n) || (r.bancada && !bancadaPerto())) return;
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
const pausado = () => !$("pausa").classList.contains("esconde");
document.addEventListener("pointerlockchange", () => {
  const preso = document.pointerLockElement === tela();
  if (!preso && eu && !chatAberto && !algumPainel()) abrePausa();
  if (preso) $("pausa").classList.add("esconde");
});
function abrePausa() { montaPausa(); $("pausa").classList.remove("esconde"); teclas.clear(); minerando = false; }
function voltaAoJogo() { $("pausa").classList.add("esconde"); tela().requestPointerLock(); }
const algumPainel = () => ["inventario", "ajuda", "bau", "emotes"].some(id => !$(id).classList.contains("esconde"));
function fechaPaineis() {
  for (const id of ["inventario", "ajuda", "bau", "emotes"]) $(id).classList.add("esconde");
  tela().requestPointerLock();
}
function abrePainel(id) {
  $(id).classList.remove("esconde");
  $("pausa").classList.add("esconde");
  document.exitPointerLock();
}
for (const id of ["inventario", "ajuda", "bau", "emotes"]) $(id).addEventListener("click", e => { if (e.target.id === id) fechaPaineis(); });

// menu de pausa (Esc): FPS, gráficos, sensibilidade, som, emotes, ajuda, sair
function montaPausa() {
  const lista = $("pausa").querySelector(".botoes");
  lista.innerHTML = "";
  const botao = (texto, fn, classe = "") => {
    const b = document.createElement("button");
    b.className = "mc grande " + classe; b.textContent = texto;
    b.onclick = e => { e.stopPropagation(); fn(); };
    lista.appendChild(b);
  };
  // professor (e quem estiver de anfitrião) vê sempre o código grande para falar para a turma
  const cod = $("pausa").querySelector(".codigo");
  cod.classList.toggle("esconde", !(souProfessor || rede.ehHost));
  cod.innerHTML = `<small>Código da sala</small><b>${rede.sala}</b><small>${rede.lista.length ? rede.lista.length + " nomes na lista da turma" : "sem lista: qualquer nome entra"}</small>`;
  botao("Voltar ao jogo", voltaAoJogo, "amarelo");
  botao(`Balões e socos: ${baloesLigados ? "ligados" : "desligados (só construir)"}`, () => {
    baloesLigados = !baloesLigados; guarda.set("baloes", baloesLigados); combate.baloesLigados = baloesLigados;
    if (!baloesLigados && combate.ativo) combate.alterna();
    mensagem("", baloesLigados ? "Balões e socos ligados: você joga, bate e pode ser molhado." :
      "Balões e socos desligados: você não joga nem bate, e ninguém te molha nem te empurra.", true);
    ajustaBalao(); mostraVida(); montaPausa();
  });
  botao(!combate.liberado ? "Modo batalha: o professor não liberou" : !baloesLigados ? "Modo batalha: ligue os balões e socos antes" :
    `Modo batalha: ${combate.ativo ? "ligado" : "desligado"}`, () => { alternaBatalha(); montaPausa(); });
  botao(`Mostrar FPS: ${mostraFps ? "sim" : "não"}`, () => { mostraFps = !mostraFps; guarda.set("fps", mostraFps); $("fps").classList.toggle("esconde", !mostraFps); montaPausa(); });
  const gr = guarda.get("graficos") || "normal";
  const nomesGr = { leve: "Leve", normal: "Normal", longe: "Longe" };
  botao(`Gráficos: ${nomesGr[gr]}`, () => {
    const prox = { leve: "normal", normal: "longe", longe: "leve" }[gr];
    guarda.set("graficos", prox); aplicaGraficos(); montaPausa();
  });
  botao(`Sensibilidade do mouse: ${Math.round(sensib * 100)}%`, () => {
    sensib = [0.5, 0.75, 1, 1.25, 1.5, 2][([0.5, 0.75, 1, 1.25, 1.5, 2].indexOf(sensib) + 1) % 6];
    guarda.set("sensib", sensib); montaPausa();
  });
  botao(`Som: ${som.ligado() ? "ligado" : "desligado"}`, () => { som.liga(!som.ligado()); guarda.set("som", som.ligado()); montaPausa(); });
  botao("Emotes (G)", () => abrePainel("emotes"));
  botao("Ajuda e comandos (H)", () => abrePainel("ajuda"));
  botao("Sair da sala", () => { if (confirm("Sair da sala?")) { rede.cli?.end(true); location.href = location.pathname; } });
}
function alternaBatalha() {
  if (!baloesLigados && !combate.ativo) return mensagem("", "Você está com balões e socos desligados (Esc para ligar).", true);
  combate.alterna(); ajustaBalao(); mostraVida();
}
function aplicaGraficos() {
  mundo.raio = { leve: 3, normal: 4, longe: 6 }[guarda.get("graficos") || "normal"] || 4;
  const alcance = mundo.raio * 16;
  cena.fog.near = alcance * 0.55; cena.fog.far = alcance - 2;
  camera.far = alcance + 24; camera.updateProjectionMatrix();
}

// clicou na tela sem o mouse preso (sem menu aberto): volta a jogar
document.addEventListener("click", e => {
  if (eu && e.target === tela() && document.pointerLockElement !== tela() && !pausado() && !algumPainel() && !chatAberto) tela().requestPointerLock();
});
document.addEventListener("mousemove", e => {
  if (document.pointerLockElement !== tela() || !eu) return;
  eu.yaw -= e.movementX * 0.0024 * sensib;
  eu.pitch = Math.max(-1.55, Math.min(1.55, eu.pitch - e.movementY * 0.0024 * sensib));
});
let minerando = false, alvoMinerando = null, progresso = 0;
document.addEventListener("mousedown", e => {
  if (document.pointerLockElement !== tela() || !eu) return;
  if (e.button === 0) {
    bate();                                     // sempre dá o soquinho, mesmo no ar
    if (combate.soca(olho(), direcaoOlhar())) return;
    minerando = true; if (criativo()) quebra();
  }
  if (e.button === 2) {
    const a = alvo();
    if (a && a.b === BAU) { abreBau(a); return; }
    if (a && (a.b === PORTA || a.b === PORTA_ABERTA)) { alternaPorta(a); return; }
    if (a && a.b === BANCADA && !criativo()) { montaInventario(); abrePainel("inventario"); return; }
    if (a && a.b === TOTEM) { falaTotem(a); return; }
    if (a && (a.b === FORNALHA || a.b === FORNALHA_ACESA)) { abreFornalha(a); return; }
    if (paleta[selecionado] === BALAO) { if (combate.joga(olho(), direcaoOlhar())) { bate(); som.toca("balao"); montaBarra(); } return; }
    coloca();
  }
});
document.addEventListener("mouseup", e => { if (e.button === 0) { minerando = false; progresso = 0; } });
document.addEventListener("contextmenu", e => e.preventDefault());
document.addEventListener("wheel", e => { if (document.pointerLockElement === tela()) escolhe(selecionado + Math.sign(e.deltaY)); });

let ultimoW = 0, correndo = false, ultimoEspaco = 0;
document.addEventListener("keydown", e => {
  if (!eu) return;
  if (chatAberto) {
    if (e.key === "Enter") enviaDigitado();
    if (e.key === "Escape") fechaChat();
    return;
  }
  if (e.key === "Tab") { e.preventDefault(); mostraLista(); $("lista").classList.remove("esconde"); return; }
  if (algumPainel()) {
    if (!$("emotes").classList.contains("esconde") && e.key >= "1" && e.key <= "5") { escolheEmote(["67", "tchau", "danca", "palmas", "jamal"][Number(e.key) - 1]); return; }
    if (["Escape", "h", "H", "e", "E", "g", "G"].includes(e.key)) fechaPaineis();
    return;
  }
  if (pausado()) return;
  const k = e.key.toLowerCase();
  const agora = performance.now();
  if (e.code === "KeyW" && !e.repeat) { if (agora - ultimoW < 280) correndo = true; ultimoW = agora; }   // W duas vezes corre
  if (e.code === "Space" && !e.repeat) {
    if (podeVoar() && agora - ultimoEspaco < 280) { eu.voando = !eu.voando; eu.vel.y = 0; }               // espaço duas vezes voa
    ultimoEspaco = agora;
  }
  teclas.add(e.code);
  if (k >= "1" && k <= "9") escolhe(Number(k) - 1);
  if (k === "f") {
    if (!podeVoar()) mensagem("", "Voar só no modo criativo (ou achando o Modo Voo escondido na ilha!).", true);
    else { eu.voando = !eu.voando; eu.vel.y = 0; }
  }
  if (k === "v") terceiraPessoa = !terceiraPessoa;
  if (k === "b") alternaBatalha();
  if (k === "g") abrePainel("emotes");
  if (k === "e") { montaInventario(); abrePainel("inventario"); }
  if (k === "h") abrePainel("ajuda");
  if (k === "r") { eu.pos.set(...mundo.spawn); eu.vel.set(0, 0, 0); }
  if (k === "t" || e.key === "Enter" || e.key === "/") { e.preventDefault(); abreChat(e.key === "/" ? "/" : ""); }
  if (e.code === "Space") e.preventDefault();
});
document.addEventListener("keyup", e => {
  teclas.delete(e.code);
  if (e.code === "KeyW") correndo = false;
  if (e.key === "Tab") $("lista").classList.add("esconde");
});
window.addEventListener("blur", () => { teclas.clear(); correndo = false; });

// emotes (G): o boneco faz a animação para todo mundo ver por 3 segundos
function escolheEmote(nome) {
  meuBoneco.fazEmote(nome);
  rede.enviaEvento({ tipo: "emote", e: nome });
  if (fotoAte > performance.now()) { fotoEmote = nome; ultEmoteFoto = performance.now(); }
  confereDanca(nome);
  if (!terceiraPessoa) { terceiraPessoa = true; setTimeout(() => (terceiraPessoa = false), 3200); }   // para você ver o seu boneco
  fechaPaineis();
}
for (const b of document.querySelectorAll("#emotes [data-emote]")) b.onclick = () => escolheEmote(b.dataset.emote);

// baús: materiais na praça (infinitos, 16 por clique) e tesouros espalhados (cada um pega uma vez)
let bauAberto = null;
function conteudoBau(a) {
  const v = mundo.voo?.bau;
  if (v && a.x === v[0] && a.y === v[1] && a.z === v[2]) return { tipo: "voo", itens: [] };
  if (Math.abs(a.x - Math.floor(L / 2)) < 8 && Math.abs(a.z - Math.floor(L / 2)) < 8)
    return { tipo: "materiais", itens: [7, 8, 9, 10, 11, 12, 15, 16, 17, 21, 22, 39, 40, 13, 18, 19, 14, 24, 4, 23, 36, 37, 38, 41, 42, 43, 44, 45]
      .map(id => [id, 16]).concat([[BANCADA, 1], [PORTA, 4]]) };
  const pego = guarda.get("baus_" + rede.sala) || [];
  if (pego.includes(a.x + "," + a.y + "," + a.z)) return { tipo: "tesouro", itens: [] };
  let s = (a.x * 73856093) ^ (a.z * 19349663) ^ (a.y * 83492791);
  const r = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const opcoes = [[7, 12], [8, 10], [9, 8], [10, 8], [15, 8], [16, 8], [17, 8], [19, 3], [24, 4], [108, 6], [27, 4], [28, 3], [29, 1], [14, 4],
    [102, 1], [104, 1], [105, 1], [46, 1], [106, 3], [107, 2], [FORNALHA, 1]];
  const itens = [];
  for (let i = 0; i < 4; i++) { const [id, n] = opcoes[Math.floor(r() * opcoes.length)]; itens.push([id, n]); }
  return { tipo: "tesouro", itens };
}
function abreBau(a) {
  bauAberto = a;
  montaBau();
  abrePainel("bau");
  som.toca("pega");
}
function montaBau() {
  const a = bauAberto, c = conteudoBau(a);
  const g = $("bau").querySelector(".grade");
  if (c.tipo === "voo") return montaBauVoo(g);
  $("bau").querySelector("h2").textContent = c.tipo === "materiais" ? "Baú de materiais" : "Baú do tesouro";
  $("bau").querySelector("p").textContent = c.tipo === "materiais" ? "Clique num bloco para pegar 16. Pode voltar e pegar mais!" :
    c.itens.length ? "Achou um tesouro! Clique para pegar tudo." : "Esse baú já está vazio (você já pegou o tesouro).";
  g.innerHTML = "";
  for (const [id, n] of c.itens) {
    const b = document.createElement("button");
    b.appendChild(iconeItem(id, 40)); b.appendChild(document.createTextNode(`${nomeItem(id)} ×${n}`));
    b.onclick = () => {
      if (c.tipo === "tesouro") {
        for (const [i2, n2] of c.itens) recebeDoBau(i2, n2);
        const pego = guarda.get("baus_" + rede.sala) || [];
        pego.push(a.x + "," + a.y + "," + a.z); guarda.set("baus_" + rede.sala, pego);
        mensagem("", "Tesouro guardado no inventário!", true);
      } else recebeDoBau(id, n);
      som.toca("pega");
      montaBau();
    };
    g.appendChild(b);
  }
}
function recebeDoBau(id, n) {
  if (criativo()) { if (!paleta.includes(id)) { paleta[selecionado === 8 ? 0 : selecionado] = id; montaBarra(); } return; }
  ganha(id, n);
}

// ---------------------------------------------------------------- Modo Voo escondido
function salvaEtapa(n) { if (n > etapaVoo) { etapaVoo = n; guarda.set("etapaVoo_" + rede.sala, n); } }
function ehTotemDaPraca(a) { const t = mundo.voo?.totem; return t && a.x === t[0] && a.z === t[2]; }
function falaTotem(a) {
  bate();
  som.toca("pega");
  if (temVoo) return aviso("Totem misterioso: você já tem o Modo Voo! Aperte F para voar.");
  const dono = rede.voo ? ` (O Modo Voo já foi achado por ${rede.voo[1]}.)` : "";
  if (ehTotemDaPraca(a)) {
    if (etapaVoo >= 1) return aviso("Totem misterioso: siga as pedras marcadas com a abelha que saem daqui. Elas levam até outro totem." + dono, 12000);
    seqEmote = [];
    return aviso("Totem misterioso: quer o MODO VOO? Aqui pertinho de mim, faça os emotes (G) nesta ordem: dançar, 67, dançar de novo, tchau e palmas." + dono, 14000);
  }
  if (etapaVoo < 1) return aviso("Este totem está dormindo. Comece pelo totem misterioso da praça.", 9000);
  salvaEtapa(2);
  aviso("Totem do fim da trilha: o tesouro está enterrado bem embaixo de mim, uns 8 blocos para baixo. Cave do lado!" + dono, 14000);
}
function confereDanca(nome) {
  const t = mundo.voo?.totem;
  if (!t || etapaVoo >= 1 || temVoo || Math.hypot(eu.pos.x - t[0] - 0.5, eu.pos.z - t[2] - 0.5) > 7) return;
  if (nome === SEQ_VOO[seqEmote.length]) seqEmote.push(nome);
  else {
    if (seqEmote.length) mensagem("", "O totem apagou... Comece de novo: dançar, 67, dançar, tchau e palmas.", true);
    seqEmote = nome === SEQ_VOO[0] ? [nome] : [];
  }
  if (!seqEmote.length) return;
  if (seqEmote.length < SEQ_VOO.length) { mensagem("", `O totem brilhou! (${seqEmote.length} de ${SEQ_VOO.length}) Agora: ${NOME_EMOTE[SEQ_VOO[seqEmote.length]]}.`, true); som.toca("pega"); return; }
  salvaEtapa(1);
  seqEmote = [];
  som.toca("agua");
  aviso("O totem acordou! Dica 2: siga as pedras marcadas com a abelha que saem do totem. No fim da trilha tem outro totem: clique direito nele.", 15000);
  mensagem("", "Dica 2: siga a trilha de pedras marcadas que sai do totem da praça.", true);
}
function iconeAsas(tam = 40) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = tam;
  const g = cv.getContext("2d"), u = tam / 16;
  g.fillStyle = "#9b8fd6";
  for (const lado of [-1, 1]) {
    g.beginPath(); g.moveTo(8 * u, 3 * u); g.lineTo((8 + lado * 7) * u, 5 * u); g.lineTo((8 + lado * 5) * u, 14 * u); g.lineTo((8 + lado * 1) * u, 12 * u); g.fill();
  }
  g.fillStyle = "#6a5fb0"; g.fillRect(7.5 * u, 3 * u, u, 9 * u);
  return cv;
}
function montaBauVoo(g) {
  $("bau").querySelector("h2").textContent = "Baú do Modo Voo";
  const p = $("bau").querySelector("p");
  g.innerHTML = "";
  if (temVoo) { p.textContent = "As asas já são suas! Aperte F (ou espaço duas vezes) para voar."; return; }
  if (rede.voo) { p.textContent = `Que pena: ${rede.voo[1]} achou o Modo Voo primeiro. Mas parabéns por chegar até aqui!`; return; }
  if (etapaVoo < 1) { p.textContent = "Uma magia tranca este baú. Comece pelo totem misterioso da praça."; return; }
  p.textContent = "Você achou! Só o primeiro da sala ganha as asas. Clique para pegar.";
  const b = document.createElement("button");
  b.appendChild(iconeAsas(40)); b.appendChild(document.createTextNode("Modo Voo (asas)"));
  b.onclick = () => { p.textContent = "Abrindo o baú..."; b.disabled = true; rede.pedeVoo(); setTimeout(() => !$("bau").classList.contains("esconde") && montaBau(), 2500); };
  g.appendChild(b);
}
let vooAvisado = false;
function achouVoo(vo) {
  if (vo[0] === rede.id) {
    if (!temVoo) {
      temVoo = true; guarda.set("voo_" + rede.sala, true);
      aviso("Você achou o MODO VOO! Aperte F ou espaço duas vezes para voar, igual no criativo.", 12000);
      som.toca("agua");
      rede.enviaChat(`${rede.nome} achou o Modo Voo escondido!`);
    }
  } else if (!vooAvisado && !temVoo) aviso(`${vo[1]} achou o Modo Voo escondido!`, 8000);
  vooAvisado = true;
  if (bauAberto && !$("bau").classList.contains("esconde")) montaBau();
}

// ---------------------------------------------------------------- fornalha
let fornalhaAberta = null;
function abreFornalha(a) {
  fornalhaAberta = a;
  bate();
  montaFornalha();
  abrePainel("bau");
}
function montaFornalha() {
  const g = $("bau").querySelector(".grade");
  $("bau").querySelector("h2").textContent = "Fornalha";
  $("bau").querySelector("p").textContent = criativo() ? "No criativo você já tem tudo: a fornalha é só enfeite." :
    "Clique para derreter (até 8 de uma vez). Cada um gasta 1 carvão. Ela fica acesa enquanto trabalha.";
  g.innerHTML = "";
  if (criativo()) return;
  for (const r of DERRETE) {
    const tem = inventario.get(r.de) || 0, carvao = inventario.get(108) || 0;
    const n = Math.min(8, tem, r.semCarvao ? 8 : carvao);
    const b = document.createElement("button");
    b.className = "receita"; b.disabled = n <= 0;
    b.appendChild(iconeItem(r.faz, 40));
    b.appendChild(document.createTextNode(r.nome));
    const pede = document.createElement("small");
    pede.textContent = `1 ${nomeItem(r.de)}${r.semCarvao ? "" : " + 1 Carvão"} (você tem ${tem})`;
    b.appendChild(pede);
    b.onclick = () => derrete(r, n);
    g.appendChild(b);
  }
}
function derrete(r, n) {
  const a = fornalhaAberta;
  if (!a || n <= 0) return;
  inventario.set(r.de, inventario.get(r.de) - n);
  if (!r.semCarvao) inventario.set(108, inventario.get(108) - n);
  montaBarra();
  const acende = b => { if (mundo.get(a.x, a.y, a.z) !== b && mundo.set(a.x, a.y, a.z, b)) rede.enviaEdicao(a.x, a.y, a.z, b); };
  acende(FORNALHA_ACESA);
  mensagem("", `A fornalha acendeu: ${n} × ${r.nome} saindo...`, true);
  som.toca("agua", 0.5);
  setTimeout(() => {
    ganha(r.faz, n);
    som.toca("pega");
    mensagem("", `Pronto: ${n} × ${nomeItem(r.faz)} no inventário.`, true);
    if (mundo.get(a.x, a.y, a.z) === FORNALHA_ACESA) acende(FORNALHA);
    if (fornalhaAberta === a && !$("bau").classList.contains("esconde")) montaFornalha();
  }, 900 + n * 450);
  montaFornalha();
}

// ---------------------------------------------------------------- /foto
const FOTO_SEG = 40;
function fazFoto() {
  const p = mundo.placa, cx = Math.floor(mundo.centro[0]), cz = p.z0;
  const ids = [...outros.keys()], l = {};
  const porFila = 9;
  ids.forEach((id, i) => {
    const fila = Math.floor(i / porFila), naFila = Math.min(porFila, ids.length - fila * porFila), k = i % porFila;
    const x = cx + 0.5 + (k - (naFila - 1) / 2) * 1.3 + (fila % 2) * 0.65, z = cz - 8 + fila * 1.8;   // 1ª fila mais perto da câmera
    l[id] = [+x.toFixed(2), mundo.topo(Math.floor(x), Math.floor(z)) + 1.05, +z.toFixed(2)];
  });
  rede.enviaEvento({ tipo: "foto", l, s: FOTO_SEG });
  // o professor fica voando de frente para a turma, sem a barra e o braço na tela
  eu.voando = true; eu.vel.set(0, 0, 0);
  // dentro da praça (nada na frente) e com a lente mais aberta: a placa BOAS FÉRIAS cabe inteira
  eu.pos.set(cx + 0.5, mundo.centro[1] + 5, cz - 13.5);
  eu.yaw = Math.PI; eu.pitch = -0.13;
  terceiraPessoa = false;
  fotoHud = true; fotoAte = performance.now() + FOTO_SEG * 1000;
  $("hud").classList.add("modofoto");
  aviso(`Hora da foto! ${ids.length} alunos por ${FOTO_SEG} s.`, 2500);
  mensagem("", "Foto: voe para ajeitar (W A S D, espaço sobe, Shift desce) e tire o print. /foto fim encerra.", true);
}
function recebeFoto(m) {
  if (m.fim) return terminaFoto();
  const meu = m.l && m.l[rede.id];
  if (!Array.isArray(meu) || meu.length !== 3) return;
  fecharTudoParaFoto();
  eu.pos.set(...meu.map(Number)); eu.vel.set(0, 0, 0); eu.voando = false;
  eu.yaw = 0; eu.pitch = 0.05;
  fotoHud = false;
  fotoAte = performance.now() + Math.min(90, Number(m.s) || FOTO_SEG) * 1000;
  fotoEmote = "danca"; ultEmoteFoto = 0;
  terceiraPessoa = true;
  aviso("HORA DA FOTO! Fique no lugar e olhe para o professor. Aperte G e escolha o seu emote: ele repete até a foto acabar.", 9000);
}
function fecharTudoParaFoto() {
  for (const id of ["inventario", "ajuda", "bau"]) $(id).classList.add("esconde");
}
function terminaFoto() {
  if (!fotoAte) return;
  const eraProf = fotoHud;
  fotoAte = 0; fotoHud = false;
  $("hud").classList.remove("modofoto");
  terceiraPessoa = false;
  mensagem("", eraProf ? "Foto encerrada." : "Foto encerrada! Pode andar de novo.", true);
}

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
    case "foto": if (soHost()) {
      if (arg === "fim") { rede.enviaEvento({ tipo: "foto", fim: 1 }); terminaFoto(); break; }
      fazFoto();
    } break;
    case "encerrar": if (soHost() && confirm("Encerrar a sala para todo mundo?")) { rede.encerra(); setTimeout(() => location.reload(), 600); } break;
    default: mensagem("", "Comandos do professor: /aviso, /combate, /criativo, /sobrevivencia, /travar, /destravar, /expulsar nome, /foto, /foto fim, /encerrar.", true);
  }
}

// ---------------------------------------------------------------- construir
function direcaoOlhar() {
  return new THREE.Vector3(-Math.sin(eu.yaw) * Math.cos(eu.pitch), Math.sin(eu.pitch), -Math.cos(eu.yaw) * Math.cos(eu.pitch));
}
function olho() { return new THREE.Vector3(eu.pos.x, eu.pos.y + (eu.agachado ? 1.32 : 1.62), eu.pos.z); }
function alvo() { return mundo.mira(olho(), direcaoOlhar(), 6); }

let ultBateRede = 0;
function bate() {
  balanco = 1;
  meuBoneco?.bate();
  if (performance.now() - ultBateRede > 250) { ultBateRede = performance.now(); rede.enviaEvento({ tipo: "bate" }); }
}
function quebra() {
  bate();
  if (travado && !rede.ehHost) return mensagem("", "A construção está travada pelo professor.", true);
  const a = alvo();
  if (!a || !QUEBRAVEL(a.b)) return;
  if (mundo.protegido(a.x, a.y, a.z)) return mensagem("", "A placa BOAS FÉRIAS não quebra. 🙂", true);
  if (mundo.set(a.x, a.y, a.z, AR)) {
    som.toca("quebra");
    rede.enviaEdicao(a.x, a.y, a.z, AR);
    if (a.b === PORTA || a.b === PORTA_ABERTA) for (const dy of [1, -1]) {   // a outra metade da porta vai junto
      const o = mundo.get(a.x, a.y + dy, a.z);
      if ((o === PORTA || o === PORTA_ABERTA) && mundo.set(a.x, a.y + dy, a.z, AR)) { rede.enviaEdicao(a.x, a.y + dy, a.z, AR); break; }
    }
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
  if (!a || !QUEBRAVEL(a.b) || mundo.protegido(a.x, a.y, a.z)) {
    if (a && mundo.protegido(a.x, a.y, a.z) && progresso === 0) { progresso = -1; mensagem("", "A placa BOAS FÉRIAS não quebra. 🙂", true); }
    racha.material.opacity = 0; return;
  }
  if (progresso < 0) progresso = 0;
  const chave = a.x + "," + a.y + "," + a.z;
  if (chave !== alvoMinerando) { alvoMinerando = chave; progresso = 0; }
  const ferr = FERRAMENTAS[paleta[selecionado]];
  progresso += dt * (ferr && ferr.tipo.has(a.b) ? ferr.forca : 1) / (DUREZA[a.b] || 1);
  if (balanco <= 0) balanco = 1;              // continua batendo enquanto minera
  racha.position.set(a.x + 0.5, a.y + 0.5, a.z + 0.5);
  racha.material.opacity = Math.min(0.6, progresso * 0.6);
  if (progresso >= 1) { quebra(); progresso = 0; alvoMinerando = null; racha.material.opacity = 0; }
}
function alternaPorta(a) {
  bate();
  const novo = a.b === PORTA ? PORTA_ABERTA : PORTA;
  for (const dy of [0, 1, -1]) {
    const y = a.y + dy;
    if (dy && mundo.get(a.x, y, a.z) !== a.b) continue;
    if (mundo.set(a.x, y, a.z, novo)) rede.enviaEdicao(a.x, y, a.z, novo);
    if (dy) break;
  }
  som.toca("coloca", 0.6);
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
  if (!ehBloco(b) || quantos(b) <= 0) return;
  bate();
  if (b === PORTA) {                                  // porta tem dois blocos de altura
    if (mundo.get(x, y + 1, z) !== AR || ocupa(eu.pos) || !gasta(b)) return;
    for (const dy of [0, 1]) if (mundo.set(x, y + dy, z, PORTA)) rede.enviaEdicao(x, y + dy, z, PORTA);
    som.toca("coloca");
    return;
  }
  if (FLORES.has(b) && mundo.get(x, y - 1, z) !== 1 && mundo.get(x, y - 1, z) !== 2) return;   // flor só na grama/terra
  if (!gasta(b)) return;
  if (mundo.set(x, y, z, b)) { rede.enviaEdicao(x, y, z, b); som.toca("coloca"); }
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
// valores do Minecraft: anda 4,3 blocos/s, corre 5,6, agachado 1,3; pulo de ~1,25 bloco; gravidade 32
const GRAVIDADE = 32, PULO = 8.9;
function apoiado(p) {           // tem chão embaixo da caixa do jogador?
  for (let x = Math.floor(p.x - LARG); x <= Math.floor(p.x + LARG - 1e-6); x++)
    for (let z = Math.floor(p.z - LARG); z <= Math.floor(p.z + LARG - 1e-6); z++)
      if (solido(x, Math.floor(p.y - 0.05), z)) return true;
  return false;
}
function naAgua(dy = 0.4) { return mundo.get(Math.floor(eu.pos.x), Math.floor(eu.pos.y + dy), Math.floor(eu.pos.z)) === AGUA; }
function move(dtTotal) {
  if (!(dtTotal > 0)) return;
  const n = Math.max(1, Math.ceil(dtTotal / 0.0125));
  for (let i = 0; i < n; i++) passoFisica(dtTotal / n);
}
function passoFisica(dt) {
  const parado = fotoAte > performance.now() && !fotoHud;      // na foto os alunos ficam no lugar
  const frente = parado ? 0 : (teclas.has("KeyW") ? 1 : 0) - (teclas.has("KeyS") ? 1 : 0);
  const lado = parado ? 0 : (teclas.has("KeyD") ? 1 : 0) - (teclas.has("KeyA") ? 1 : 0);
  const shift = teclas.has("ShiftLeft") || teclas.has("ShiftRight");
  const agua = naAgua() && !eu.voando;
  eu.agachado = shift && !eu.voando && !agua;
  if (frente <= 0) correndo = false;
  const corre = correndo && !eu.agachado;
  let vel = eu.voando ? (corre ? 21 : 10.9) : eu.agachado ? 1.3 : corre ? 5.6 : 4.3;
  if (agua) vel *= 0.55;
  const sx = Math.sin(eu.yaw), cz = Math.cos(eu.yaw);
  let dx = -sx * frente + cz * lado, dz = -cz * frente - sx * lado;
  const n = Math.hypot(dx, dz) || 1;
  dx = frente || lado ? dx / n * vel : 0; dz = frente || lado ? dz / n * vel : 0;
  eu.empurrado = Math.max(0, (eu.empurrado || 0) - dt);
  eu.subindo = Math.max(0, (eu.subindo || 0) - dt);
  const pega = eu.empurrado > 0 ? 0.03 : eu.voando || eu.subindo > 0 ? 0.25 : agua ? 0.12 : eu.chao ? 0.4 : 0.07;   // no ar quase não muda
  eu.vel.x += (dx - eu.vel.x) * Math.min(1, pega * dt * 60);
  eu.vel.z += (dz - eu.vel.z) * Math.min(1, pega * dt * 60);
  if (eu.voando) {
    const sobe = (teclas.has("Space") ? 1 : 0) - (shift ? 1 : 0);
    eu.vel.y += (sobe * 8 - eu.vel.y) * Math.min(1, 0.3 * dt * 60);
  } else if (agua && !(eu.subindo > 0)) {
    eu.caiuDe = null;
    eu.vel.y -= 9 * dt;                                         // na água afunda devagar
    if (teclas.has("Space")) eu.vel.y += 26 * dt;               // segura espaço para subir
    eu.vel.y = Math.max(-3, Math.min(eu.vel.y, 4));
  } else {
    eu.vel.y -= GRAVIDADE * dt;
    if (eu.vel.y < -60) eu.vel.y = -60;
    if (teclas.has("Space") && eu.chao && !parado) { eu.vel.y = PULO; eu.chao = false; }
  }
  // move por eixo, desfazendo o que bater
  const p = eu.pos;
  let bateuLado = false;
  for (const eixo of ["x", "z", "y"]) {
    const antes = p[eixo];
    p[eixo] += eu.vel[eixo] * dt;
    // agachado não cai da borda (igual ao Minecraft)
    if (eixo !== "y" && eu.agachado && eu.chao && !apoiado(p)) { p[eixo] = antes; eu.vel[eixo] = 0; continue; }
    if (colide(p)) {
      p[eixo] = antes;
      if (eixo === "y") {
        if (eu.vel.y < 0) {
          eu.chao = true;
          if (eu.caiuDe !== null) { dano(Math.floor(eu.caiuDe - p.y - 3), "caiu de um lugar alto"); eu.caiuDe = null; }
        }
        eu.vel.y = 0;
      } else { eu.vel[eixo] = 0; bateuLado = true; }
    } else if (eixo === "y") {
      eu.chao = false;
      if (eu.vel.y < 0 && eu.caiuDe === null && !eu.voando) eu.caiuDe = p.y;
      if (eu.vel.y >= 0 || eu.voando) eu.caiuDe = null;
    }
  }
  // saindo da água: encostou na borda nadando, dá o impulso para subir no bloco
  // (vale enquanto os pés ainda estão molhados, então dá para subir um bloco acima da água, como no Minecraft)
  if ((agua || (naAgua(0.05) && !eu.voando)) && bateuLado && (teclas.has("Space") || frente)) { eu.vel.y = Math.max(eu.vel.y, 9); eu.subindo = 0.35; }
  // empurra quem está colado em você (e você é empurrado também)
  for (const o of outros.values()) {
    const q = o.boneco.grupo.position;
    const ddx = p.x - q.x, ddz = p.z - q.z, d = Math.hypot(ddx, ddz);
    if (d < 0.6 && d > 0.001 && Math.abs(p.y - q.y) < 1.7) { eu.vel.x += ddx / d * 6 * dt * 10; eu.vel.z += ddz / d * 6 * dt * 10; }
  }
  // caiu da ilha flutuante: volta para a praça
  if (p.y < -24) {
    p.set(...mundo.spawn); eu.vel.set(0, 0, 0); eu.caiuDe = null;
    mensagem("", "Você caiu da ilha e voltou para a praça.", true);
  }
  if (p.y > H + 30) p.y = H + 30;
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
    o.paz = !!j.z;
    const rotulo = (j.n || o.nome) + (j.b ? " ⚔" : "") + (j.z ? " 🔨" : "");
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
    o.boneco.anima(dt, j.v || 0, j.r[1] || 0, !!j.f, !!j.a);
  }
  for (const [id, o] of outros) if (!vivos.has(id)) {
    cena.remove(o.boneco.grupo);
    o.boneco.libera();
    outros.delete(id);
    mensagem("", `${o.nome || "Alguém"} saiu da sala.`, true);
  }
}

// ---------------------------------------------------------------- mão em primeira pessoa
const DIR_BRACO = new THREE.Vector3(), BAIXO = new THREE.Vector3(0, -1, 0);
const matsFerramenta = {};
function materialFerramenta(id) {
  if (!matsFerramenta[id]) {
    const t = new THREE.CanvasTexture(iconeFerramenta(id, 16));
    t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
    matsFerramenta[id] = new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide });
  }
  return matsFerramenta[id];
}
const GIRO_BRACO = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.7);
function atualizaMao(dt, velH) {
  const id = paleta[selecionado];
  const segura = id && quantos(id) > 0 ? id : 0;
  if (segura !== blocoMaoId) {
    blocoMaoId = segura;
    blocoMao.geometry.dispose();
    if (OBJETOS[segura]) blocoMao.geometry = new THREE.PlaneGeometry(1.7, 1.7);
    else if (segura && segura !== BALAO) blocoMao.geometry = geometriaBloco(segura);
    else if (segura === BALAO) blocoMao.geometry = new THREE.SphereGeometry(0.26, 12, 10);
    blocoMao.material = segura === BALAO ? combate.matBalao : OBJETOS[segura] ? materialFerramenta(segura) : mundo.material;
    blocoMao.visible = !!segura;
    braco.visible = !segura;                    // mão vazia mostra o braço; com bloco, mostra o bloco
  }
  if (eu.chao && velH > 0.5) passos += dt * velH * 1.9;
  const bob = Math.sin(passos) * 0.03, bobY = Math.abs(Math.cos(passos)) * 0.035;
  balanco = Math.max(0, balanco - dt * 4.5);
  const s = balanco > 0 ? Math.sin((1 - balanco) * Math.PI) : 0;
  mao.position.set(0.6 + bob, -0.85 - bobY, -0.2);
  // o braço sai do ombro (fora da tela) e aponta para a frente; no soco ele vai para o meio e para cima
  DIR_BRACO.set(-0.18 - s * 0.3, 0.43 + s * 0.12, -0.7 - s * 0.12).normalize();
  mao.userData.ombro.quaternion.setFromUnitVectors(BAIXO, DIR_BRACO).multiply(GIRO_BRACO);   // gira para mostrar a lateral
  blocoMao.position.set(-0.2 - s * 0.25, 0.42 + s * 0.1, -0.55 - s * 0.12);
}

// ---------------------------------------------------------------- quadro
let ultimo = 0, ultEnvio = 0, ultPos = new THREE.Vector3(), quadros = 0, ultFps = 0;
// resolução automática: se o FPS cai, desenha com menos pixels (fica um tiquinho mais borrado e bem mais liso);
// quando sobra folga por uns segundos, volta a subir
let escala = params.get("hd") ? Math.min(devicePixelRatio, 2) : 1, folga = 0;
function ajustaResolucao(fps) {
  if (!document.hasFocus() || document.hidden) return;
  const max = params.get("hd") ? Math.min(devicePixelRatio, 2) : 1;
  if (fps < 48 && escala > 0.55) { escala = Math.max(0.55, escala - 0.1); folga = 0; }
  else if (fps >= 57) { if (++folga >= 4 && escala < max) { escala = Math.min(max, escala + 0.1); folga = 0; } else return; }
  else { folga = 0; return; }
  renderer.setPixelRatio(escala);
  renderer.setSize(innerWidth, innerHeight, false);
}
function molha() {
  window.__molhados = (window.__molhados || 0) + 1;
  $("molhado").classList.remove("esconde");
  clearTimeout(molha.t);
  molha.t = setTimeout(() => $("molhado").classList.add("esconde"), 900);
}
function quadro(agora) {
  const dt = Math.max(0, Math.min(0.1, (agora - ultimo) / 1000));   // o 1º quadro pode vir negativo; a física divide em passos pequenos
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
  if (fotoAte) {
    if (performance.now() > fotoAte) terminaFoto();
    else if (!fotoHud && performance.now() - ultEmoteFoto > 3000) { ultEmoteFoto = performance.now(); meuBoneco.fazEmote(fotoEmote); rede.enviaEvento({ tipo: "emote", e: fotoEmote }); }
  }
  if (vida < 20 && performance.now() - ultimoDano > 5000 && (agora % 3000) < dt * 1000) { vida++; mostraVida(); }
  if (combate.podeBrigar() && paleta[selecionado] === BALAO && (agora % 500) < dt * 1000) montaBarra();
  ceu.atualiza(camera, hora, luz, t);
  // debaixo d'água: tela azulada e névoa curta
  const cabecaNaAgua = mundo.get(Math.floor(eu.pos.x), Math.floor(eu.pos.y + 1.62), Math.floor(eu.pos.z)) === AGUA;
  $("subagua").classList.toggle("esconde", !cabecaNaAgua);
  if (cabecaNaAgua) { cena.fog.color.setRGB(0.1, 0.25, 0.55); cena.fog.near = 1; cena.fog.far = 14; }
  else if (cena.fog.near === 1) aplicaGraficos();
  // balões enchem na água
  const molhou = naAgua(0.2);
  if (combate.enche(dt, molhou)) {                   // encostou na água: enche na hora
    montaBarra();
    if (!eu.estavaNaAgua) { mensagem("", "Balões d'água cheios! (" + combate.baloes + ")", true); som.toca("agua"); }
  }
  if (molhou && !eu.estavaNaAgua) som.toca("agua", 0.6);
  eu.estavaNaAgua = molhou;
  if (molhou && (agora % 400) < dt * 1000) montaBarra();
  // passos
  if (eu.chao && Math.hypot(eu.vel.x, eu.vel.z) > 1 && !eu.agachado) {
    eu.distPasso = (eu.distPasso || 0) + Math.hypot(eu.vel.x, eu.vel.z) * dt;
    if (eu.distPasso > 1.6) { eu.distPasso = 0; som.toca("passo"); }
  }
  // balão recarregando: o espaço 9 fica apagado até poder jogar de novo (0,7 s)
  const falta = combate.falta(), slotBalao = $("barra").children[paleta.indexOf(BALAO)];
  if (slotBalao) slotBalao.style.opacity = falta > 0 ? String(0.3 + 0.7 * (1 - falta)) : "";
  // FPS
  quadros++;
  if (agora - ultFps > 1000) {
    if (mostraFps) $("fps").textContent = quadros + " FPS" + (escala < 1 ? ` (${Math.round(escala * 100)}%)` : "");
    ajustaResolucao(quadros);
    quadros = 0; ultFps = agora;
  }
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
  const fovAlvo = fotoHud ? 100 : correndo && Math.hypot(eu.vel.x, eu.vel.z) > 5 ? 84 : 75;
  if (Math.abs(camera.fov - fovAlvo) > 0.1) { camera.fov += (fovAlvo - camera.fov) * Math.min(1, dt * 8); camera.updateProjectionMatrix(); }
  meuBoneco.grupo.visible = terceiraPessoa;
  meuBoneco.grupo.position.copy(eu.pos);
  meuBoneco.grupo.rotation.y = eu.yaw;
  const velH = Math.hypot(eu.vel.x, eu.vel.z);
  meuBoneco.anima(dt, velH, eu.pitch, eu.voando, eu.agachado);
  // contorno do bloco mirado
  const a = alvo(), borda = cena.userData.borda;
  borda.visible = !!a && document.pointerLockElement === tela() && !fotoHud;
  if (a) borda.position.set(a.x + 0.5, a.y + 0.5, a.z + 0.5);
  // rede: 8x por segundo andando, 1x parado
  const mexeu = ultPos.distanceToSquared(eu.pos) > 0.0004;
  if (agora - ultEnvio > (mexeu ? 125 : 1000)) {
    ultEnvio = agora; ultPos.copy(eu.pos);
    rede.enviaEstado([eu.pos.x, eu.pos.y, eu.pos.z], [eu.yaw, eu.pitch], velH, eu.voando, combate.podeBrigar(), eu.agachado, !baloesLigados);
  }
  sincronizaOutros(dt);
  renderer.clear();
  renderer.render(cena, camera);
  if (!terceiraPessoa && !fotoHud) { atualizaMao(dt, velH); renderer.clearDepth(); renderer.render(cenaMao, cameraMao); }
  requestAnimationFrame(quadro);
}

// ganchos para os testes automáticos (?teste=1)
if (params.get("teste")) {
  window.__jogo = {
    modo: () => modo,
    batalha: () => { combate.alterna(); ajustaBalao(); return combate.podeBrigar(); },
    jogaBalao: () => { const i = paleta.indexOf(BALAO); if (i >= 0) selecionado = i; montaBarra(); combate.joga(olho(), direcaoOlhar()); return combate.baloes; },
    inventario: () => Object.fromEntries(inventario),
    minerar: (sim) => { minerando = sim; window.__semTrava = true; },
    receita: nome => { montaInventario(); [...document.querySelectorAll("#inventario button.receita")].find(b => b.textContent.includes(nome))?.click(); },
    fps: () => quadros,
    rede: () => ({ id: rede.id, host: rede.hostId, eh: rede.ehHost, ult: Date.now() - rede.ultimoEstado, conectado: rede.cli?.connected,
      jog: [...rede.jogadores.entries()].map(([k, j]) => [k, j.n, !!j.p, !!j.barrado]), outros: [...outros.keys()] }),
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
    fecharClique: () => $("pausa").classList.add("esconde"),
    emote: nome => escolheEmote(nome),
    abreBau: (x, y, z) => abreBau({ x, y, z, b: BAU }),
    baus: () => mundo.baus,
    pausa: () => abrePausa(),
    ganha: (id, n) => ganha(id, n),
    porta: (x, y, z) => alternaPorta({ x, y, z, b: mundo.get(x, y, z) }),
    menuTextos: () => [...$("pausa").querySelectorAll(".botoes button")].map(b => b.textContent),
    baloes: () => combate.baloes,
    protegido: (x, y, z) => mundo.protegido(x, y, z),
    placa: () => mundo.placa,
    codigoPausa: () => $("pausa").querySelector(".codigo").innerText,
    spawn: () => mundo.spawn,
    chatTexto: () => [...$("chat").children].map(d => d.textContent),
    voo: () => ({ lugar: mundo.voo, temVoo, etapaVoo, dono: rede.voo, voando: eu.voando, pode: podeVoar() }),
    totem: (x, y, z) => falaTotem({ x, y, z, b: TOTEM }),
    fornalha: (x, y, z) => abreFornalha({ x, y, z, b: mundo.get(x, y, z) }),
    painel: () => ({ h: $("bau").querySelector("h2").textContent, p: $("bau").querySelector("p").textContent,
      bot: [...$("bau").querySelectorAll(".grade button")].map(b => [b.textContent, b.disabled]) }),
    clicaPainel: i => $("bau").querySelectorAll(".grade button")[i]?.click(),
    aviso: () => $("aviso").textContent,
    foto: () => ({ ativa: fotoAte > performance.now(), hud: fotoHud, classe: $("hud").className, terceira: terceiraPessoa, emote: fotoEmote }),
    paz: () => [...outros.values()].map(o => [o.nome, !!o.paz]),
    soca: () => combate.soca(olho(), direcaoOlhar()),
    alternaBaloes: () => { [...$("pausa").querySelectorAll(".botoes button")].find(b => b.textContent.startsWith("Balões"))?.click(); },
  };
}
