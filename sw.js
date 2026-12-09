// Service worker : l'appli marche hors ligne et prend la dernière version quand le réseau est là.
const CACHE = 'cailloux-v13';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './anton.woff2', './fb-app.js', './fb-auth.js', './fb-firestore.js', './fb-messaging.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('cailloux-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Réseau d'abord (toujours la dernière version), cache si hors ligne. Seulement nos propres fichiers.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', self.registration.scope).pathname)) return;
  // no-cache : on redemande toujours au serveur s'il y a plus récent (sinon GitHub Pages garde l'ancienne version 10 min)
  e.respondWith(fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(r => {
    if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: false }).then(r => r || caches.match('./index.html'))));
});

// Notifications (envoyées par le script Google quand un paiement Apple Pay arrive)
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  const p = Object.assign({}, d.notification || {}, d.data || {}, d.title ? d : {});
  e.waitUntil(self.registration.showNotification(p.title || 'Cailloux', {
    body: p.body || '', icon: './icon-192.png', badge: './icon-192.png', tag: p.tag || undefined, data: { url: p.url || './' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if ('focus' in c) { c.postMessage({ inbox: url.includes('#inbox') }); return c.focus(); }
    return clients.openWindow(url);
  }));
});
