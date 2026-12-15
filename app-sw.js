/* Service worker untuk "Pasang App" sahaja.
   Hanya halaman (HTML) diambil terus dari internet supaya sentiasa terbaru.
   Gambar, font dan fail lain diurus biasa oleh pelayar (boleh guna cache = laju). */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", e => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).catch(() => fetch(e.request)));
});
