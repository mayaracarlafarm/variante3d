/* Variante 3D — service worker
   Guarda o app em cache para abrir sem internet (na loja, na rua).
   Estrategia: cache-first para o proprio app, com atualizacao em segundo plano. */
var CACHE = 'variante3d-v3';
var FILES = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-180.png',
  './maskable-192.png',
  './maskable-512.png'
];

self.addEventListener('install', function(e){
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then(function(c){
      return Promise.all(FILES.map(function(f){
        return c.add(f).catch(function(){});
      }));
    })
  );
});

self.addEventListener('activate', function(e){
  e.waitUntil(
    caches.keys().then(function(keys){
      return Promise.all(keys.map(function(k){
        if (k !== CACHE) return caches.delete(k);
      }));
    }).then(function(){ return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function(e){
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(function(hit){
      var rede = fetch(e.request).then(function(res){
        if (res && res.status === 200 && res.type === 'basic') {
          var copia = res.clone();
          caches.open(CACHE).then(function(c){ c.put(e.request, copia); });
        }
        return res;
      }).catch(function(){ return hit; });
      return hit || rede;
    })
  );
});
