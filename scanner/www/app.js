import * as db from './db.js';
import { buildPdf, splitBySize, jpegInfo } from './pdf.js';

/* ------------------------------------------------------------ constantes */

const QUALITY = {
  leve: { maxSide: 1700, quality: 0.62, label: 'Leve (arquivo menor)' },
  normal: { maxSide: 2200, quality: 0.72, label: 'Normal (recomendado)' },
  alta: { maxSide: 2800, quality: 0.82, label: 'Alta (arquivo maior)' },
};
const FILTERS = {
  color: 'Colorido realçado',
  doc: 'Cinza nítido',
  bw: 'Preto e branco',
  original: 'Original (sem filtro)',
};
const MODES = { manual: 'Manual', stable: 'Automático', interval: 'Por tempo' };
const MASTER_MAX = 3000;

// Dentro do APK (Capacitor) ou no navegador?
const Cap = window.Capacitor;
const native = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
if (native) document.documentElement.classList.add('native');
const Filesystem = native ? Cap.registerPlugin('Filesystem') : null;
const ShareNative = native ? Cap.registerPlugin('Share') : null;
const Updater = native ? Cap.registerPlugin('CapacitorUpdater') : null;
const UPDATE_REPO = 'heitorsousa-gif/SCANDETELA';

/* ----------------------------------------------------------- utilidades */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const view = $('#view');
let cleanup = null;

function fmtMB(bytes) {
  if (bytes >= 1e9) return (bytes / 1e9).toFixed(1).replace('.', ',') + ' GB';
  return Math.max(0.1, bytes / 1e6).toFixed(bytes < 1e7 ? 1 : 0).replace('.', ',') + ' MB';
}
function fmtDate(t) {
  return new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}
const pagesIn = (pages) => pages.reduce((a, p) => a + (p.split ? 2 : 1), 0);
const slug = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'livro';

function toast(msg, ms = 2200) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), ms);
}

function modal(html, { onOpen } = {}) {
  return new Promise((resolve) => {
    const m = document.createElement('div');
    m.className = 'modal';
    m.innerHTML = `<div class="sheet">${html}</div>`;
    document.body.appendChild(m);
    const close = (v) => { m.remove(); resolve(v); };
    m.addEventListener('click', (e) => {
      if (e.target === m) close(null);
      const b = e.target.closest('[data-v]');
      if (b) close(b.dataset.v === '__input' ? $('input', m).value : b.dataset.v);
    });
    $('form', m)?.addEventListener('submit', (e) => { e.preventDefault(); close($('input', m).value); });
    onOpen?.(m, close);
  });
}

async function ask(title, value = '', ok = 'OK') {
  const v = await modal(`<h2>${esc(title)}</h2>
    <form><input class="big-input" value="${esc(value)}" autocomplete="off" enterkeyhint="done">
    <div class="row"><button type="button" class="btn" data-v="">Cancelar</button><button class="btn primary" type="submit">${esc(ok)}</button></div></form>`,
  { onOpen: (m) => setTimeout(() => { const i = $('input', m); i.focus(); i.select(); }, 50) });
  return v && v.trim() ? v.trim() : null;
}

async function confirmBox(msg, ok = 'Confirmar', danger = false) {
  const v = await modal(`<p class="lead">${esc(msg)}</p>
    <div class="row"><button class="btn" data-v="0">Cancelar</button><button class="btn ${danger ? 'danger' : 'primary'}" data-v="1">${esc(ok)}</button></div>`);
  return v === '1';
}

/* ------------------------------------------- atualização pelo próprio app */
// A cada abertura, o app consulta a última versão publicada no GitHub.
// Mudanças nas telas e no tratamento de imagem chegam como pacote web: o app
// baixa em segundo plano e troca sozinho (as fotos ficam onde estão). Se a
// versão nova não abrir direito, o plugin volta para a anterior.
// Só mudanças na parte Android pedem instalar um APK novo.

const parseVer = (v) => { const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(String(v || '').trim()); return m ? m.slice(1).map(Number) : null; };
const cmpVer = (a, b) => { for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };

const updater = {
  state: null, current: '', checking: false, lastCheck: 0, listeners: new Set(),
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
  emit() { for (const f of this.listeners) f(this.state); },
  async init() {
    if (!native) return;
    try { await Updater.notifyAppReady(); } catch (e) { console.warn('notifyAppReady', e); }
    this.check();
  },
  async check(force = false) {
    if (!native || this.checking || (!force && Date.now() - this.lastCheck < 20 * 60 * 1000)) return;
    this.checking = true;
    this.lastCheck = Date.now();
    try {
      const cur = await Updater.current();
      const nativeV = parseVer(cur.native);
      const curV = (cur.bundle && cur.bundle.id !== 'builtin' && parseVer(cur.bundle.version)) || nativeV;
      if (curV) this.current = curV.join('.');
      if (!nativeV) return;
      const res = await fetch(`https://api.github.com/repos/${UPDATE_REPO}/releases/latest`, { cache: 'no-store', headers: { Accept: 'application/vnd.github+json' } });
      if (!res.ok) return;
      const rel = await res.json();
      const latest = parseVer(rel.tag_name);
      if (!latest || cmpVer(latest, curV) <= 0) { this.state = null; this.emit(); return; }
      const ver = latest.join('.');
      const apk = (rel.assets || []).find((a) => a.name.endsWith('.apk'));
      const web = (rel.assets || []).find((a) => a.name === 'web.zip');
      if (latest[0] !== nativeV[0] || latest[1] !== nativeV[1] || !web) {
        // Mudou a parte Android: precisa instalar o APK (uma vez).
        if (apk) { this.state = { kind: 'native', version: ver, url: apk.browser_download_url }; this.emit(); }
        return;
      }
      const list = (await Updater.list().catch(() => ({ bundles: [] }))).bundles || [];
      let b = list.find((x) => x.version === ver && x.status !== 'error');
      if (!b) b = await Updater.download({ url: web.browser_download_url, version: ver });
      await Updater.next({ id: b.id }); // aplica sozinho na próxima vez que o app abrir
      this.state = { kind: 'web', version: ver, id: b.id };
      this.emit();
    } catch (e) {
      console.warn('verificação de atualização', e);
    } finally {
      this.checking = false;
    }
  },
  async apply() {
    if (!this.state) return;
    if (this.state.kind === 'web') await Updater.set({ id: this.state.id }); // recarrega o app
    else location.href = this.state.url; // abre o download do APK no navegador
  },
};

function updateBanner(st) {
  if (!st) return '';
  return st.kind === 'web'
    ? `<div class="update"><div><b>Nova versão ${esc(st.version)} pronta.</b><br><span class="small">Entra sozinha na próxima vez que você abrir o app. As fotos não são afetadas.</span></div><button class="btn primary" id="applyUpdate">Atualizar agora</button></div>`
    : `<div class="update"><div><b>Nova versão ${esc(st.version)} do app.</b><br><span class="small">Esta precisa ser instalada: baixe e toque em Instalar. As fotos são mantidas.</span></div><button class="btn primary" id="applyUpdate">Baixar</button></div>`;
}

