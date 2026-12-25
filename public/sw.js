// Keeps the app's own files on the phone so it opens at once, and still opens
// with no signal. Only this site's files are kept: every request to Google
// (maps, routes, places, Street View) goes straight to the network as before.

const CACHE = "route-planner-shell-v3";
const HOME = self.registration.scope;

const ours = (url) => url.origin === self.location.origin && url.href !== HOME;

/**
 * Everything the app needs to open with nothing to load it from: the page, the
 * script, style and icon files it names, the home-screen icons the manifest
 * names, and the fonts the stylesheet names.
 */
async function saveShell(cache) {
  const page = await fetch(HOME, { cache: "reload" });
  if (!page.ok) return;
  const html = await page.clone().text();
  await cache.put(HOME, page);
  const files = [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
    .map((m) => new URL(m[1], HOME))
    .filter(ours);

  const more = [];
  for (const url of files) {
    try {
      const res = await fetch(url.href, { cache: "reload" });
      if (!res.ok) continue;
      if (url.pathname.endsWith(".css")) {
        const css = await res.clone().text();
        for (const m of css.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
          if (!m[1].startsWith("data:")) more.push(new URL(m[1], url));
        }
      } else if (url.pathname.endsWith(".webmanifest")) {
        const manifest = await res.clone().json();
        for (const icon of manifest.icons ?? []) more.push(new URL(icon.src, url));
      }
      await cache.put(url.href, res);
    } catch {
      /* one missing file should not stop the rest being kept */
    }
  }
  await Promise.all(
    more.filter(ours).map((url) => cache.add(url.href).catch(() => undefined)),
  );
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(saveShell));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name !== CACHE) await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  // The page itself and the manifest: the network's copy when there is one, so
  // updates arrive; the saved copy when there is no connection.
  const page = request.mode === "navigate";
  if (page || url.pathname.endsWith(".webmanifest")) {
    const key = page ? HOME : request;
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        try {
          const fresh = await fetch(request);
          if (fresh.ok) await cache.put(key, fresh.clone());
          return fresh;
        } catch {
          return (await cache.match(key)) ?? Response.error();
        }
      })(),
    );
    return;
  }

  // Scripts, styles, fonts and icons: built files carry a fingerprint in their
  // name, so a saved copy never goes stale. Anything else is refreshed behind.
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const saved = await cache.match(request);
      const fetched = fetch(request)
        .then((fresh) => {
          if (fresh.ok) cache.put(request, fresh.clone());
          return fresh;
        })
        .catch(() => saved ?? Response.error());
      return saved ?? fetched;
    })(),
  );
});
