// Precaches the whole app so the host screen opens offline. The relay and config.json always go to the network.
const cacheName = 'bad-plan-__VERSION__';
const files = '__FILES__';

self.addEventListener('install',event => {
  // Fetch past the browser's HTTP cache, so the saved copy is exactly this build.
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files.map(f => new Request(f,{cache:'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate',event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('bad-plan-') && k !== cacheName).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch',event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin || url.pathname.endsWith('/config.json')) return;
  const scope = new URL(self.registration.scope);
  // Every page is the same app. The #fragment picks the screen, so any navigation can use the cached index.
  const key = event.request.mode === 'navigate' ? scope.href : event.request;
  event.respondWith(caches.open(cacheName).then(cache => cache.match(key)).then(hit => hit || fetch(event.request)));
});