/* --------------------------------------------- processador (Web Worker) */

class Processor {
  constructor() { this.start(); }
  start() {
    this.n = 0;
    this.pending = new Map();
    try {
      this.w = new Worker('worker.js');
    } catch (e) { this.w = null; return; }
    this.w.onmessage = (e) => {
      const p = this.pending.get(e.data.id);
      if (!p) return;
      this.pending.delete(e.data.id);
      e.data.ok ? p.resolve(e.data) : p.reject(new Error(e.data.error));
    };
    this.w.onerror = (e) => {
      // Falta de memória ou erro grave: reinicia o worker e falha as pendentes.
      console.error('worker', e);
      for (const p of this.pending.values()) p.reject(new Error('worker reiniciado'));
      try { this.w.terminate(); } catch (_) { /* */ }
      this.start();
    };
    this.ready = this.call({ type: 'ping' }).then((r) => r.cv).catch(() => false);
  }
  call(msg, transfer = []) {
    if (!this.w) return Promise.reject(new Error('sem worker'));
    return new Promise((resolve, reject) => {
      msg.id = ++this.n;
      this.pending.set(msg.id, { resolve, reject });
      this.w.postMessage(msg, transfer);
    });
  }
  process(raw, ref, opts) { return this.call({ type: 'process', raw, ref, opts }); }
  analyze(bitmap, quad) { return this.call({ type: 'analyze', bitmap, quad }, [bitmap]); }
  get busy() { return this.pending.size > 0; }
}
const proc = new Processor();

function optsFor(session, page) {
  const st = session.settings;
  const q = QUALITY[st.quality] || QUALITY.normal;
  return {
    crop: !!st.crop, filter: st.filter, split: !!page.split,
    rotate: ((st.rotate || 0) + (page.rotate || 0)) % 360,
    autoRotate: true, masterMax: MASTER_MAX, maxSide: q.maxSide, quality: q.quality,
  };
}
const keyFor = (session, page) => {
  const o = optsFor(session, page);
  return [o.crop, o.filter, o.split, o.rotate, o.maxSide, o.quality].join('|');
};

async function processOne(session, page) {
  const raw = await db.getBlob('raw:' + page.id);
  if (!raw) throw new Error('foto não encontrada');
  const ref = await db.getBlob('ref:' + page.id);
  const key = keyFor(session, page);
  const res = await proc.process(raw, ref || null, optsFor(session, page));
  await db.saveProcessed(page, { parts: res.parts, thumb: res.thumb, master: res.master, key });
}

// Fila que processa em segundo plano as fotos ainda não tratadas.
const queue = {
  sessionId: null, running: false, dirty: false, failed: new Set(), listeners: new Set(), pending: 0, holdUntil: 0,
  watch(id) { this.sessionId = id; this.kick(); },
  hold(ms) { this.holdUntil = ms ? Date.now() + ms : 0; if (!ms) this.kick(); },
  kick() { this.dirty = true; if (!this.running) this.loop(); },
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
  emit(e) { for (const f of this.listeners) f(e); },
  async loop() {
    this.running = true;
    try {
      do {
        this.dirty = false;
        while (this.sessionId) {
          const session = await db.getSession(this.sessionId);
          if (!session) break;
          const pages = await db.listPages(session.id);
          const todo = pages.filter((p) => p.procKey !== keyFor(session, p) && !this.failed.has(p.id + ':' + p.created));
          this.pending = todo.length;
          this.emit({ type: 'progress', pending: todo.length, total: pages.length });
          if (!todo.length) break;
          if (this.holdUntil > Date.now()) { await sleep(Math.min(1000, this.holdUntil - Date.now())); continue; }
          const page = todo[0];
          try { await processOne(session, page); } catch (e) {
            console.error('processamento', e);
            this.failed.add(page.id + ':' + page.created);
          }
          this.emit({ type: 'page', id: page.id });
        }
      } while (this.dirty && this.sessionId);
    } finally {
      this.running = false;
      this.emit({ type: 'idle' });
    }
  },
  async idle() { while (this.running) await sleep(100); },
};

/* ---------------------------------------------------------- tela ligada */

const wake = {
  lock: null, wanted: false,
  async on() {
    this.wanted = true;
    if (native || !('wakeLock' in navigator) || this.lock) return this.update();
    try {
      this.lock = await navigator.wakeLock.request('screen');
      this.lock.addEventListener('release', () => { this.lock = null; this.update(); });
    } catch (e) { this.lock = null; }
    this.update();
  },
  off() { this.wanted = false; this.lock?.release().catch(() => {}); this.lock = null; this.update(); },
  update() { /* sem indicador na tela */ },
};
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && wake.wanted) wake.on();
});

/* ---------------------------------------------------------------- som */

let audioCtx = null;
function beep(freq = 1046, ms = 90) {
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.frequency.value = freq; o.type = 'sine';
    g.gain.setValueAtTime(0.25, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + ms / 1000);
    o.connect(g).connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + ms / 1000);
  } catch (e) { /* sem áudio */ }
}

/* ------------------------------------------------------------- roteador */

function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }
window.addEventListener('hashchange', route);

async function route() {
  if (cleanup) { try { await cleanup(); } catch (e) { console.error(e); } cleanup = null; }
  $$('.modal').forEach((m) => m.remove()); // botão voltar do Android com janela aberta
  window.scrollTo(0, 0);
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  const params = new URLSearchParams(qs || '');
  const parts = path.split('/').filter(Boolean);
  document.body.className = '';
  try {
    if (parts[0] === 's' && parts[1]) {
      const session = await db.getSession(parts[1]);
      if (!session) return go('#/');
      localStorage.setItem('lastSession', session.id);
      queue.watch(session.id);
      if (parts[2] === 'cam') return await camView(session, params);
      if (parts[2] === 'review') return await reviewView(session);
      if (parts[2] === 'export') return await exportView(session);
      return go(`#/s/${session.id}/cam`);
    }
    if (parts[0] === 'ajuda') return helpView();
    return await homeView();
  } catch (e) {
    console.error(e);
    view.innerHTML = `<div class="page"><h1>Algo deu errado</h1><p>${esc(e.message)}</p><button class="btn primary" onclick="location.hash='#/'">Voltar ao início</button></div>`;
  }
}

/* ---------------------------------------------------------------- início */

