// Armazenamento local (IndexedDB). Cada foto é gravada com durabilidade
// "strict" antes de o contador avançar: se a tela bloquear ou o app fechar,
// o que já foi contado está salvo no aparelho.

const DB_NAME = 'scanner-livros';
const DB_VERSION = 1;
let dbp = null;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore('sessions', { keyPath: 'id' });
      const pages = db.createObjectStore('pages', { keyPath: 'id' });
      pages.createIndex('bySession', 'sessionId');
      db.createObjectStore('blobs');
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => { db.close(); dbp = null; };
      resolve(db);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Banco de dados bloqueado por outra aba aberta.'));
  });
  return dbp;
}

function done(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Transação cancelada'));
  });
}

const reqP = (r) => new Promise((resolve, reject) => {
  r.onsuccess = () => resolve(r.result);
  r.onerror = () => reject(r.error);
});

async function tx(stores, mode = 'readonly') {
  const db = await open();
  return mode === 'readwrite'
    ? db.transaction(stores, mode, { durability: 'strict' })
    : db.transaction(stores, mode);
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const DEFAULT_SETTINGS = {
  filter: 'color',       // color | doc | bw | original
  crop: true,
  split: false,          // página dupla
  quality: 'normal',     // leve | normal | alta
  rotate: 0,
  autoMode: 'manual',    // manual | stable | interval
  interval: 4,
  sound: true,
  hires: true,
  partMB: 45,
};

/* --------------------------------------------------------------- sessões */

export async function listSessions() {
  const t = await tx(['sessions']);
  const all = await reqP(t.objectStore('sessions').getAll());
  return all.sort((a, b) => b.updated - a.updated);
}

export async function getSession(id) {
  const t = await tx(['sessions']);
  const s = await reqP(t.objectStore('sessions').get(id));
  if (s) s.settings = { ...DEFAULT_SETTINGS, ...s.settings };
  return s;
}

export async function createSession(name) {
  const s = { id: uid(), name, created: Date.now(), updated: Date.now(), count: 0, settings: { ...DEFAULT_SETTINGS } };
  const t = await tx(['sessions'], 'readwrite');
  t.objectStore('sessions').put(s);
  await done(t);
  return s;
}

export async function saveSession(s) {
  const t = await tx(['sessions'], 'readwrite');
  s.updated = Date.now();
  t.objectStore('sessions').put(s);
  await done(t);
}

export async function deleteSession(id) {
  const pages = await listPages(id);
  const t = await tx(['sessions', 'pages', 'blobs'], 'readwrite');
  const bs = t.objectStore('blobs');
  for (const p of pages) {
    t.objectStore('pages').delete(p.id);
    for (const k of blobKeys(p.id)) bs.delete(k);
  }
  t.objectStore('sessions').delete(id);
  await done(t);
}

/* ---------------------------------------------------------------- páginas */

const blobKeys = (id) => ['raw:' + id, 'ref:' + id, 'thumb:' + id, 'p0:' + id, 'p1:' + id];

export async function listPages(sessionId) {
  const t = await tx(['pages']);
  const all = await reqP(t.objectStore('pages').index('bySession').getAll(sessionId));
  return all.sort((a, b) => a.order - b.order);
}

export async function getPage(id) {
  const t = await tx(['pages']);
  return reqP(t.objectStore('pages').get(id));
}

export async function getBlob(key) {
  const t = await tx(['blobs']);
  return reqP(t.objectStore('blobs').get(key));
}

// Grava a foto bruta + miniatura da pré-visualização numa única transação.
// quad: contorno da página (0 a 1) que estava na tela na hora da foto;
// null = foto inteira; undefined = descobrir sozinho (fotos antigas).
export async function addPage(session, { raw, ref, order, split, quad, src }) {
  const id = uid();
  const page = {
    id, sessionId: session.id, order, created: Date.now(),
    split: !!split, rotate: 0, procKey: null, parts: [], rawSize: raw.size,
  };
  if (quad !== undefined) page.quad = quad;
  if (src) page.src = src;
  const t = await tx(['pages', 'blobs', 'sessions'], 'readwrite');
  t.objectStore('blobs').put(raw, 'raw:' + id);
  if (ref) t.objectStore('blobs').put(ref, 'ref:' + id);
  t.objectStore('pages').put(page);
  session.updated = Date.now();
  t.objectStore('sessions').put(session);
  await done(t);
  return page;
}

// Refazer: troca a foto de uma página existente.
export async function replaceRaw(page, { raw, ref, split, quad, src }) {
  const t = await tx(['pages', 'blobs'], 'readwrite');
  const bs = t.objectStore('blobs');
  bs.put(raw, 'raw:' + page.id);
  if (ref) bs.put(ref, 'ref:' + page.id); else bs.delete('ref:' + page.id);
  bs.delete('thumb:' + page.id); bs.delete('p0:' + page.id); bs.delete('p1:' + page.id);
  page.procKey = null; page.parts = []; page.rawSize = raw.size; page.split = !!split; page.rotate = 0;
  page.created = Date.now();
  delete page.quad; delete page.quadManual; delete page.src;
  if (quad !== undefined) page.quad = quad;
  if (src) page.src = src;
  t.objectStore('pages').put(page);
  await done(t);
  return page;
}

export async function updatePage(page) {
  const t = await tx(['pages'], 'readwrite');
  t.objectStore('pages').put(page);
  await done(t);
}

export async function saveProcessed(page, { parts, thumb, master, key }) {
  const t = await tx(['pages', 'blobs'], 'readwrite');
  const pages = t.objectStore('pages');
  const current = await reqP(pages.get(page.id));
  // A página pode ter sido apagada ou refeita enquanto processava.
  if (!current || current.created !== page.created) { t.abort(); return false; }
  const bs = t.objectStore('blobs');
  if (master) { bs.put(master, 'raw:' + page.id); current.rawSize = master.size; }
  bs.put(thumb, 'thumb:' + page.id);
  bs.delete('p1:' + page.id);
  parts.forEach((p, i) => bs.put(p.blob, 'p' + i + ':' + page.id));
  current.parts = parts.map((p) => ({ w: p.w, h: p.h, size: p.blob.size }));
  current.procKey = key;
  pages.put(current);
  await done(t).catch(() => {});
  Object.assign(page, current);
  return true;
}

export async function deletePage(page) {
  const t = await tx(['pages', 'blobs'], 'readwrite');
  t.objectStore('pages').delete(page.id);
  for (const k of blobKeys(page.id)) t.objectStore('blobs').delete(k);
  await done(t);
}

export async function setOrders(pages) {
  const t = await tx(['pages'], 'readwrite');
  for (const p of pages) t.objectStore('pages').put(p);
  await done(t);
}

export async function storageInfo() {
  let persisted = false, usage = 0, quota = 0;
  try { persisted = await navigator.storage?.persisted?.(); } catch (e) { /* */ }
  try { ({ usage, quota } = await navigator.storage.estimate()); } catch (e) { /* */ }
  return { persisted, usage, quota };
}

export async function requestPersist() {
  try { return await navigator.storage?.persist?.(); } catch (e) { return false; }
}
