self.addEventListener("install", (e) => {
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : {};
  const title = data.title || "NoxCool";
  const options = {
    body: data.body || "Новое сообщение или звонок",
    icon: "https://cdn-icons-png.flaticon.com/512/1041/1041916.png",
    badge: "https://cdn-icons-png.flaticon.com/512/1041/1041916.png",
    vibrate: [200, 100, 200, 100, 400],
    tag: data.tag || "noxcool-msg",
    renotify: true
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientsList) => {
      for (const client of clientsList) {
        if ("focus" in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow("./");
    })
  );
});
