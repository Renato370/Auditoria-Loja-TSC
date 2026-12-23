/* Service worker: guarda o app no aparelho para abrir sem internet.
   O app abre SEMPRE da cópia guardada (na hora, com ou sem internet, com sinal bom ou ruim).
   A cópia é atualizada em segundo plano quando há internet; versão nova chega pelo aviso "Nova versão". */
const CACHE = 'auditoria-loja-v1.8.0';
const SHELL = ['./', 'index.html', 'app.js', 'config.js', 'app.webmanifest', 'icons/loja-192.png', 'icons/loja-512.png', 'icons/loja-maskable-512.png', 'icons/shopping-logo.png', 'icons/loja-apple-180.png', 'icons/rel-auditec.png', 'icons/rel-shopping.png'];
const FONTES = 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700;800&display=swap';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => {
    // opcionais: não travam a instalação
    c.add('xlsx.full.min.js').catch(() => {});
    fetch(FONTES, { mode: 'no-cors' }).then(r => c.put(FONTES, r)).catch(() => {});
    return c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })));
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  // só apaga a cópia antiga depois que a nova está completa (a instalação só termina com tudo guardado)
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

/* Resposta boa para guardar: completa, do próprio endereço pedido (não a página de login de um Wi-Fi de shopping) */
function guardavel(req, res) {
  if (!res) return false;
  if (res.type === 'opaque') return true;                 // fontes do Google
  return res.ok && res.status === 200 && !res.redirected && res.type !== 'opaqueredirect';
}
function comLimite(p, ms) {
  return new Promise(resolve => { const t = setTimeout(() => resolve(null), ms); p.then(r => { clearTimeout(t); resolve(r); }, () => { clearTimeout(t); resolve(null); }); });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;                       // chamadas à planilha (POST) vão direto
  const url = new URL(req.url);
  if (url.hostname.endsWith('script.google.com') || url.hostname.endsWith('googleusercontent.com')) return;
  if (url.pathname.endsWith('version.json')) return;      // sempre da rede
  const externo = ['fonts.googleapis.com', 'fonts.gstatic.com'].includes(url.hostname);
  if (url.origin !== location.origin && !externo) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    let guardado = await cache.match(req, { ignoreSearch: !externo });
    if (!guardado && req.mode === 'navigate') guardado = (await cache.match('index.html')) || (await cache.match('./'));
    const rede = fetch(req, url.origin === location.origin ? { cache: 'no-cache' } : undefined).then(res => {
      if (guardavel(req, res)) { const copia = res.clone(); cache.put(req, copia).catch(() => {}); }
      return res;
    });
    if (guardado) { rede.catch(() => {}); return guardado; }     // abre na hora; a rede só atualiza a cópia
    // primeira vez (nada guardado): espera a rede, mas fonte nunca trava a abertura
    if (externo) return (await comLimite(rede, 3000)) || new Response('', { status: 200, headers: { 'Content-Type': url.hostname === 'fonts.googleapis.com' ? 'text/css' : 'font/woff2' } });
    return rede.catch(() => Response.error());
  })());
});
