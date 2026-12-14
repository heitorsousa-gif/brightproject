import * as db from './db.js';
import { buildPdf, splitBySize, jpegInfo } from './pdf.js';

/* ------------------------------------------------------------ constantes */

const QUALITY = {
  leve: { maxSide: 1700, quality: 0.62, label: 'Leve (arquivo menor)' },
  normal: { maxSide: 2400, quality: 0.76, label: 'Normal (recomendado)' },
  alta: { maxSide: 3200, quality: 0.86, label: 'Alta (arquivo maior)' },
};
const FILTERS = {
  color: 'Colorido realçado',
  doc: 'Cinza nítido',
  bw: 'Preto e branco',
  original: 'Original (sem filtro)',
};
const MODES = { manual: 'Manual', stable: 'Automático', interval: 'Por tempo' };
const MASTER_MAX = 4100; // foto de 12 MP entra inteira, sem perder nitidez

// Dentro do APK (Capacitor) ou no navegador?
const Cap = window.Capacitor;
const native = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
if (native) document.documentElement.classList.add('native');
const Filesystem = native ? Cap.registerPlugin('Filesystem') : null;
const ShareNative = native ? Cap.registerPlugin('Share') : null;
const Updater = native ? Cap.registerPlugin('CapacitorUpdater') : null;
const AppPlug = native ? Cap.registerPlugin('App') : null;
// Câmera nativa (versão 1.2 do app em diante). Sem ela, usa a do navegador.
const hasNativeCam = native && !!Cap.isPluginAvailable?.('ScanCamera');
const ScanCamera = hasNativeCam ? Cap.registerPlugin('ScanCamera') : null;
const UPDATE_REPO = 'heitorsousa-gif/SCANDETELA';

