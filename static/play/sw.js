/* Daycrest Play service worker: offline shell + push notifications (payload-less pushes; the message is fetched from the backend). */
const V = 'dcp-v10';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'config.js', 'chess-engine.js', 'chess-pieces.js', 'chess-worker.js', 'daily.js', 'trivia.js', 'boards.js', 'kids.js', 'social.js', 'family.js', 'banks/trivia.json', 'banks/groups.json', 'banks/honeycomb.json', 'banks/chesspuzzles.json', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'words.txt'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== 'dcp-cfg').map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.includes('/data/')) {   // daily puzzles: network first
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
    return;
  }
  if (u.pathname.endsWith('words.txt') || u.pathname.includes('/icons/')) {   // big/static: cache first
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r; })));
    return;
  }
  // app shell: network first (always fresh after an update), cache when offline
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
async function cfg() { try { const c = await caches.open('dcp-cfg'); const r = await c.match('cfg.json'); return r ? r.json() : {}; } catch (e) { return {}; } }
self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let msg = { title: 'Daycrest Play', body: 'Today\'s puzzles are ready.', url: './' };
    try { if (e.data) { const j = e.data.json(); msg = { ...msg, ...j }; } } catch (x) {}
    if (!e.data) { try { const c = await cfg(); if (c.backend) { const r = await fetch(c.backend, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(c.t ? { a: 'inbox', t: c.t } : { a: 'inbox', code: c.code, p: c.p }) }); const j = await r.json(); if (j && j.body) msg = { ...msg, ...j }; } } catch (x) {} }
    await self.registration.showNotification(msg.title, { body: msg.body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: msg.tag || 'dcp', data: { url: msg.url || './' } });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const url = new URL(e.notification.data && e.notification.data.url || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => { for (const w of ws) if (w.url.startsWith(self.registration.scope)) { w.navigate(url); return w.focus(); } return self.clients.openWindow(url); }));
});
