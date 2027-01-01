// Keeps the game on the phone. The build fills in the list of files and a mark that changes with them.
const FILES = /*FILES*/[], BOX = 'grand-prix-/*MARK*/', VOICES = 'grand-prix-voices';
self.addEventListener('install', e => e.waitUntil(caches.open(BOX).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('grand-prix-') && n !== BOX && n !== VOICES).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return;
  // the page itself: newest first, the kept one without a connection
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).catch(() => caches.match('./', { ignoreSearch: true }))); return; }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(r => { if (r.ok && u.pathname.includes('/voice/')) { const copy = r.clone(); caches.open(VOICES).then(c => c.put(e.request, copy)).catch(() => {}); } return r; })));
});
