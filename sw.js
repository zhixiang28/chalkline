// Chalkline service worker: makes the app installable and lets the shell load offline.
const CACHE = "chalkline-v29";
const SHELL = ["./", "./index.html", "./chalkline.bundle.js", "./offline-store.js", "./beta.js", "./videobeta.js", "./videotrack.js", "./mp4-muxer.js", "./holds.js", "./stickman.js", "./technique.js", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  // versioned libraries and the movement-tracker model: safe to keep, so they work offline after the first use
  const isLib = url.hostname === "esm.sh" || (url.hostname === "cdn.jsdelivr.net" && url.pathname.startsWith("/npm/@mediapipe/")) || (url.hostname === "storage.googleapis.com" && url.pathname.startsWith("/mediapipe-models/"));
  if (!sameOrigin && !isLib) return; // never touch Supabase / API traffic

  if (isLib) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      }))
    );
    return;
  }
  // app files: network first so updates ship immediately, cache as offline fallback
  e.respondWith(
    fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then((hit) => hit || caches.match("./index.html")))
  );
});

// tapping a system notification brings the app to the front
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => (cs.length ? cs[0].focus() : self.clients.openWindow("./"))));
});