/* ----------------------------------------------------------- utilidades */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const withTimeout = (p, ms, msg = 'tempo esgotado') => Promise.race([p, sleep(ms).then(() => { throw new Error(msg); })]);
function b64ToBlob(b64, type = 'image/jpeg') {
  const bin = atob(b64);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new Blob([u], { type });
}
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
    m._close = close; // botão voltar do Android fecha só a janela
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
  state: null, current: '', checking: false, lastCheck: 0, listeners: new Set(), error: '',
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
  emit() { for (const f of this.listeners) f(this.state); },
  async init() {
    if (!native) return;
    try { await Updater.notifyAppReady(); } catch (e) { console.warn('notifyAppReady', e); }
    // Só procura versão nova quando a pessoa toca em "Procurar nova versão".
    try {
      const cur = await Updater.current();
      const v = (cur.bundle && cur.bundle.id !== 'builtin' && parseVer(cur.bundle.version)) || parseVer(cur.native);
      if (v) { this.current = v.join('.'); this.emit(); }
    } catch (e) { /* */ }
  },
  async check(force = false) {
    if (!native || this.checking || (!force && Date.now() - this.lastCheck < 2 * 60 * 1000)) return;
    this.checking = true;
    this.lastCheck = Date.now();
    this.error = '';
    let rel = null;
    try {
      const cur = await Updater.current();
      const nativeV = parseVer(cur.native);
      const curV = (cur.bundle && cur.bundle.id !== 'builtin' && parseVer(cur.bundle.version)) || nativeV;
      if (curV) this.current = curV.join('.');
      if (!nativeV) return;
      const res = await fetch(`https://api.github.com/repos/${UPDATE_REPO}/releases/latest`, { cache: 'no-store', headers: { Accept: 'application/vnd.github+json' } });
      if (!res.ok) throw new Error('GitHub respondeu ' + res.status);
      rel = await res.json();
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
      // O plugin só aplica o pacote se o código de verificação (SHA-256) bater.
      const sum = /web-sha256:\s*([0-9a-f]{64})/i.exec(rel.body || '');
      if (!sum) throw new Error('versão sem código de verificação');
      const list = (await Updater.list().catch(() => ({ bundles: [] }))).bundles || [];
      let b = list.find((x) => x.version === ver && x.status !== 'error');
      if (!b) b = await Updater.download({ url: web.browser_download_url, version: ver, checksum: sum[1].toLowerCase() });
      await Updater.next({ id: b.id }); // aplica sozinho na próxima vez que o app abrir
      this.state = { kind: 'web', version: ver, id: b.id };
      this.emit();
    } catch (e) {
      console.warn('verificação de atualização', e);
      this.error = String(e && e.message || e);
      // Se a atualização automática falhar, oferece o APK completo da versão nova.
      const latest = rel && parseVer(rel.tag_name);
      const apk = rel && (rel.assets || []).find((a) => a.name.endsWith('.apk'));
      if (latest && apk && this.current && cmpVer(latest, parseVer(this.current)) > 0) {
        this.state = { kind: 'native', version: latest.join('.'), url: apk.browser_download_url, failed: true };
      }
      this.emit();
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

/* ------------------------------------------------- menu de versões */
// Lista as versões publicadas a partir da estável (marcada no arquivo
// versoes.json do branch "versoes" do repositório). A pessoa escolhe qual
// usar; nada muda sozinho. Livros e fotos ficam no aparelho e não mudam.
const CANAL_URL = `https://raw.githubusercontent.com/${UPDATE_REPO}/versoes/versoes.json`;
const CANAL_PADRAO = { estavel: '1.2.6', estaveis: ['1.2.6'], minima: '1.2.6', notas: {} };

const versions = {
  async load() {
    const [rr, cr] = await Promise.all([
      fetch(`https://api.github.com/repos/${UPDATE_REPO}/releases?per_page=50`, { cache: 'no-store', headers: { Accept: 'application/vnd.github+json' } }),
      fetch(`${CANAL_URL}?t=${Date.now()}`, { cache: 'no-store' }).catch(() => null),
    ]);
    if (!rr.ok) throw new Error('GitHub respondeu ' + rr.status);
    const rels = await rr.json();
    let canal = CANAL_PADRAO;
    try { if (cr && cr.ok) canal = { ...CANAL_PADRAO, ...(await cr.json()) }; } catch (e) { /* fica o padrão */ }
    const min = parseVer(canal.minima) || [0, 0, 0];
    const estaveis = new Set([...(canal.estaveis || []), canal.estavel].filter(Boolean));
    const list = [];
    for (const rel of rels) {
      if (rel.draft || rel.prerelease) continue;
      const v = parseVer(rel.tag_name);
      if (!v || cmpVer(v, min) < 0) continue;
      const ver = v.join('.');
      const body = rel.body || '';
      const sum = /web-sha256:\s*([0-9a-f]{64})/i.exec(body);
      const nota = ((canal.notas || {})[ver] || (/^notas:\s*(.+)$/im.exec(body) || [])[1] || '').trim();
      list.push({
        v, ver, nota, stable: estaveis.has(ver),
        date: rel.published_at || rel.created_at || '',
        web: (rel.assets || []).find((a) => a.name === 'web.zip'),
        apk: (rel.assets || []).find((a) => a.name.endsWith('.apk')),
        sum: sum ? sum[1].toLowerCase() : '',
      });
    }
    list.sort((a, b) => cmpVer(b.v, a.v));
    const est = parseVer(canal.estavel);
    return { list, estavel: est ? est.join('.') : '' };
  },
  // Troca para a versão escolhida. Pacote web: baixa (conferindo o SHA-256)
  // e reinicia o app nela. Se a parte Android for outra, abre o APK.
  async use(info) {
    const cur = await Updater.current();
    const nativeV = parseVer(cur.native);
    const sameNative = nativeV && info.v[0] === nativeV[0] && info.v[1] === nativeV[1];
    if (!sameNative || !info.web || !info.sum) {
      if (info.apk) { location.href = info.apk.browser_download_url; return 'apk'; }
      throw new Error('esta versão não pode ser instalada por aqui');
    }
    const list = (await Updater.list().catch(() => ({ bundles: [] }))).bundles || [];
    let b = list.find((x) => x.version === info.ver && x.status !== 'error');
    if (!b) b = await Updater.download({ url: info.web.browser_download_url, version: info.ver, checksum: info.sum });
    await Updater.set({ id: b.id }); // reinicia o app na versão escolhida
    return 'ok';
  },
};

function openVersions() {
  const fmtDate = (d) => { const t = new Date(d); return isNaN(t) ? '' : t.toLocaleDateString('pt-BR'); };
  return modal(`<h2>Versões</h2>
    <p class="muted small">Instalada agora: <b>${esc(updater.current || '?')}</b>. O app só troca de versão quando você escolhe aqui. Livros e fotos não mudam.</p>
    <div id="verBody"><p>Procurando versões…</p></div>
    <p class="small" id="verMsg" aria-live="polite"></p>
    <div class="row"><button class="btn" data-v="">Fechar</button></div>`, {
    onOpen: async (m) => {
      const body = $('#verBody', m), msg = $('#verMsg', m);
      let data;
      try { data = await versions.load(); } catch (e) {
        body.innerHTML = `<p>Não consegui ver as versões agora (${esc(String(e && e.message || e))}). Confira a internet e tente de novo.</p>`;
        return;
      }
      const cur = updater.current;
      const newest = data.list[0];
      const stable = data.list.find((x) => x.ver === data.estavel);
      let html = '';
      if (stable && stable.ver !== cur) {
        html += `<button class="btn primary big" data-use="${esc(stable.ver)}">Voltar para a estável (${esc(stable.ver)})</button>`;
      }
      if (!data.list.length) html += '<p>Nenhuma versão publicada ainda.</p>';
      html += '<div class="ver-list">' + data.list.map((x) => {
        const tags = [
          x.stable ? '<span class="tag ok">estável</span>' : '',
          x.ver === cur ? '<span class="tag cur">instalada</span>' : '',
          x === newest && !x.stable ? '<span class="tag new">mais nova</span>' : '',
        ].join(' ');
        const btn = x.ver === cur ? '' : `<button class="btn small" data-use="${esc(x.ver)}">Usar</button>`;
        return `<div class="ver-row"><div><b>${esc(x.ver)}</b> ${tags}<br><span class="small muted">${esc(fmtDate(x.date))}${x.nota ? ' · ' + esc(x.nota) : ''}</span></div>${btn}</div>`;
      }).join('') + '</div>';
      body.innerHTML = html;
      const buttons = () => Array.from(body.querySelectorAll('[data-use]'));
      body.onclick = async (e) => {
        const b = e.target.closest('[data-use]');
        if (!b) return;
        const info = data.list.find((x) => x.ver === b.dataset.use);
        if (!info) return;
        const aviso = info.stable ? '' : ' Se algo der errado, volte aqui e toque em "Voltar para a estável".';
        if (!(await confirmBox(`Trocar para a versão ${info.ver}? Livros e fotos continuam iguais. O app vai reiniciar.${aviso}`, 'Trocar'))) return;
        for (const x of buttons()) x.disabled = true;
        msg.textContent = 'Baixando a versão ' + info.ver + '…';
        try {
          const r = await versions.use(info);
          msg.textContent = r === 'apk' ? 'Abrindo o download do APK. Depois toque em Instalar.' : 'Reiniciando…';
        } catch (err) {
          msg.textContent = 'Não deu certo: ' + String(err && err.message || err);
          for (const x of buttons()) x.disabled = false;
        }
      };
    },
  });
}

function updateBanner(st) {
  if (!st) return '';
  return st.kind === 'web'
    ? `<div class="update"><div><b>Nova versão ${esc(st.version)} pronta.</b><br><span class="small">Entra sozinha na próxima vez que você abrir o app. As fotos não são afetadas.</span></div><button class="btn primary" id="applyUpdate">Atualizar agora</button></div>`
    : `<div class="update"><div><b>Nova versão ${esc(st.version)} do app.</b><br><span class="small">${st.failed ? 'A atualização automática não deu certo desta vez. ' : ''}Baixe e toque em Instalar. As fotos são mantidas.</span></div><button class="btn primary" id="applyUpdate">Baixar</button></div>`;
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
    crop: !!st.crop || !!page.quadManual, filter: st.filter, split: !!page.split,
    rotate: ((st.rotate || 0) + (page.rotate || 0)) % 360,
    // Fotos com contorno guardado (ou sem contorno, quad null) já estão na
    // orientação da tela; só as antigas, sem esse dado, usam o giro automático.
    autoRotate: page.quad === undefined && page.src !== 'native',
    quad: page.quad, quadManual: !!page.quadManual,
    masterMax: MASTER_MAX, maxSide: q.maxSide, quality: q.quality,
  };
}
const quadKey = (q) => (q === undefined ? '' : '|' + (q ? q.flat().map((v) => v.toFixed(4)).join(',') : 'inteira'));
const keyFor = (session, page) => {
  const o = optsFor(session, page);
  return [o.crop, o.filter, o.split, o.rotate, o.maxSide, o.quality].join('|') + quadKey(page.quad) + (page.quadManual ? '|m' : '');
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

// Botão voltar do Android: primeiro fecha o que estiver aberto (janela,
// menu, editor); só depois volta uma tela. Na tela inicial, minimiza.
// Telas podem registrar algo para o voltar desfazer antes (ex.: seleção).
const backStack = [];
function onBackButton() {
  const open = $$('.modal');
  if (open.length) {
    const m = open[open.length - 1];
    if (m._close) m._close(null); else m.remove();
    return;
  }
  if (backStack.length) { backStack[backStack.length - 1](); return; }
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  const parts = path.split('/').filter(Boolean);
  if (parts[0] === 's' && parts[1]) {
    const id = parts[1];
    if (parts[2] === 'export') return go(`#/s/${id}/review`);
    if (parts[2] === 'cam' && qs) return go(`#/s/${id}/review`);
    return go('#/');
  }
  if (parts[0]) return go('#/');
  AppPlug?.minimizeApp().catch(() => {});
}
AppPlug?.addListener('backButton', onBackButton);

async function route() {
  if (cleanup) { try { await cleanup(); } catch (e) { console.error(e); } cleanup = null; }
  $$('.modal').forEach((m) => m.remove()); // botão voltar do Android com janela aberta
  backStack.length = 0;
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
        <div class="row"><button class="btn small danger" data-del="${s.id}">Excluir livro</button></div>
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
    <p class="muted small">A detecção de página usa uma rede treinada também com o conjunto SmartDoc 2015 (Burie, Chazalon et al., ICDAR 2015, licença CC BY 4.0).</p>
    ${native ? '<button class="btn small" id="checkUpd">Versões</button> <span class="muted small">atualizar ou voltar para a estável</span>' : ''}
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
  const cb = $('#checkUpd');
  if (cb) cb.onclick = () => openVersions();
  $('#new').onclick = async () => {
    const name = await ask('Nome do livro', '', 'Criar');
    if (!name) return;
    db.requestPersist();
    const s = await db.createSession(name);
    go(`#/s/${s.id}/cam`);
  };
  $$('[data-go]').forEach((b) => { b.onclick = () => go(b.dataset.go); });
  $$('[data-del]').forEach((b) => {
    b.onclick = async () => {
      const s = sessions.find((x) => x.id === b.dataset.del);
      if (s && (await deleteBook(s))) route();
    };
  });
}

// Excluir um livro pede duas confirmações, para não apagar sem querer.
async function deleteBook(session) {
  const pages = await db.listPages(session.id);
  const n = pages.length;
  const fotos = n === 1 ? '1 foto' : `${n} fotos`;
  if (!(await confirmBox(`Excluir o livro "${session.name}" com ${fotos}?`, 'Excluir', true))) return false;
  const ok = await modal(`<h2>Tem certeza?</h2>
    <p class="lead">As ${esc(fotos)} de "${esc(session.name)}" serão apagadas do celular e <b>não dá para recuperar</b>. PDFs que você já salvou no Drive continuam lá.</p>
    <div class="row"><button class="btn" data-v="0">Cancelar</button><button class="btn danger" data-v="1">Excluir de vez</button></div>`);
  if (ok !== '1') return false;
  await db.deleteSession(session.id);
  if (localStorage.getItem('lastSession') === session.id) localStorage.removeItem('lastSession');
  toast('Livro excluído');
  return true;
}

function helpView() {
  view.innerHTML = `
  <div class="page help">
    <header class="top"><button class="btn icon" onclick="history.back()" aria-label="Voltar">‹</button><h1>Como usar</h1></header>
    <ol>
      <li><b>Prepare:</b> celular no suporte, livro bem iluminado (luz do dia ou lâmpada de lado, sem reflexo).${native ? '' : ' Desative o bloqueio automático de tela.'}</li>
      <li><b>Botão voltar do celular:</b> fecha a janela ou o menu que estiver aberto; só depois volta de tela.</li>
      <li><b>Crie um livro</b> com um nome (ex.: DIA Lab 6º e 7º ano). Você pode voltar a ele outro dia.</li>
      <li><b>Fotografe:</b> toque no botão grande. Cada foto é salva na hora; o número no topo mostra quantas já estão guardadas.</li>
      <li><b>Modo automático:</b> nos Ajustes, escolha "Automático" (tira a foto quando você vira a página e a imagem fica parada) ou "Por tempo" (a cada X segundos). Toque no botão grande para iniciar ou pausar.</li>
      <li><b>Livro aberto:</b> ligue "Página dupla" para fotografar as duas páginas de uma vez; o app separa esquerda e direita.</li>
      <li><b>Contorno verde:</b> é o corte que a foto vai ter. Se ele pegar algo que não é o livro, mexa o celular até o verde ficar só na página antes de fotografar. Se o verde não aparecer, o app procura a página na própria foto.</li>
      <li><b>Foco:</b> toque na imagem em cima do texto para focar ali.</li>
      <li><b>Revise:</b> em "Revisar" você vê as miniaturas já tratadas. Toque numa página para apagar, refazer, girar, mudar de posição ou <b>Ajustar corte</b> (arraste os cantos até as pontas da página, com lupa).</li>
      <li><b>PDF:</b> em "PDF" o app monta o arquivo (dividido em partes se ficar grande). Toque em "Compartilhar" e escolha <b>Drive</b>.</li>
    </ol>
    <p>Se a tela bloquear ou o app fechar, abra de novo: as fotos continuam lá e você segue de onde parou.</p>
    <p><b>Dicas para ficar bem legível:</b> enquadre a página inteira com um pouco de mesa em volta (de preferência uma superfície escura), segure firme até o contorno verde aparecer e evite sombra do celular sobre a página. Com o livro aberto, aperte a lombada para as páginas ficarem o mais planas possível.</p>
    <p class="muted small">Tudo fica no seu celular. Nenhuma foto é enviada para a internet, só o PDF que você mesmo compartilhar.</p>
  </div>`;
}

/* ---------------------------------------------------------------- câmera */

// Duas câmeras com a mesma interface:
//  - nativa (APK): CameraX, foto do sensor em resolução cheia, foco de verdade;
//  - navegador: getUserMedia (para testar no computador).
// frame(): quadro pequeno para o contorno ao vivo. capture(): a foto.
// Nas duas, o quadro e a foto têm o mesmo enquadramento, então o contorno
// que aparece na tela vale para a foto.

const nativeCam = {
  kind: 'native', running: false, torch: false, canTorch: false, canAnalyze: true, frameW: 0, frameH: 0, stage: null,
  rect() {
    const r = this.stage.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    return { x: Math.round(r.left * d), y: Math.round(r.top * d), width: Math.round(r.width * d), height: Math.round(r.height * d) };
  },
  async start(stage) {
    this.stage = stage;
    document.documentElement.classList.add('native-cam');
    try {
      const r = await ScanCamera.start(this.rect());
      this.running = true;
      this.canTorch = !!r.torch;
      this.canAnalyze = r.analysis !== false;
      if (this.torch) await this.setTorch(true);
    } catch (e) {
      document.documentElement.classList.remove('native-cam');
      const err = new Error(e.message || 'Câmera indisponível');
      if (e.code === 'denied' || /negada/.test(e.message || '')) err.name = 'NotAllowedError';
      throw err;
    }
  },
  layout() { if (this.running) ScanCamera.layout(this.rect()).catch(() => {}); },
  get alive() { return this.running; },
  async frame(maxSide = 480) {
    const r = await withTimeout(ScanCamera.frame({ maxSide }), 2500);
    const bm = await createImageBitmap(b64ToBlob(r.data));
    this.frameW = bm.width; this.frameH = bm.height;
    return bm;
  },
  async capture(name) {
    const r = await withTimeout(ScanCamera.capture({ name }), 15000, 'a câmera não respondeu');
    const raw = await (await fetch(Cap.convertFileSrc(r.path))).blob();
    if (!raw.size) throw new Error('foto vazia');
    return { raw, ref: r.thumb ? b64ToBlob(r.thumb) : null, mean: r.mean, path: r.path, sameView: true, src: 'native' };
  },
  async discard(path) { try { await ScanCamera.remove({ path }); } catch (e) { /* */ } },
  focus(x, y) { ScanCamera.focus({ x, y }).catch(() => {}); return true; },
  async setTorch(on) { this.torch = on; try { await ScanCamera.torch({ on }); } catch (e) { /* */ } },
  stop() {
    if (this.running) ScanCamera.stop().catch(() => {});
    this.running = false;
    document.documentElement.classList.remove('native-cam');
  },
  // Fotos que ficaram gravadas mas não entraram no app (app fechou no meio).
  async pending(name) {
    try { return (await ScanCamera.pending({ name })).files || []; } catch (e) { return []; }
  },
  async load(path) { return (await fetch(Cap.convertFileSrc(path))).blob(); },
};

const webCam = {
  kind: 'web', stream: null, track: null, ic: null, torch: false, canTorch: false, canAnalyze: true, caps: {}, video: null,
  get frameW() { return this.video?.videoWidth || 0; },
  get frameH() { return this.video?.videoHeight || 0; },
  async start(stage, hires) {
    this.stop();
    this.video = $('video', stage);
    const video = this.video;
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
  layout() {},
  continuousFocus() {
    if (this.caps.focusMode?.includes('continuous')) {
      this.track?.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
    }
  },
  async frame(maxSide = 480) {
    const v = this.video;
    if (!v || !v.videoWidth) throw new Error('sem vídeo');
    const k = Math.min(1, maxSide / Math.max(v.videoWidth, v.videoHeight));
    return createImageBitmap(v, { resizeWidth: Math.round(v.videoWidth * k), resizeHeight: Math.round(v.videoHeight * k), resizeQuality: 'low' });
  },
  async capture() {
    const video = this.video;
    if (!video?.videoWidth) throw new Error('câmera não está pronta');
    // Miniatura do que está na tela (também serve para acertar a orientação).
    const ref = await frameToBlob(video, 360, 0.75);
    let raw = null;
    if (this.ic) {
      try { raw = await takeHiRes(this); } catch (e) {
        console.warn('foto em alta falhou, usando quadro do vídeo', e);
        this.ic = null; // não insiste nesta sessão de câmera
      }
    }
    const sameView = !raw; // quadro do vídeo: mesmo enquadramento do contorno
    if (!raw) raw = await frameToBlob(video, 4096, 0.92);
    if (!raw || !raw.size) throw new Error('foto vazia');
    return { raw, ref, sameView };
  },
  async discard() {},
  // Toque para focar: x, y de 0 a 1 dentro da imagem da câmera.
  focus(x, y) {
    if (!this.track) return false;
    const v = this.video, r = v.getBoundingClientRect();
    const k = Math.min(r.width / v.videoWidth, r.height / v.videoHeight);
    const w = v.videoWidth * k, h = v.videoHeight * k;
    const fx = (x * r.width - (r.width - w) / 2) / w, fy = (y * r.height - (r.height - h) / 2) / h;
    if (fx < 0 || fy < 0 || fx > 1 || fy > 1) return false;
    const adv = {};
    if (navigator.mediaDevices.getSupportedConstraints?.().pointsOfInterest) adv.pointsOfInterest = [{ x: fx, y: fy }];
    if (this.caps.focusMode?.includes('single-shot')) adv.focusMode = 'single-shot';
    if (!Object.keys(adv).length) return false;
    this.track.applyConstraints({ advanced: [adv] }).catch(() => {});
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
  async pending() { return []; },
};

const camera = hasNativeCam ? nativeCam : webCam;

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

async function takeHiRes(cam) {
  const settings = {};
  if (!cam.torch && cam.fill?.includes('off')) settings.fillLightMode = 'off'; // sem flash: evita reflexo
  return withTimeout(cam.ic.takePhoto(settings), 7000);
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
  <div class="cam" id="stage">
    <div class="vf" id="vf">
      ${camera.kind === 'web' ? '<video id="video" playsinline muted autoplay></video>' : ''}
      <svg id="overlay" preserveAspectRatio="none" aria-hidden="true"><polygon id="quad" vector-effect="non-scaling-stroke"/></svg>
    </div>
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

  const stage = $('#stage'), vf = $('#vf'), svg = $('#overlay'), poly = $('#quad'), status = $('#status');
  let alive = true, busy = false, autoRunning = false, camReady = false;
  let lastUrl = null, hint = '';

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
    if (!b || !alive) return;
    if (lastUrl) URL.revokeObjectURL(lastUrl);
    lastUrl = URL.createObjectURL(b);
    $('#lastImg').src = lastUrl;
  };
  showLast();

  const setStatus = (t) => { status.textContent = t; };
  const refreshChips = () => {
    $('#modeChip').textContent = st.autoMode === 'interval' ? `Por tempo: ${st.interval}s` : MODES[st.autoMode];
    $('#splitChip').textContent = st.split ? 'Página dupla: sim' : 'Página dupla: não';
    $('#splitChip').classList.toggle('on', st.split);
    $('#torchChip').hidden = !camera.canTorch;
    $('#torchChip').classList.toggle('on', camera.torch);
    $('#shutter').classList.toggle('auto', st.autoMode !== 'manual');
    $('#shutter').classList.toggle('running', autoRunning);
    if (st.autoMode === 'manual') setStatus(hint);
    else if (!autoRunning) setStatus('Toque no botão para iniciar');
  };

  // Visor: um retângulo com a proporção exata da câmera (3:4), no topo da
  // tela. A imagem da câmera e o contorno verde usam esse mesmo retângulo,
  // então o verde fica exatamente em cima da página.
  let vfAspect = 3 / 4;
  const layoutVF = () => {
    const sw = stage.clientWidth, sh = stage.clientHeight;
    let w = sw, h = w / vfAspect;
    if (h > sh) { h = sh; w = h * vfAspect; }
    Object.assign(vf.style, { left: Math.round((sw - w) / 2) + 'px', top: '0px', width: Math.round(w) + 'px', height: Math.round(h) + 'px' });
  };
  layoutVF();
  let vbW = 0, vbH = 0;
  const fitOverlay = () => {
    const w = camera.frameW, h = camera.frameH;
    if (w && h && (w !== vbW || h !== vbH)) {
      vbW = w; vbH = h;
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      if (Math.abs(w / h - vfAspect) > 0.01) { vfAspect = w / h; layoutVF(); camera.layout(); }
    }
  };

  async function startCam() {
    $('#camError').hidden = true;
    try {
      await camera.start(vf, st.hires);
      if (!alive) { camera.stop(); return; }
      camReady = true;
      fitOverlay();
      refreshChips();
    } catch (e) {
      camReady = false;
      if (!alive) return;
      const denied = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
      $('#camError').hidden = false;
      $('#camError').innerHTML = denied
        ? `<p><b>O app não tem permissão para usar a câmera.</b></p><p>Abra as configurações do Android, vá em Apps, Scanner de Livros, Permissões, e permita a Câmera. Depois toque em Tentar de novo.</p><button class="btn primary" id="retryCam">Tentar de novo</button>`
        : `<p><b>Não foi possível abrir a câmera.</b></p><p>${esc(e.message || e.name || '')}</p><button class="btn primary" id="retryCam">Tentar de novo</button>`;
      $('#retryCam').onclick = startCam;
    }
  }

  // Grava uma foto no livro (nova, refeita ou inserida no meio).
  async function savePage({ raw, ref, quad, src }) {
    if (retake) {
      await db.replaceRaw(retake, { raw, ref, split: st.split, quad, src });
      return 'retake';
    }
    let order;
    if (after) {
      const idx = pages.indexOf(after);
      const next = pages[idx + 1];
      order = next ? (after.order + next.order) / 2 : after.order + 1;
    } else {
      order = pages.length ? pages[pages.length - 1].order + 1 : 1;
    }
    const page = await db.addPage(session, { raw, ref, order, split: st.split, quad, src });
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
    return 'new';
  }

  // ---- captura
  async function capture() {
    if (busy || !camReady || !camera.alive) return;
    busy = true;
    hold();
    $('#shutter').classList.add('busy');
    // O contorno que está na tela agora é o corte que a foto vai ter.
    const quadNow = st.crop ? liveQuad() : null;
    const flash = $('#flash');
    flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
    let shot = null;
    try {
      shot = await camera.capture(session.id);
      if (shot.mean != null && shot.mean < 6) {
        await camera.discard(shot.path);
        toast('A foto saiu preta. Tire de novo.', 3000);
        if (st.sound) beep(300, 300);
        return;
      }
      // Com contorno na tela: usa ele (refinado na foto grande). Sem contorno
      // na hora (ou foto com outro enquadramento): o app procura a página na
      // própria foto. Se achar nada, a foto sai inteira.
      const quad = shot.sameView && quadNow ? quadNow : undefined;
      const kind = await savePage({ raw: shot.raw, ref: shot.ref, quad, src: shot.src });
      await camera.discard(shot.path);
      if (st.sound) beep();
      navigator.vibrate?.(40);
      if (kind === 'retake') {
        toast('Foto refeita e salva');
        go(`#/s/${session.id}/review`);
        return;
      }
      updateCount();
      showLast();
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

  // Fotos gravadas no celular que não chegaram a entrar no app (o app foi
  // fechado no meio do salvamento): entram agora, no fim do livro.
  async function recover() {
    const files = await camera.pending(session.id);
    let n = 0;
    for (const path of files) {
      try {
        const raw = await camera.load(path);
        if (raw && raw.size) {
          const order = pages.length ? pages[pages.length - 1].order + 1 : 1;
          pages.push(await db.addPage(session, { raw, ref: null, order, split: st.split, quad: undefined, src: 'native' }));
          n++;
        }
        await camera.discard(path);
      } catch (e) { console.error('recuperar', e); }
    }
    if (n && alive) {
      updateCount(); showLast(); queue.kick();
      toast(`${n} ${n === 1 ? 'foto recuperada' : 'fotos recuperadas'} e salvas no fim do livro`, 4000);
    }
  }

  // ---- análise ao vivo (no worker): contorno da página + movimento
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
      else { setStatus('Vire a página'); stableSince = 0; return; }
    }
    if (motion < STILL) {
      stableSince ||= now;
      const pct = Math.min(100, Math.round((now - stableSince) / HOLD * 100));
      setStatus(`Segure firme… ${pct}%`);
      if (now - stableSince >= HOLD) {
        armed = false; stableSince = 0; lastShotSig = s;
        setStatus('Fotografando');
        await capture();
        if (autoRunning) setStatus('Vire a página');
      }
    } else {
      stableSince = 0;
      setStatus('Aguardando a imagem parar');
    }
  }

  // Contorno: aparece depois de 2 detecções parecidas, some depois de 3
  // falhas e só troca para um contorno bem diferente se ele se repetir
  // (não fica pulando para o teclado ou a mesa por causa de um quadro ruim).
  let shown = null, target = null, cand = null, hits = 0, misses = 0, tween = 0, lastHit = 0;
  const setPoly = (q) => {
    poly.setAttribute('points', q ? q.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ') : '');
  };
  const qdist = (a, b) => Math.max(...a.map((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1])));
  // Contorno visível na tela agora (o mesmo que a pessoa está vendo).
  function liveQuad() {
    if (!target || !shown || !svg.classList.contains('on') || performance.now() - lastHit > 2500 || !vbW) return null;
    return target.map(([x, y]) => [Math.min(1, Math.max(0, x / vbW)), Math.min(1, Math.max(0, y / vbH))]);
  }
  function onQuad(qn) {
    const vw = vbW, vh = vbH;
    if (!qn || !vw) {
      hits = 0; cand = null;
      if (++misses >= 3) { target = null; shown = null; setPoly(null); svg.classList.remove('on'); }
      return;
    }
    const q = qn.map(([x, y]) => [x * vw, y * vh]);
    const diag = Math.hypot(vw, vh);
    if (target && qdist(q, target) / diag >= 0.08) {
      // contorno bem diferente: só aceita se repetir no próximo quadro
      if (!cand || qdist(q, cand) / diag > 0.05) { cand = q; return; }
      target = q; cand = null;
    } else {
      target = target ? target.map((p, i) => [p[0] * 0.35 + q[i][0] * 0.65, p[1] * 0.35 + q[i][1] * 0.65]) : q;
      cand = null;
    }
    misses = 0;
    lastHit = performance.now();
    if (++hits < 2 && !shown) return;
    svg.classList.add('on');
    if (!shown) { shown = target.map((p) => [...p]); setPoly(shown); return; }
    // anima até o alvo em ~150 ms
    const from = shown.map((p) => [...p]), to = target, t0 = performance.now(), id = ++tween;
    const step = (t) => {
      if (id !== tween || !alive) return;
      const k = Math.min(1, (t - t0) / 150);
      shown = from.map((p, i) => [p[0] + (to[i][0] - p[0]) * k, p[1] + (to[i][1] - p[1]) * k]);
      setPoly(shown);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  let analyzing = false;
  const analyzeTimer = setInterval(async () => {
    if (!alive || analyzing || busy || !camReady || !camera.alive || !camera.canAnalyze || document.visibilityState !== 'visible') return;
    analyzing = true;
    try {
      const bm = await camera.frame(480);
      if (!alive) { bm.close(); return; }
      fitOverlay();
      const r = await proc.analyze(bm, st.crop);
      if (!alive) return;
      if (st.crop) onQuad(r.quad); else if (shown) onQuad(null);
      if (r.sig) {
        let m = 0;
        for (let i = 0; i < r.sig.length; i++) m += r.sig[i];
        m /= r.sig.length;
        const h = m < 40 ? (camera.canTorch && !camera.torch ? 'Pouca luz: acenda a luz ou ligue a lanterna' : 'Pouca luz: aproxime de uma janela ou lâmpada') : '';
        if (h !== hint) { hint = h; if (st.autoMode === 'manual' || !autoRunning) refreshChips(); }
        if (autoRunning && st.autoMode === 'stable' && !busy) await onSig(r.sig);
      }
    } catch (e) { /* ignora um quadro */ }
    finally { analyzing = false; }
  }, 200);

  // modo "Por tempo"
  const intervalTimer = setInterval(async () => {
    if (!alive || !autoRunning || busy) return;
    hold();
    if (st.autoMode !== 'interval') return;
    const now = performance.now();
    const left = Math.ceil((nextAt - now) / 1000);
    setStatus(left > 0 ? `Próxima foto em ${left}s` : 'Fotografando');
    if (now >= nextAt && camera.alive) { await capture(); nextAt = performance.now() + st.interval * 1000; }
  }, 250);

  // ---- toque na imagem: foca naquele ponto
  stage.addEventListener('pointerdown', (e) => {
    hold();
    if (e.target !== vf && e.target.id !== 'video' && e.target !== svg && e.target.id !== 'quad') return;
    const r = vf.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    if (!camera.focus(x, y)) return;
    const ring = $('#focusRing');
    ring.style.left = e.clientX + 'px'; ring.style.top = e.clientY + 'px';
    ring.classList.remove('go'); void ring.offsetWidth; ring.classList.add('go');
  });

  // ---- botões
  $('#shutter').onclick = () => {
    if (st.autoMode === 'manual') capture();
    else (autoRunning ? stopAuto() : startAuto());
  };
  $('#back').onclick = () => go(retake || after ? `#/s/${session.id}/review` : '#/');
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
    if (camera.kind === 'web' && st.hires !== hiresBefore) startCam();
  };

  // Enter/Espaço (teclado ou controle Bluetooth) também disparam
  const onKey = (e) => {
    if (e.target.closest?.('input,textarea,.modal')) return;
    if (e.code === 'Space' || e.code === 'Enter' || e.key === 'AudioVolumeUp' || e.key === 'AudioVolumeDown') { e.preventDefault(); $('#shutter').click(); }
  };
  document.addEventListener('keydown', onKey);

  // App foi para segundo plano / voltou. A câmera nativa pausa e volta
  // sozinha; a do navegador é fechada e reaberta.
  const onVis = async () => {
    if (document.visibilityState === 'hidden') {
      if (autoRunning) stopAuto();
      if (camera.kind === 'web') { camera.stop(); camReady = false; }
    } else if (alive) {
      pages = await db.listPages(session.id);
      if (after) after = pages.find((p) => p.id === after.id) || null;
      updateCount();
      if (camera.kind === 'web') await startCam(); else camera.layout();
      refreshChips();
      toast(`${pages.length} ${pages.length === 1 ? 'foto salva' : 'fotos salvas'}. Pode continuar.`, 3000);
    }
  };
  document.addEventListener('visibilitychange', onVis);
  const onResize = () => { layoutVF(); camera.layout(); };
  window.addEventListener('resize', onResize);
  const onEnded = setInterval(() => {
    if (alive && camera.kind === 'web' && document.visibilityState === 'visible' && camera.stream && !camera.alive) startCam();
  }, 1500);

  refreshChips();
  cleanup = () => {
    alive = false;
    clearInterval(analyzeTimer); clearInterval(intervalTimer); clearInterval(onEnded);
    document.removeEventListener('visibilitychange', onVis);
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', onResize);
    camera.stop();
    wake.off();
    queue.hold(0);
    if (lastUrl) URL.revokeObjectURL(lastUrl);
  };
  wake.on();
  await startCam();
  if (alive && !retake) recover();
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
    <label class="check" ${hasNativeCam ? 'hidden' : ''}><input type="checkbox" id="s-hires" ${st.hires ? 'checked' : ''}> Foto na resolução máxima da câmera</label>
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
    <div class="row"><button class="btn" id="s-rename">Renomear</button><button class="btn danger" id="s-delete">Excluir livro</button></div>`,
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
    if (await deleteBook(session)) go('#/');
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
    <header class="top sticky" id="mainTop">
      <button class="btn icon" id="back" aria-label="Voltar">‹</button>
      <div class="grow"><div class="h-name">${esc(session.name)}</div><div class="muted" id="sum"></div></div>
      <button class="btn icon" id="gear" aria-label="Ajustes">⚙</button>
    </header>
    <header class="top sticky seltop" id="selTop" hidden>
      <button class="btn icon" id="selCancel" aria-label="Cancelar seleção">✕</button>
      <div class="grow"><div class="h-name" id="selCount"></div><div class="muted small">Toque nas fotos para marcar ou desmarcar</div></div>
      <button class="btn small" id="selAll">Todas</button>
    </header>
    <div id="progress" class="note" hidden></div>
    <p class="muted small hint-sel" id="selHint">Dica: segure o dedo numa foto para selecionar várias.</p>
    <div class="grid" id="grid"></div>
    <div class="bottom-bar" id="mainBar">
      <button class="btn" id="toCam">Fotografar mais</button>
      <button class="btn primary" id="toPdf">Gerar PDF</button>
    </div>
    <div class="bottom-bar sel-actions" id="selBar" hidden>
      <button class="btn" data-s="move">Mover</button>
      <button class="btn" data-s="rotate">Girar</button>
      <button class="btn" data-s="split">Pág. dupla</button>
      <button class="btn danger" data-s="delete">Apagar</button>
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
      <button class="tile ${p.procKey === keyFor(session, p) ? '' : 'pending'} ${sel.has(p.id) ? 'sel' : ''}" data-id="${p.id}">
        <img alt="Página ${nums[i]}" draggable="false">
        <span class="num">${nums[i]}</span>
        <span class="badge">tratando</span>
        <span class="check">✓</span>
      </button>`).join('') : '<p class="muted center">Nenhuma foto ainda.</p>';
    $$('.tile', grid).forEach((t) => io.observe(t));
    for (const [id, u] of urls) { const im = grid.querySelector(`[data-id="${id}"] img`); if (im) im.src = u; }
    selUI();
  }

  // ---- seleção de várias fotos (segurar o dedo numa foto)
  const sel = new Set();
  let selecting = false, popBack = null;
  function selUI() {
    $('.review')?.classList.toggle('selecting', selecting);
    $('#mainTop').hidden = selecting; $('#selTop').hidden = !selecting;
    $('#mainBar').hidden = selecting; $('#selBar').hidden = !selecting;
    $('#selHint').hidden = selecting || pages.length < 2;
    $('#selCount').textContent = sel.size === 1 ? '1 foto selecionada' : `${sel.size} fotos selecionadas`;
    $$('#selBar .btn').forEach((b) => { b.disabled = !sel.size; });
    $$('.tile', grid).forEach((t) => t.classList.toggle('sel', sel.has(t.dataset.id)));
  }
  function startSel(id) {
    if (!selecting) {
      selecting = true;
      const fn = () => endSel();
      backStack.push(fn);
      popBack = () => { const i = backStack.indexOf(fn); if (i >= 0) backStack.splice(i, 1); };
    }
    if (id) sel.add(id);
    navigator.vibrate?.(30);
    selUI();
  }
  function endSel() { selecting = false; sel.clear(); popBack?.(); popBack = null; selUI(); }
  function toggleSel(id) {
    if (sel.has(id)) sel.delete(id); else sel.add(id);
    if (!sel.size) endSel(); else selUI();
  }

  let pressTimer = null, pressXY = null, suppressClick = false;
  grid.addEventListener('pointerdown', (e) => {
    const tile = e.target.closest('.tile');
    if (!tile) return;
    pressXY = [e.clientX, e.clientY];
    clearTimeout(pressTimer);
    pressTimer = setTimeout(() => {
      pressTimer = null;
      suppressClick = true;
      if (selecting) toggleSel(tile.dataset.id); else startSel(tile.dataset.id);
    }, 450);
  });
  const cancelPress = () => { clearTimeout(pressTimer); pressTimer = null; };
  grid.addEventListener('pointermove', (e) => { if (pressXY && Math.hypot(e.clientX - pressXY[0], e.clientY - pressXY[1]) > 12) cancelPress(); });
  grid.addEventListener('pointerup', cancelPress);
  grid.addEventListener('pointercancel', cancelPress);
  grid.addEventListener('contextmenu', (e) => e.preventDefault());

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
    if (suppressClick) { suppressClick = false; return; }
    if (selecting) { toggleSel(tile.dataset.id); return; }
    const idx = pages.findIndex((p) => p.id === tile.dataset.id);
    const page = pages[idx];
    const nums = numbering(pages);
    const a = await modal(`
      <h2>Foto ${idx + 1} <span class="muted">(página ${nums[idx]})</span></h2>
      <div class="actions">
        <button class="btn" data-v="view">Ver em tamanho real</button>
        <div class="row"><button class="btn" data-v="left" ${idx === 0 ? 'disabled' : ''}>‹ Para trás</button><button class="btn" data-v="right" ${idx === pages.length - 1 ? 'disabled' : ''}>Para frente ›</button></div>
        <button class="btn" data-v="moveto">Mover para a posição…</button>
        <button class="btn" data-v="crop">Ajustar corte</button>
        <div class="row"><button class="btn" data-v="rotate">Girar 90°</button><button class="btn" data-v="split">${page.split ? 'Desfazer página dupla' : 'Dividir em duas'}</button></div>
        <button class="btn" data-v="retake">Refazer esta foto</button>
        <button class="btn" data-v="insert">Inserir fotos depois desta</button>
        <button class="btn danger" data-v="delete">Apagar</button>
      </div>`);
    if (!a) return;
    if (a === 'view') return viewer(session, page);
    if (a === 'crop') {
      const saved = await cropEditor(session, page);
      if (saved) {
        render();
        const tile = grid.querySelector(`[data-id="${page.id}"]`);
        tile?.classList.add('pending');
        try { await processOne(session, page); } catch (e) { console.error(e); }
        pages[idx] = (await db.getPage(page.id)) || page;
        render();
        queue.kick();
      }
      return;
    }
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

  $('#selCancel').onclick = endSel;
  $('#selAll').onclick = () => {
    if (sel.size === pages.length) sel.clear(); else pages.forEach((p) => sel.add(p.id));
    if (!sel.size) endSel(); else selUI();
  };
  $('#selBar').onclick = async (ev) => {
    const a = ev.target.closest('[data-s]')?.dataset.s;
    if (!a || !sel.size) return;
    const chosen = pages.filter((p) => sel.has(p.id));
    const k = chosen.length;
    if (a === 'delete') {
      if (!(await confirmBox(k === 1 ? 'Apagar a foto selecionada?' : `Apagar as ${k} fotos selecionadas?`, 'Apagar', true))) return;
      for (const p of chosen) await db.deletePage(p);
      pages = pages.filter((p) => !sel.has(p.id));
      endSel(); render();
      toast(k === 1 ? 'Foto apagada' : `${k} fotos apagadas`);
    } else if (a === 'move') {
      const rest = pages.filter((p) => !sel.has(p.id));
      const first = pages.findIndex((p) => sel.has(p.id));
      const v = await modal(`
        <h2>Mover ${k === 1 ? 'a foto' : `as ${k} fotos`}</h2>
        <div class="actions">
          <button class="btn" data-v="start">Para o início</button>
          <button class="btn" data-v="end">Para o fim</button>
          <button class="btn" data-v="pos">Para a posição…</button>
        </div>`);
      if (!v) return;
      let t;
      if (v === 'start') t = 0;
      else if (v === 'end') t = rest.length;
      else {
        const n = parseInt(await ask(`Em qual posição a primeira foto deve ficar? (1 a ${rest.length + 1})`, String(first + 1), 'Mover'), 10);
        if (!n) return;
        t = Math.max(0, Math.min(rest.length, n - 1));
      }
      pages = [...rest.slice(0, t), ...chosen, ...rest.slice(t)];
      pages.forEach((p, i) => { p.order = i + 1; });
      await db.setOrders(pages);
      endSel(); render();
      toast(k === 1 ? 'Foto movida' : `${k} fotos movidas`);
    } else if (a === 'rotate' || a === 'split') {
      const allSplit = chosen.every((p) => p.split);
      for (const p of chosen) {
        if (a === 'rotate') p.rotate = ((p.rotate || 0) + 90) % 360; else p.split = !allSplit;
        await db.updatePage(p);
      }
      render();
      queue.kick();
      toast(a === 'rotate' ? 'Giradas 90°' : (allSplit ? 'Uma página por foto' : 'Cada foto vira duas páginas'));
    }
  };

  $('#back').onclick = () => go('#/');
  $('#gear').onclick = async () => { const a = await settingsSheet(session); if (a === 'save') render(); };
  $('#toCam').onclick = () => go(`#/s/${session.id}/cam`);
  $('#toPdf').onclick = () => go(`#/s/${session.id}/export`);

  cleanup = () => { off(); io.disconnect(); for (const u of urls.values()) URL.revokeObjectURL(u); };
}

// Ajuste manual do corte, como no Drive: os 4 cantos da página sobre a
// foto original, com lupa para acertar a ponta exata.
async function cropEditor(session, page) {
  const raw = await db.getBlob('raw:' + page.id);
  if (!raw) { toast('Foto não encontrada'); return false; }
  const full = () => [[0, 0], [1, 0], [1, 1], [0, 1]];
  let quad = Array.isArray(page.quad) ? page.quad.map((p) => [...p]) : null;
  if (!quad && page.quad === undefined) {
    try { quad = (await withTimeout(proc.call({ type: 'detect', raw }), 20000)).quad; } catch (e) { quad = null; }
  }
  quad ||= full();
  const url = URL.createObjectURL(raw);
  return new Promise((resolve) => {
    const m = document.createElement('div');
    m.className = 'modal editor';
    m.innerHTML = `
      <div class="ed">
        <div class="ed-top"><b>Ajustar corte</b><span class="muted small">Arraste cada círculo até a ponta da página.</span></div>
        <div class="ed-stage" id="edStage">
          <img id="edImg" alt="" draggable="false">
          <svg id="edSvg" viewBox="0 0 1 1" preserveAspectRatio="none"><polygon id="edPoly" vector-effect="non-scaling-stroke"/></svg>
          ${[0, 1, 2, 3].map((i) => `<div class="ed-h" data-i="${i}"></div>`).join('')}
          <div class="ed-loupe" id="edLoupe" hidden></div>
        </div>
        <div class="ed-tools"><button class="btn" data-a="full">Foto inteira</button><button class="btn" data-a="auto">Detectar de novo</button></div>
        <div class="row ed-bottom"><button class="btn" data-a="cancel">Cancelar</button><button class="btn primary" data-a="save">Salvar corte</button></div>
      </div>`;
    document.body.appendChild(m);
    const stageEl = $('#edStage', m), img = $('#edImg', m), svgEl = $('#edSvg', m), polyEl = $('#edPoly', m), loupe = $('#edLoupe', m);
    const handles = $$('.ed-h', m);
    let box = null; // área da foto na tela
    const close = (v) => { window.removeEventListener('resize', layout); m.remove(); URL.revokeObjectURL(url); resolve(v); };
    m._close = () => close(false);

    function layout() {
      if (!img.naturalWidth) return;
      const sw = stageEl.clientWidth, sh = stageEl.clientHeight;
      const k = Math.min(sw / img.naturalWidth, sh / img.naturalHeight);
      const w = img.naturalWidth * k, h = img.naturalHeight * k;
      box = { x: (sw - w) / 2, y: (sh - h) / 2, w, h };
      for (const el of [img, svgEl]) Object.assign(el.style, { left: box.x + 'px', top: box.y + 'px', width: w + 'px', height: h + 'px' });
      loupe.style.backgroundImage = `url("${url}")`;
      loupe.style.backgroundSize = `${w * 3}px ${h * 3}px`;
      draw();
    }
    function draw() {
      if (!box) return;
      polyEl.setAttribute('points', quad.map(([x, y]) => `${x},${y}`).join(' '));
      handles.forEach((hd, i) => { hd.style.left = box.x + quad[i][0] * box.w + 'px'; hd.style.top = box.y + quad[i][1] * box.h + 'px'; });
    }
    const convex = (q) => {
      let sign = 0;
      for (let i = 0; i < 4; i++) {
        const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4];
        const z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
        if (Math.abs(z) < 1e-6) return false;
        if (!sign) sign = Math.sign(z); else if (Math.sign(z) !== sign) return false;
      }
      return true;
    };
    function showLoupe(i) {
      const px = quad[i][0] * box.w, py = quad[i][1] * box.h;
      let lx = box.x + px, ly = box.y + py - 110;
      if (ly < 70) ly = box.y + py + 110; // perto do topo: lupa embaixo do dedo
      loupe.style.left = lx + 'px'; loupe.style.top = ly + 'px';
      loupe.style.backgroundPosition = `${70 - px * 3}px ${70 - py * 3}px`;
      loupe.hidden = false;
    }

    // Arrastar: o canto anda junto com o dedo (sem pular para baixo dele).
    handles.forEach((hd) => {
      hd.addEventListener('pointerdown', (e) => {
        if (!box) return;
        e.preventDefault();
        const i = +hd.dataset.i;
        const sx = e.clientX, sy = e.clientY, start = [...quad[i]];
        hd.setPointerCapture(e.pointerId);
        hd.classList.add('on');
        showLoupe(i);
        const move = (ev) => {
          const nx = Math.min(1, Math.max(0, start[0] + (ev.clientX - sx) / box.w));
          const ny = Math.min(1, Math.max(0, start[1] + (ev.clientY - sy) / box.h));
          const q = quad.map((p) => [...p]);
          q[i] = [nx, ny];
          if (convex(q)) { quad = q; draw(); showLoupe(i); }
        };
        const up = () => {
          hd.classList.remove('on');
          loupe.hidden = true;
          hd.removeEventListener('pointermove', move);
          hd.removeEventListener('pointerup', up);
          hd.removeEventListener('pointercancel', up);
        };
        hd.addEventListener('pointermove', move);
        hd.addEventListener('pointerup', up);
        hd.addEventListener('pointercancel', up);
      });
    });

    m.addEventListener('click', async (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (!a) return;
      if (a === 'cancel') close(false);
      else if (a === 'full') { quad = full(); draw(); }
      else if (a === 'auto') {
        toast('Procurando a página…', 1500);
        try {
          const r = await withTimeout(proc.call({ type: 'detect', raw }), 20000);
          if (r.quad) { quad = r.quad; draw(); } else toast('Não achei a página. Ajuste os cantos à mão.', 3000);
        } catch (err) { toast('Não consegui detectar agora.'); }
      } else if (a === 'save') {
        const isFull = quad.every((p, i) => Math.abs(p[0] - full()[i][0]) < 0.003 && Math.abs(p[1] - full()[i][1]) < 0.003);
        if (isFull) { page.quad = null; delete page.quadManual; }
        else { page.quad = quad.map(([x, y]) => [+x.toFixed(4), +y.toFixed(4)]); page.quadManual = true; }
        await db.updatePage(page);
        toast('Corte salvo. Tratando a página…');
        close(true);
      }
    });
    window.addEventListener('resize', layout);
    img.onload = layout;
    img.src = url;
  });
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
