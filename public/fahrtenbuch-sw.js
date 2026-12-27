// Macht nur /fahrtenbuch offline nutzbar. Der Marktplatz behält /sw.js.
const CACHE = "fahrtenbuch-v1";
const PAGE = "/fahrtenbuch";

async function storePage(response) {
  const cache = await caches.open(CACHE);
  const html = await response.clone().text();
  const assets = [...new Set(html.match(/\/_next\/static\/[^"'\\\s)]+/g) || [])];
  // Erst alle Bausteine, dann die Seite: sonst läge offline eine kaputte Fassung bereit.
  await Promise.all(
    assets.map(async (url) => {
      if (!(await cache.match(url))) await cache.add(url);
    })
  );
  await cache.put(PAGE, response);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    fetch(PAGE, { cache: "reload" })
      .then((r) => {
        if (!r.ok) throw new Error("Seite nicht erreichbar");
        return storePage(r);
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;

  if (request.mode === "navigate" && url.pathname === PAGE) {
    const network = fetch(request);
    event.waitUntil(
      network.then((r) => (r.ok ? storePage(r.clone()) : undefined)).catch(() => undefined)
    );
    // Schlechtes Netz: nach 4 Sekunden die gespeicherte Seite zeigen.
    const slow = new Promise((resolve) => setTimeout(resolve, 4000));
    event.respondWith(
      Promise.race([network.catch(() => undefined), slow]).then(
        async (r) => r || (await caches.match(PAGE)) || network
      )
    );
    return;
  }

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(caches.match(request).then((hit) => hit || fetch(request)));
  }
});
