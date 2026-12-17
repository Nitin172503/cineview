// Minimal service worker: no offline caching (this app is data-driven and a
// stale cached response would show wrong seat availability or booking
// state), but a registered SW is what makes the site installable as a PWA on
// Chromium browsers. It just passes every request straight to the network.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // No-op: let the browser handle the request normally.
});