async function homeView() {
  queue.sessionId = null;
  const sessions = await db.listSessions();
  const counts = await Promise.all(sessions.map((s) => db.listPages(s.id)));
  const info = await db.storageInfo();
  view.innerHTML = `
  <div class="page">
    <header class="top"><h1>Scanner de Livros</h1><a class="link" href="#/ajuda">Como usar</a></header>
    <div id="updateSlot">${updateBanner(updater.state)}</div>
    <button class="btn primary huge" id="new">+ Novo livro</button>
    ${sessions.length ? '<h2>Seus livros</h2>' : ''}
    <div class="list">
    ${sessions.map((s, i) => `
      <div class="card">
        <div class="card-title">${esc(s.name)}</div>
        <div class="muted">${counts[i].length} fotos · ${pagesIn(counts[i])} páginas · ${fmtDate(s.updated)}</div>
        <div class="row">
          <button class="btn primary" data-go="#/s/${s.id}/cam">Continuar</button>
          <button class="btn" data-go="#/s/${s.id}/review">Revisar</button>
          <button class="btn" data-go="#/s/${s.id}/export">PDF</button>
        </div>
      </div>`).join('')}
    </div>
    ${native ? `
    <div class="tip">
      Com o app aberto, a tela do celular fica sempre ligada. Cada foto é salva
      no aparelho no momento em que é tirada: se o app fechar, abra de novo e
      continue de onde parou.<br><br>
      <b>Importante:</b> não desinstale o app nem use "Limpar dados" antes de
      gerar o PDF, porque isso apaga as fotos. Atualizar o app é seguro.
    </div>` : `
    <div class="tip">
      <b>Antes de começar:</b> desative o bloqueio automático da tela do celular
      (Configurações &gt; Tela &gt; Tempo limite da tela, escolha o maior tempo).
      O app também tenta manter a tela ligada sozinho. Mesmo se a tela bloquear,
      cada foto já fica salva no aparelho no momento em que é tirada.
    </div>`}
    <p class="muted small">Espaço usado pelas fotos: ${fmtMB(info.usage || 0)}.
    ${native || info.persisted ? '' : 'Dica: instale o app na tela inicial (menu do navegador &gt; Instalar app) para proteger as fotos contra limpeza automática.'}</p>
    <p class="muted small" id="verSlot">${updater.current ? `Versão ${esc(updater.current)}` : ''}</p>
  </div>`;
  const wireUpdate = () => {
    const b = $('#applyUpdate');
    if (b) b.onclick = () => { b.disabled = true; b.textContent = 'Atualizando…'; updater.apply().catch(() => { b.disabled = false; }); };
  };
  wireUpdate();
  const offUpd = updater.on((st) => {
    const slot = $('#updateSlot');
    if (slot) { slot.innerHTML = updateBanner(st); wireUpdate(); }
    const v = $('#verSlot');
    if (v && updater.current) v.textContent = `Versão ${updater.current}`;
  });
  cleanup = () => offUpd();
  updater.check();
  $('#new').onclick = async () => {
    const name = await ask('Nome do livro', '', 'Criar');
    if (!name) return;
    db.requestPersist();
    const s = await db.createSession(name);
    go(`#/s/${s.id}/cam`);
  };
  $$('[data-go]').forEach((b) => { b.onclick = () => go(b.dataset.go); });
}

function helpView() {
  view.innerHTML = `
  <div class="page help">
    <header class="top"><button class="btn icon" onclick="history.back()" aria-label="Voltar">‹</button><h1>Como usar</h1></header>
    <ol>
      <li><b>Prepare:</b> celular no suporte, livro bem iluminado (luz do dia ou lâmpada de lado, sem reflexo).${native ? '' : ' Desative o bloqueio automático de tela.'}</li>
      <li><b>Crie um livro</b> com um nome (ex.: DIA Lab 6º e 7º ano). Você pode voltar a ele outro dia.</li>
      <li><b>Fotografe:</b> toque no botão grande. Cada foto é salva na hora; o número no topo mostra quantas já estão guardadas.</li>
      <li><b>Modo automático:</b> nos Ajustes, escolha "Automático" (tira a foto quando você vira a página e a imagem fica parada) ou "Por tempo" (a cada X segundos). Toque no botão grande para iniciar ou pausar.</li>
      <li><b>Livro aberto:</b> ligue "Página dupla" para fotografar as duas páginas de uma vez; o app separa esquerda e direita.</li>
      <li><b>Revise:</b> em "Revisar" você vê as miniaturas já tratadas. Toque numa página para apagar, refazer, girar ou mudar de posição.</li>
      <li><b>PDF:</b> em "PDF" o app monta o arquivo (dividido em partes se ficar grande). Toque em "Compartilhar" e escolha <b>Drive</b>.</li>
    </ol>
    <p>Se a tela bloquear ou o app fechar, abra de novo: as fotos continuam lá e você segue de onde parou.</p>
    <p><b>Dicas para ficar bem legível:</b> enquadre a página inteira com um pouco de mesa em volta (de preferência uma superfície escura), segure firme até o contorno verde aparecer e evite sombra do celular sobre a página. Com o livro aberto, aperte a lombada para as páginas ficarem o mais planas possível.</p>
    <p class="muted small">Tudo fica no seu celular. Nenhuma foto é enviada para a internet, só o PDF que você mesmo compartilhar.</p>
  </div>`;
}

/* ---------------------------------------------------------------- câmera */

const camera = {
  stream: null, track: null, ic: null, torch: false, caps: {},
  async start(video, hires) {
    this.stop();
    // Pré-visualização em 1080p: leve para o celular. A foto em alta
    // resolução vem direto do sensor (ImageCapture), não do vídeo.
    const tries = [
      { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30, max: 30 } },
      { facingMode: { ideal: 'environment' } },
      true,
    ];
    let err;
    for (const v of tries) {
      try { this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: v }); break; } catch (e) { err = e; if (e.name === 'NotAllowedError') break; }
    }
    if (!this.stream) throw err || new Error('Câmera indisponível');
    this.track = this.stream.getVideoTracks()[0];
    video.srcObject = this.stream;
    await video.play().catch(() => {});
    await new Promise((r) => (video.videoWidth ? r() : video.addEventListener('loadedmetadata', r, { once: true })));
    this.caps = this.track.getCapabilities?.() || {};
    this.continuousFocus();
    this.canTorch = !!this.caps.torch;
    this.ic = null;
    if (hires && 'ImageCapture' in window) {
      try {
        this.ic = new ImageCapture(this.track);
        const pc = await this.ic.getPhotoCapabilities();
        this.fill = pc.fillLightMode || [];
      } catch (e) { this.ic = null; }
    }
    if (this.torch) this.setTorch(true);
  },
  continuousFocus() {
    if (this.caps.focusMode?.includes('continuous')) {
      this.track?.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
    }
  },
  // Toque para focar: x, y de 0 a 1 dentro da imagem da câmera.
  async focusAt(x, y) {
    if (!this.track) return false;
    const adv = {};
    if (navigator.mediaDevices.getSupportedConstraints?.().pointsOfInterest) adv.pointsOfInterest = [{ x, y }];
    if (this.caps.focusMode?.includes('single-shot')) adv.focusMode = 'single-shot';
    if (!Object.keys(adv).length) return false;
    try { await this.track.applyConstraints({ advanced: [adv] }); } catch (e) { return false; }
    clearTimeout(this.refocus);
    this.refocus = setTimeout(() => this.continuousFocus(), 4000);
    return true;
  },
  stop() {
    clearTimeout(this.refocus);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null; this.track = null; this.ic = null;
  },
  async setTorch(on) {
    this.torch = on;
    try { await this.track?.applyConstraints({ advanced: [{ torch: on }] }); } catch (e) { /* */ }
  },
  get alive() { return this.track && this.track.readyState === 'live'; },
};

