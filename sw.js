/* Service worker lama dimatikan: padam semua cache dan nyahdaftar diri.
   Fail ini dikekalkan supaya pelayar yang pernah pasang versi lama dibersihkan. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) await caches.delete(k);
    await self.registration.unregister();
    for (const c of await self.clients.matchAll({ type: "window" })) c.navigate(c.url);
  })());
});
