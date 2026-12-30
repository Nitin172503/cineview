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

// Real Web Push: the server sends a JSON { title, body, url } payload (see
// src/lib/push.ts), and this shows it as an OS-level notification even if
// CineView isn't open in a tab.
self.addEventListener("push", (event) => {
  let data = { title: "CineView", body: "" };
  try {
    if (event.data) data = { ...data, ...event.data.json() };
  } catch {
    // Ignore a malformed payload rather than throwing inside the handler.
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      data: { url: data.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes(url) && "focus" in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
    }),
  );
});