function frameToBlob(video, maxSide, quality) {
  const vw = video.videoWidth, vh = video.videoHeight;
  const k = Math.min(1, maxSide / Math.max(vw, vh));
  const c = document.createElement('canvas');
  c.width = Math.round(vw * k); c.height = Math.round(vh * k);
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(video, 0, 0, c.width, c.height);
  return new Promise((r) => c.toBlob(r, 'image/jpeg', quality));
}

async function takeHiRes() {
  const settings = {};
  if (!camera.torch && camera.fill?.includes('off')) settings.fillLightMode = 'off'; // sem flash: evita reflexo
  const p = camera.ic.takePhoto(settings);
  const timeout = sleep(7000).then(() => { throw new Error('tempo esgotado'); });
  return Promise.race([p, timeout]);
}

async function camView(session, params) {
  const st = session.settings;
  const retakeId = params.get('retake');
  const afterId = params.get('after');
  let pages = await db.listPages(session.id);
  let retake = retakeId ? pages.find((p) => p.id === retakeId) : null;
  let after = afterId ? pages.find((p) => p.id === afterId) : null;
  document.body.className = 'dark';

  view.innerHTML = `
  <div class="cam">
    <video id="video" playsinline muted autoplay></video>
    <svg id="overlay" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><polygon id="quad" vector-effect="non-scaling-stroke"/></svg>
    <div id="focusRing"></div>
    <div id="flash"></div>
    <div class="cam-top">
      <button class="btn icon glass" id="back" aria-label="Voltar">‹</button>
      <div class="cam-title"><div class="cam-name">${esc(session.name)}</div></div>
      <div class="counter"><span id="count">${pages.length}</span><small id="countLabel">fotos</small></div>
    </div>
    ${retake || after ? `<div class="banner">${retake ? `Refazendo a foto ${pages.indexOf(retake) + 1}. Tire a nova foto.` : `Inserindo fotos depois da foto ${pages.indexOf(after) + 1}.`} <button class="btn small" id="doneInsert">Concluir</button></div>` : ''}
    <div class="status" id="status"></div>
    <div class="cam-chips">
      <button class="chip" id="modeChip"></button>
      <button class="chip" id="splitChip"></button>
      <button class="chip" id="torchChip" hidden>Lanterna</button>
    </div>
    <div class="cam-bottom">
      <button class="thumb-btn" id="last" aria-label="Revisar"><img id="lastImg" alt=""><span>Revisar</span></button>
      <button class="shutter" id="shutter" aria-label="Fotografar"><span></span></button>
      <button class="btn icon glass gear" id="gear" aria-label="Ajustes">⚙</button>
    </div>
    <div class="cam-error" id="camError" hidden></div>
  </div>`;

  const video = $('#video'), svg = $('#overlay'), poly = $('#quad'), status = $('#status');
  let alive = true, busy = false, autoRunning = false;
  let lastUrl = null;

  // Enquanto você fotografa, o tratamento pesado espera: a câmera fica fluida.
  // Ele roda nas pausas (15 s sem fotografar) e na tela de revisão.
  const hold = () => queue.hold(15000);
  hold();

  const updateCount = () => {
    $('#count').textContent = pages.length;
    const n = pagesIn(pages);
    $('#countLabel').textContent = n !== pages.length ? `fotos · ${n} pág.` : (pages.length === 1 ? 'foto' : 'fotos');
  };
  updateCount();
  const showLast = async () => {
    const p = pages[pages.length - 1];
    if (!p) { $('#lastImg').removeAttribute('src'); return; }
    const b = (await db.getBlob('thumb:' + p.id)) || (await db.getBlob('ref:' + p.id));
    if (!b) return;
    if (lastUrl) URL.revokeObjectURL(lastUrl);
    lastUrl = URL.createObjectURL(b);
    $('#lastImg').src = lastUrl;
  };
  showLast();

  const refreshChips = () => {
    $('#modeChip').textContent = st.autoMode === 'interval' ? `Por tempo: ${st.interval}s` : MODES[st.autoMode];
    $('#splitChip').textContent = st.split ? 'Página dupla: sim' : 'Página dupla: não';
    $('#splitChip').classList.toggle('on', st.split);
    $('#torchChip').hidden = !camera.canTorch;
    $('#torchChip').classList.toggle('on', camera.torch);
    $('#shutter').classList.toggle('auto', st.autoMode !== 'manual');
    $('#shutter').classList.toggle('running', autoRunning);
    if (st.autoMode === 'manual') status.textContent = '';
    else if (!autoRunning) status.textContent = 'Toque no botão para iniciar';
  };

  const fitOverlay = () => { if (video.videoWidth) svg.setAttribute('viewBox', `0 0 ${video.videoWidth} ${video.videoHeight}`); };
  video.addEventListener('resize', fitOverlay);

  async function startCam() {
    $('#camError').hidden = true;
    try {
      await camera.start(video, st.hires);
      fitOverlay();
      refreshChips();
    } catch (e) {
      const denied = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
      $('#camError').hidden = false;
      $('#camError').innerHTML = denied
        ? `<p><b>O app não tem permissão para usar a câmera.</b></p><p>Abra as configurações do Android, vá em Apps, Scanner de Livros, Permissões, e permita a Câmera. Depois toque em Tentar de novo.</p><button class="btn primary" id="retryCam">Tentar de novo</button>`
        : `<p><b>Não foi possível abrir a câmera.</b></p><p>${esc(e.message || e.name || '')}</p><button class="btn primary" id="retryCam">Tentar de novo</button>`;
      $('#retryCam').onclick = startCam;
    }
  }

  // ---- captura
  async function capture() {
    if (busy || !camera.alive || !video.videoWidth) return;
    busy = true;
    hold();
    $('#shutter').classList.add('busy');
    const flash = $('#flash');
    flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
    try {
      // Miniatura do que está na tela (também serve para acertar a orientação).
      const ref = await frameToBlob(video, 360, 0.75);
      let raw = null;
      if (camera.ic) {
        try { raw = await takeHiRes(); } catch (e) {
          console.warn('foto em alta falhou, usando quadro do vídeo', e);
          camera.ic = null; // não insiste nesta sessão de câmera
        }
      }
      if (!raw) raw = await frameToBlob(video, 4096, 0.92);
      if (!raw || !raw.size) throw new Error('foto vazia');

      if (retake) {
        await db.replaceRaw(retake, { raw, ref, split: st.split });
        toast('Foto refeita e salva');
        if (st.sound) beep(); navigator.vibrate?.(40);
        go(`#/s/${session.id}/review`);
        return;
      }
      let order;
      if (after) {
        const idx = pages.indexOf(after);
        const next = pages[idx + 1];
        order = next ? (after.order + next.order) / 2 : after.order + 1;
      } else {
        order = pages.length ? pages[pages.length - 1].order + 1 : 1;
      }
      const page = await db.addPage(session, { raw, ref, order, split: st.split });
      if (after) {
        pages.splice(pages.indexOf(after) + 1, 0, page);
        after = page;
        if (pages.some((p, i) => i && p.order - pages[i - 1].order < 1e-6)) {
          pages.forEach((p, i) => { p.order = i + 1; });
          await db.setOrders(pages);
        }
      } else {
        pages.push(page);
      }
      updateCount();
      showLast();
      if (st.sound) beep();
      navigator.vibrate?.(40);
      queue.kick();
    } catch (e) {
      console.error(e);
      toast('Não consegui salvar a foto: ' + (e.message || e), 4000);
      if (st.sound) beep(300, 300);
    } finally {
      busy = false;
      hold();
      $('#shutter')?.classList.remove('busy');
    }
  }

  // ---- análise ao vivo (no worker): contorno da página + movimento
  // A tela principal só pede um quadro pequeno (400 px) e desenha o resultado.
  const mad = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
  let prevSig = null, lastShotSig = null, needBaseline = false, stableSince = 0, armed = false, nextAt = 0;
  const STILL = 3.2, CHANGE = 12, HOLD = 1000;

  function startAuto() {
    autoRunning = true;
    prevSig = null; stableSince = 0;
    // Primeira página de um livro novo: já pode fotografar. Senão, espera virar.
    armed = pages.length === 0 && !after;
    lastShotSig = null;
    needBaseline = !armed;
    nextAt = performance.now() + st.interval * 1000;
    refreshChips();
  }
  function stopAuto() { autoRunning = false; refreshChips(); }

  async function onSig(s) {
    const now = performance.now();
    if (needBaseline) { lastShotSig = s; needBaseline = false; }
    const motion = prevSig ? mad(prevSig, s) : 99;
    prevSig = s;
    if (!armed) {
      if (!lastShotSig || mad(lastShotSig, s) > CHANGE) armed = true;
      else { status.textContent = 'Vire a página'; stableSince = 0; return; }
    }
    if (motion < STILL) {
      stableSince ||= now;
      const pct = Math.min(100, Math.round((now - stableSince) / HOLD * 100));
      status.textContent = `Segure firme… ${pct}%`;
      if (now - stableSince >= HOLD) {
        armed = false; stableSince = 0; lastShotSig = s;
        status.textContent = 'Fotografando';
        await capture();
        if (autoRunning) status.textContent = 'Vire a página';
      }
    } else {
      stableSince = 0;
      status.textContent = 'Aguardando a imagem parar';
    }
  }

  // Contorno suavizado: aparece depois de 2 detecções seguidas, some depois de 3 falhas.
  let shown = null, target = null, hits = 0, misses = 0, tween = 0;
  const setPoly = (q) => {
    poly.setAttribute('points', q ? q.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ') : '');
  };
  function onQuad(qn) {
    const vw = video.videoWidth, vh = video.videoHeight;
    if (!qn || !vw) {
      hits = 0;
      if (++misses >= 3) { target = null; shown = null; setPoly(null); svg.classList.remove('on'); }
      return;
    }
    misses = 0;
    const q = qn.map(([x, y]) => [x * vw, y * vh]);
    const diag = Math.hypot(vw, vh);
    const jump = target ? Math.max(...q.map((p, i) => Math.hypot(p[0] - target[i][0], p[1] - target[i][1]))) / diag : 1;
    target = target && jump < 0.12 ? target.map((p, i) => [p[0] * 0.4 + q[i][0] * 0.6, p[1] * 0.4 + q[i][1] * 0.6]) : q;
    if (++hits < 2 && !shown) return;
    svg.classList.add('on');
    if (!shown) { shown = target.map((p) => [...p]); setPoly(shown); return; }
    // anima até o alvo em ~180 ms
    const from = shown.map((p) => [...p]), to = target, t0 = performance.now(), id = ++tween;
    const step = (t) => {
      if (id !== tween || !alive) return;
      const k = Math.min(1, (t - t0) / 180);
      shown = from.map((p, i) => [p[0] + (to[i][0] - p[0]) * k, p[1] + (to[i][1] - p[1]) * k]);
      setPoly(shown);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  let analyzing = false;
  const analyzeTimer = setInterval(async () => {
    if (!alive || analyzing || busy || !camera.alive || !video.videoWidth || document.visibilityState !== 'visible') return;
    const wantSig = autoRunning && st.autoMode === 'stable';
    if (!st.crop && !wantSig) { if (shown) onQuad(null); return; }
    analyzing = true;
    try {
      const k = Math.min(1, 400 / Math.max(video.videoWidth, video.videoHeight));
      const bm = await createImageBitmap(video, { resizeWidth: Math.round(video.videoWidth * k), resizeHeight: Math.round(video.videoHeight * k), resizeQuality: 'low' });
      const r = await proc.analyze(bm, st.crop);
      if (!alive) return;
      if (st.crop) onQuad(r.quad); else if (shown) onQuad(null);
      if (autoRunning && st.autoMode === 'stable' && r.sig && !busy) await onSig(r.sig);
    } catch (e) { /* ignora um quadro */ }
    finally { analyzing = false; }
  }, 250);

  // modo "Por tempo"
  const intervalTimer = setInterval(async () => {
    if (!alive || !autoRunning || busy) return;
    hold();
    if (st.autoMode !== 'interval') return;
    const now = performance.now();
    const left = Math.ceil((nextAt - now) / 1000);
    status.textContent = left > 0 ? `Próxima foto em ${left}s` : 'Fotografando';
    if (now >= nextAt && camera.alive) { await capture(); nextAt = performance.now() + st.interval * 1000; }
  }, 250);

  // ---- toque na imagem: foca naquele ponto
  $('.cam').addEventListener('pointerdown', async (e) => {
    hold();
    if (e.target !== video && e.target !== svg && e.target.id !== 'quad') return;
    const r = video.getBoundingClientRect();
    if (!video.videoWidth) return;
    const k = Math.min(r.width / video.videoWidth, r.height / video.videoHeight);
    const w = video.videoWidth * k, h = video.videoHeight * k;
    const x = (e.clientX - r.left - (r.width - w) / 2) / w, y = (e.clientY - r.top - (r.height - h) / 2) / h;
    if (x < 0 || y < 0 || x > 1 || y > 1) return;
    const ring = $('#focusRing');
    ring.style.left = e.clientX + 'px'; ring.style.top = e.clientY + 'px';
    ring.classList.remove('go'); void ring.offsetWidth; ring.classList.add('go');
    camera.focusAt(x, y);
  });

  // ---- botões
  $('#shutter').onclick = () => {
    if (st.autoMode === 'manual') capture();
    else (autoRunning ? stopAuto() : startAuto());
  };
  $('#back').onclick = () => go('#/');
  $('#last').onclick = () => go(`#/s/${session.id}/review`);
  $('#doneInsert') && ($('#doneInsert').onclick = () => go(`#/s/${session.id}/review`));
  $('#modeChip').onclick = async () => {
    const order = ['manual', 'stable', 'interval'];
    st.autoMode = order[(order.indexOf(st.autoMode) + 1) % order.length];
    stopAuto();
    await db.saveSession(session);
    toast(st.autoMode === 'manual' ? 'Modo manual: toque para fotografar' : st.autoMode === 'stable' ? 'Automático: vire a página e segure firme' : `Uma foto a cada ${st.interval} segundos`);
  };
  $('#splitChip').onclick = async () => { st.split = !st.split; await db.saveSession(session); refreshChips(); toast(st.split ? 'Página dupla: cada foto vira duas páginas' : 'Uma página por foto'); };
  $('#torchChip').onclick = async () => { await camera.setTorch(!camera.torch); refreshChips(); };
  $('#gear').onclick = async () => {
    stopAuto();
    const hiresBefore = st.hires;
    await settingsSheet(session);
    refreshChips();
    if (st.hires !== hiresBefore) startCam();
  };

  // Enter/Espaço (teclado ou controle Bluetooth) também disparam
  const onKey = (e) => {
    if (e.target.closest?.('input,textarea,.modal')) return;
    if (e.code === 'Space' || e.code === 'Enter' || e.key === 'AudioVolumeUp' || e.key === 'AudioVolumeDown') { e.preventDefault(); $('#shutter').click(); }
  };
  document.addEventListener('keydown', onKey);

  // App foi para segundo plano / voltou: solta a câmera e reabre ao voltar
  const onVis = async () => {
    if (document.visibilityState === 'hidden') {
      autoRunning = false;
      camera.stop();
    } else if (alive) {
      pages = await db.listPages(session.id);
      if (after) after = pages.find((p) => p.id === after.id) || null;
      updateCount();
      await startCam();
      refreshChips();
      toast(`${pages.length} fotos salvas. Pode continuar.`, 3000);
    }
  };
  document.addEventListener('visibilitychange', onVis);
  const onEnded = setInterval(() => { if (alive && document.visibilityState === 'visible' && camera.stream && !camera.alive) startCam(); }, 1500);

  refreshChips();
  startCam();
  wake.on();
  cleanup = () => {
    alive = false;
    clearInterval(analyzeTimer); clearInterval(intervalTimer); clearInterval(onEnded);
    document.removeEventListener('visibilitychange', onVis);
    document.removeEventListener('keydown', onKey);
    camera.stop();
    wake.off();
    queue.hold(0);
    if (lastUrl) URL.revokeObjectURL(lastUrl);
  };
}

/* ---------------------------------------------------------------- ajustes */

function readSettings(m) {
  return {
    autoMode: $('#s-mode', m).value,
    interval: Math.max(2, Math.min(30, parseInt($('#s-int', m).value, 10) || 4)),
    split: $('#s-split', m).checked,
    hires: $('#s-hires', m).checked,
    sound: $('#s-sound', m).checked,
    filter: $('#s-filter', m).value,
    crop: $('#s-crop', m).checked,
    quality: $('#s-quality', m).value,
    rotate: parseInt($('#s-rot', m).value, 10) || 0,
    partMB: Math.max(5, Math.min(500, parseInt($('#s-part', m).value, 10) || 45)),
  };
}

async function settingsSheet(session) {
  const st = session.settings;
  const opt = (obj, cur) => Object.entries(obj).map(([k, v]) => `<option value="${k}" ${String(k) === String(cur) ? 'selected' : ''}>${esc(typeof v === 'string' ? v : v.label)}</option>`).join('');
  const action = await modal(`
    <h2>Ajustes</h2>
    <h3>Captura</h3>
    <label class="field">Modo
      <select id="s-mode">${opt({ manual: 'Manual (toque para fotografar)', stable: 'Automático (vire a página e segure)', interval: 'Por tempo (a cada X segundos)' }, st.autoMode)}</select></label>
    <label class="field">Intervalo do modo "Por tempo" (segundos)
      <input id="s-int" type="number" min="2" max="30" value="${st.interval}" inputmode="numeric"></label>
    <label class="check"><input type="checkbox" id="s-split" ${st.split ? 'checked' : ''}> Página dupla (livro aberto: cada foto vira duas páginas)</label>
    <label class="check"><input type="checkbox" id="s-hires" ${st.hires ? 'checked' : ''}> Foto na resolução máxima da câmera</label>
    <label class="check"><input type="checkbox" id="s-sound" ${st.sound ? 'checked' : ''}> Som ao salvar cada foto</label>
    <h3>Imagem e PDF</h3>
    <label class="field">Filtro
      <select id="s-filter">${opt(FILTERS, st.filter)}</select></label>
    <label class="check"><input type="checkbox" id="s-crop" ${st.crop ? 'checked' : ''}> Cortar bordas e endireitar a página</label>
    <label class="field">Qualidade
      <select id="s-quality">${opt(QUALITY, st.quality)}</select></label>
    <label class="field">Girar todas as páginas
      <select id="s-rot">${opt({ 0: 'Não girar', 90: '90° horário', 180: '180°', 270: '90° anti-horário' }, st.rotate)}</select></label>
    <label class="field">Tamanho máximo de cada parte do PDF (MB)
      <input id="s-part" type="number" min="5" max="500" value="${st.partMB}" inputmode="numeric"></label>
    <div class="row"><button class="btn primary wide" id="s-save">Salvar ajustes</button></div>
    <h3>Livro</h3>
    <div class="row"><button class="btn" id="s-rename">Renomear</button><button class="btn danger" id="s-delete">Apagar livro</button></div>`,
  {
    onOpen: (m, close) => {
      $('#s-save', m).onclick = () => { Object.assign(st, readSettings(m)); close('save'); };
      $('#s-rename', m).onclick = () => close('rename');
      $('#s-delete', m).onclick = () => close('delete');
    },
  });
  if (action === 'save') {
    await db.saveSession(session);
    queue.kick();
    toast('Ajustes salvos');
  } else if (action === 'rename') {
    const name = await ask('Novo nome do livro', session.name, 'Salvar');
    if (name) { session.name = name; await db.saveSession(session); route(); }
  } else if (action === 'delete') {
    const pages = await db.listPages(session.id);
    if (await confirmBox(`Apagar "${session.name}" e as ${pages.length} fotos? Isso não pode ser desfeito.`, 'Apagar', true)) {
      await db.deleteSession(session.id);
      toast('Livro apagado');
      go('#/');
    }
  }
  return action;
}

/* --------------------------------------------------------------- revisão */

function numbering(pages) {
  let n = 1;
  return pages.map((p) => { const a = n; n += p.split ? 2 : 1; return p.split ? `${a}-${a + 1}` : `${a}`; });
}

async function reviewView(session) {
  let pages = await db.listPages(session.id);
  const urls = new Map();
  view.innerHTML = `
  <div class="page review">
    <header class="top sticky">
      <button class="btn icon" id="back" aria-label="Voltar">‹</button>
      <div class="grow"><div class="h-name">${esc(session.name)}</div><div class="muted" id="sum"></div></div>
      <button class="btn icon" id="gear" aria-label="Ajustes">⚙</button>
    </header>
    <div id="progress" class="note" hidden></div>
    <div class="grid" id="grid"></div>
    <div class="bottom-bar">
      <button class="btn" id="toCam">Fotografar mais</button>
      <button class="btn primary" id="toPdf">Gerar PDF</button>
    </div>
  </div>`;
  const grid = $('#grid');

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { loadThumb(e.target.dataset.id); io.unobserve(e.target); }
  }, { rootMargin: '400px' });

  async function loadThumb(id) {
    const b = (await db.getBlob('thumb:' + id)) || (await db.getBlob('ref:' + id));
    const tile = grid.querySelector(`[data-id="${id}"]`);
    if (!b || !tile) return;
    if (urls.has(id)) URL.revokeObjectURL(urls.get(id));
    const u = URL.createObjectURL(b);
    urls.set(id, u);
    $('img', tile).src = u;
  }

  function render() {
    const nums = numbering(pages);
    $('#sum').textContent = `${pages.length} fotos · ${pagesIn(pages)} páginas`;
    grid.innerHTML = pages.length ? pages.map((p, i) => `
      <button class="tile ${p.procKey === keyFor(session, p) ? '' : 'pending'}" data-id="${p.id}">
        <img alt="Página ${nums[i]}">
        <span class="num">${nums[i]}</span>
        <span class="badge">tratando</span>
      </button>`).join('') : '<p class="muted center">Nenhuma foto ainda.</p>';
    $$('.tile', grid).forEach((t) => io.observe(t));
  }
  render();

  const off = queue.on(async (e) => {
    if (e.type === 'progress') {
      const el = $('#progress');
      if (!el) return;
      el.hidden = !e.pending;
      el.textContent = `Tratando imagens em segundo plano: faltam ${e.pending}.`;
    } else if (e.type === 'page') {
      const fresh = await db.getPage(e.id);
      const idx = pages.findIndex((p) => p.id === e.id);
      if (fresh && idx >= 0) {
        pages[idx] = fresh;
        const tile = grid.querySelector(`[data-id="${e.id}"]`);
        tile?.classList.toggle('pending', fresh.procKey !== keyFor(session, fresh));
        loadThumb(e.id);
      }
    } else if (e.type === 'idle') {
      const el = $('#progress'); if (el) el.hidden = true;
    }
  });
  queue.kick();

  grid.onclick = async (ev) => {
    const tile = ev.target.closest('.tile');
    if (!tile) return;
    const idx = pages.findIndex((p) => p.id === tile.dataset.id);
    const page = pages[idx];
    const nums = numbering(pages);
    const a = await modal(`
      <h2>Foto ${idx + 1} <span class="muted">(página ${nums[idx]})</span></h2>
      <div class="actions">
        <button class="btn" data-v="view">Ver em tamanho real</button>
        <div class="row"><button class="btn" data-v="left" ${idx === 0 ? 'disabled' : ''}>‹ Para trás</button><button class="btn" data-v="right" ${idx === pages.length - 1 ? 'disabled' : ''}>Para frente ›</button></div>
        <button class="btn" data-v="moveto">Mover para a posição…</button>
        <div class="row"><button class="btn" data-v="rotate">Girar 90°</button><button class="btn" data-v="split">${page.split ? 'Desfazer página dupla' : 'Dividir em duas'}</button></div>
        <button class="btn" data-v="retake">Refazer esta foto</button>
        <button class="btn" data-v="insert">Inserir fotos depois desta</button>
        <button class="btn danger" data-v="delete">Apagar</button>
      </div>`);
    if (!a) return;
    if (a === 'view') return viewer(session, page);
    if (a === 'left' || a === 'right') {
      const j = a === 'left' ? idx - 1 : idx + 1;
      [pages[idx].order, pages[j].order] = [pages[j].order, pages[idx].order];
      await db.setOrders([pages[idx], pages[j]]);
      pages.sort((x, y) => x.order - y.order);
      render();
    } else if (a === 'moveto') {
      const v = await ask(`Mover para qual posição? (1 a ${pages.length})`, String(idx + 1), 'Mover');
      const n = parseInt(v, 10);
      if (!n) return;
      const target = Math.max(1, Math.min(pages.length, n)) - 1;
      pages.splice(idx, 1);
      pages.splice(target, 0, page);
      pages.forEach((p, i) => { p.order = i + 1; });
      await db.setOrders(pages);
      render();
    } else if (a === 'rotate' || a === 'split') {
      if (a === 'rotate') page.rotate = ((page.rotate || 0) + 90) % 360; else page.split = !page.split;
      await db.updatePage(page);
      render();
      queue.kick();
    } else if (a === 'retake') {
      go(`#/s/${session.id}/cam?retake=${page.id}`);
    } else if (a === 'insert') {
      go(`#/s/${session.id}/cam?after=${page.id}`);
    } else if (a === 'delete') {
      if (!(await confirmBox(`Apagar a foto ${idx + 1}?`, 'Apagar', true))) return;
      await db.deletePage(page);
      pages.splice(idx, 1);
      render();
      toast('Foto apagada');
    }
  };

  $('#back').onclick = () => go('#/');
  $('#gear').onclick = async () => { const a = await settingsSheet(session); if (a === 'save') render(); };
  $('#toCam').onclick = () => go(`#/s/${session.id}/cam`);
  $('#toPdf').onclick = () => go(`#/s/${session.id}/export`);

  cleanup = () => { off(); io.disconnect(); for (const u of urls.values()) URL.revokeObjectURL(u); };
}

async function viewer(session, page) {
  const fresh = await db.getPage(page.id);
  const blobs = [];
  if (fresh.procKey === keyFor(session, fresh)) {
    for (let i = 0; i < fresh.parts.length; i++) { const b = await db.getBlob(`p${i}:${fresh.id}`); if (b) blobs.push(b); }
  }
  const note = blobs.length ? '' : '<p class="muted">Ainda tratando esta foto; mostrando o original.</p>';
  if (!blobs.length) blobs.push(await db.getBlob('raw:' + fresh.id));
  const us = blobs.filter(Boolean).map((b) => URL.createObjectURL(b));
  await modal(`<div class="viewer">${note}${us.map((u) => `<img src="${u}" alt="">`).join('')}
    <p class="muted small">Use dois dedos para ampliar.</p>
    <button class="btn primary wide" data-v="close">Fechar</button></div>`);
  us.forEach((u) => URL.revokeObjectURL(u));
}

/* ------------------------------------------------------------- exportar */

async function fallbackParts(session, page) {
  // Caso extremo (navegador sem suporte ao tratamento): usa a foto reduzida.
  const raw = await db.getBlob('raw:' + page.id);
  const bmp = await createImageBitmap(raw);
  const q = QUALITY[session.settings.quality] || QUALITY.normal;
  const k = Math.min(1, q.maxSide / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', q.quality));
  return [blob];
}

function download(file) {
  const u = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = u; a.download = file.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

// No APK: grava o PDF na pasta temporária do app em pedaços (não estoura a
// memória) e abre o menu de compartilhar do Android (Drive, WhatsApp, Arquivos…).
async function nativeShare(files, onProgress) {
  const uris = [];
  const CHUNK = 3 * 1024 * 1024; // múltiplo de 3: os pedaços em base64 se encaixam
  for (const f of files) {
    try { await Filesystem.deleteFile({ path: f.name, directory: 'CACHE' }); } catch (e) { /* não existia */ }
    let uri = null;
    for (let off = 0; off < f.size; off += CHUNK) {
      const data = await blobToBase64(f.slice(off, off + CHUNK));
      if (off === 0) uri = (await Filesystem.writeFile({ path: f.name, data, directory: 'CACHE' })).uri;
      else await Filesystem.appendFile({ path: f.name, data, directory: 'CACHE' });
      onProgress?.(Math.min(1, (off + CHUNK) / f.size), f);
    }
    uris.push(uri);
  }
  try {
    await ShareNative.share({ title: files[0].name, dialogTitle: 'Enviar PDF para…', files: uris });
  } catch (e) {
    if (!/cancel/i.test(String(e && e.message))) throw e;
  }
  return true;
}

async function shareFiles(files, onProgress) {
  if (native) return nativeShare(files, onProgress);
  if (navigator.canShare?.({ files })) {
    try { await navigator.share({ files, title: files[0].name }); return true; } catch (e) {
      if (e.name === 'AbortError') return true;
      console.warn('share', e);
    }
  }
  return false;
}

async function exportView(session) {
  const st = session.settings;
  let pages = await db.listPages(session.id);
  view.innerHTML = `
  <div class="page">
    <header class="top"><button class="btn icon" id="back" aria-label="Voltar">‹</button><div class="grow"><div class="h-name">${esc(session.name)}</div><div class="muted">${pages.length} fotos · ${pagesIn(pages)} páginas</div></div></header>
    <div class="card">
      <div><b>Filtro:</b> ${esc(FILTERS[st.filter])}</div>
      <div><b>Corte automático:</b> ${st.crop ? 'sim' : 'não'} · <b>Qualidade:</b> ${esc((QUALITY[st.quality] || QUALITY.normal).label)}</div>
      <div><b>Partes de até:</b> ${st.partMB} MB</div>
      <div class="row"><button class="btn" id="gear">Alterar ajustes</button></div>
    </div>
    <button class="btn primary huge" id="gen" ${pages.length ? '' : 'disabled'}>Gerar PDF</button>
    <div id="prog" class="progress" hidden><div class="bar"><span id="bar"></span></div><div id="progText" class="muted"></div></div>
    <div id="out"></div>
  </div>`;
  let alive = true;
  $('#back').onclick = () => go('#/');
  $('#gear').onclick = async () => { const a = await settingsSheet(session); if (a === 'save') route(); };
  wake.on(); // mantém a tela ligada enquanto gera
  cleanup = () => { alive = false; wake.off(); queue.watch(session.id); };

  $('#gen').onclick = async () => {
    const btn = $('#gen');
    btn.disabled = true;
    $('#prog').hidden = false;
    $('#out').innerHTML = '';
    const setP = (i, n, text) => { $('#bar').style.width = Math.round(i / Math.max(1, n) * 100) + '%'; $('#progText').textContent = text; };
    try {
      queue.sessionId = null;
      setP(0, 1, 'Preparando…');
      await queue.idle();
      pages = await db.listPages(session.id);
      const images = [];
      let fallbacks = 0;
      for (let i = 0; i < pages.length && alive; i++) {
        let page = pages[i];
        setP(i, pages.length, `Tratando imagens: ${i + 1} de ${pages.length}`);
        if (page.procKey !== keyFor(session, page)) {
          try { await processOne(session, page); page = await db.getPage(page.id); } catch (e) { console.error(e); }
        }
        let blobs = [];
        if (page.procKey === keyFor(session, page)) {
          for (let k = 0; k < page.parts.length; k++) blobs.push(await db.getBlob(`p${k}:${page.id}`));
        }
        if (!blobs.length || blobs.some((b) => !b)) { blobs = await fallbackParts(session, page); fallbacks++; }
        for (const b of blobs) images.push({ blob: b, ...(await jpegInfo(b)) });
      }
      if (!alive) return;
      setP(1, 1, 'Montando o PDF…');
      const groups = splitBySize(images, st.partMB * 1e6);
      const base = slug(session.name);
      const files = groups.map((g, i) => {
        const name = groups.length > 1 ? `${base}-parte-${i + 1}-de-${groups.length}.pdf` : `${base}.pdf`;
        const title = groups.length > 1 ? `${session.name} (parte ${i + 1} de ${groups.length})` : session.name;
        return new File([buildPdf(g, title)], name, { type: 'application/pdf' });
      });
      let first = 1;
      const ranges = groups.map((g) => { const r = `${first} a ${first + g.length - 1}`; first += g.length; return r; });
      $('#prog').hidden = true;
      $('#out').innerHTML = `
        <h2>PDF pronto</h2>
        ${fallbacks ? `<p class="note">${fallbacks} foto(s) não puderam ser tratadas e entraram sem corte.</p>` : ''}
        <p class="muted">Toque em <b>Compartilhar</b> e escolha <b>Drive</b> para salvar no Google Drive.</p>
        ${files.length > 1 ? '<button class="btn primary huge" id="shareAll">Compartilhar todas as partes</button>' : ''}
        ${files.map((f, i) => `
          <div class="card">
            <div class="card-title">${esc(f.name)}</div>
            <div class="muted">páginas ${ranges[i]} · ${fmtMB(f.size)}</div>
            <div class="row"><button class="btn primary" data-share="${i}">Compartilhar</button>${native ? '' : `<button class="btn" data-dl="${i}">Baixar</button>`}</div>
          </div>`).join('')}`;
      $$('[data-share]').forEach((b) => {
        b.onclick = async () => {
          const f = files[+b.dataset.share];
          const label = b.textContent;
          b.disabled = true;
          try {
            const ok = await shareFiles([f], (p) => { b.textContent = `Preparando ${Math.round(p * 100)}%`; });
            if (!ok) { download(f); toast('Este navegador não compartilha arquivos. O PDF foi baixado: envie pelo app do Drive (+ > Upload).', 6000); }
          } catch (e) {
            console.error(e);
            toast('Não consegui compartilhar: ' + (e.message || e), 5000);
          } finally { b.disabled = false; b.textContent = label; }
        };
      });
      $$('[data-dl]').forEach((b) => { b.onclick = () => download(files[+b.dataset.dl]); });
      $('#shareAll') && ($('#shareAll').onclick = async () => {
        const b = $('#shareAll');
        b.disabled = true;
        try {
          if (!(await shareFiles(files, (p, f) => { b.textContent = `Preparando ${f.name.match(/parte-\d+/)?.[0] || ''} ${Math.round(p * 100)}%`; }))) toast('Compartilhe uma parte de cada vez, pelos botões abaixo.', 5000);
        } catch (e) { toast('Não consegui compartilhar: ' + (e.message || e), 5000); }
        finally { b.disabled = false; b.textContent = 'Compartilhar todas as partes'; }
      });
    } catch (e) {
      console.error(e);
      $('#progText').textContent = 'Erro ao gerar o PDF: ' + (e.message || e);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Gerar de novo';
    }
  };
}

/* ---------------------------------------------------------------- início */

updater.init();
if (!native && 'serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch((e) => console.warn('sw', e));
}
route();
