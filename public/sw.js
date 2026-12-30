const CACHE = "menetekel-v23";
const PRECACHE = ["/", "/dashboard", "/tenants", "/collect", "/cumulative", "/reports", "/outlook", "/water", "/repairs", "/ask", "/settings", "/login", "/tex/paper.webp", "/tex/leather.webp", "/tex/brushed.webp", "/tex/stone.webp", "/tex/linen.webp", "/plate/bolt-1.svg", "/plate/corner-1.svg", "/plate/corner-2.svg", "/plate/corner-3.svg", "/plate/corner-4.svg", "/plate/corner-5.svg", "/plate/corner-6.svg", "/plate/corner-7.svg", "/plate/corner-8.svg", "/plate/grid-1.svg", "/plate/grid-2.svg", "/plate/grid-3.svg", "/plate/rule-1.svg", "/plate/trace-1.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // never cache API calls
  if (url.pathname === "/t") return; // tenants' private pages are never kept on the phone

  // Network-first for page navigations (fresh app after deploys, cached when offline)
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(request, copy));
          return res;
        })
        .catch(() =>
          caches.match(request).then((hit) => hit || caches.match("/"))
        )
    );
    return;
  }

  // Cache-first for static assets (JS/CSS/icons)
  event.respondWith(
    caches.match(request).then(
      (hit) =>
        hit ||
        fetch(request).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(request, copy));
          }
          return res;
        })
    )
  );
});

// Alerts: money arriving, repairs reported.
self.addEventListener("push", (event) => {
  let m = {};
  try { m = event.data ? event.data.json() : {}; } catch { /* show a plain alert */ }
  event.waitUntil(self.registration.showNotification(m.title || "Menetekel RentTrack", { body: m.body || "", icon: "/icon-192.png", badge: "/icon-192.png", data: { url: typeof m.url === "string" && m.url.startsWith("/") ? m.url : "/dashboard" } }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/dashboard", self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    const open = list.find((c) => new URL(c.url).origin === self.location.origin && !new URL(c.url).pathname.startsWith("/t"));
    return open ? open.focus().then((c) => c.navigate(url)) : self.clients.openWindow(url);
  }));
});
