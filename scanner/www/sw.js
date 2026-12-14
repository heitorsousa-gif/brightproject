// Service worker: guarda o app no aparelho para funcionar sem internet.
// Ao publicar mudanças, aumente VERSION para os celulares baixarem a nova versão.
const VERSION = 'v3';
const CACHE = 'scanner-' + VERSION;
const FILES = [
  './', 'index.html', 'styles.css', 'app.js', 'db.js', 'pdf.js', 'worker.js', 'pagenet.js', 'pagenet.bin', 'orinet.js', 'orinet.bin',
  'vendor/opencv.js', 'vendor/capacitor.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('scanner-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
      }
      return res;
    }).catch(() => caches.match('index.html'))),
  );
});
