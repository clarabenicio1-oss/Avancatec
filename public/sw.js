// Service worker mínimo: torna o site instalável sem guardar páginas ou dados em cache
// (evita o problema de usuários verem versões antigas depois de uma atualização).
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))).then(() => self.clients.claim())
))
self.addEventListener('fetch', () => { /* rede direto, sem cache */ })
