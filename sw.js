const CACHE_NAME = "noxcool-cache-v1";
const DEFAULT_ICON = "https://cdn-icons-png.flaticon.com/512/1041/1041916.png";

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    Promise.all([
      caches.keys().then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      ),
      self.clients.claim()
    ])
  );
});

self.addEventListener("push", (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch (_) {
      payload = { body: event.data.text() };
    }
  }

  const title = payload.title || "Новое сообщение";
  const body = payload.body || "Вам пришло новое сообщение";
  const url = payload.url || "/";
  const chatId = payload.chatId ? String(payload.chatId) : "default";
  const tag = payload.tag || `chat-${chatId}`;
  const icon = payload.icon || DEFAULT_ICON;
  const badgeCount = typeof payload.badgeCount === "number" ? payload.badgeCount : null;

  const task = (async () => {
    const windowClients = await self.clients.matchAll({
      type: "window",
      includeUncontrolled: true
    });

    // Сообщаем открытым вкладкам/окнам приложения о входящем сообщении
    for (const client of windowClients) {
      client.postMessage({
        type: "PUSH_MESSAGE",
        payload: { title, body, url, chatId, tag }
      });
    }

    // Если приложение сейчас открыто и в фокусе — можно не дублировать баннер или показывать тихо
    const hasFocusedClient = windowClients.some(
      (c) => c.focused && c.visibilityState === "visible"
    );

    if (badgeCount !== null && "setAppBadge" in self.navigator) {
      try {
        if (badgeCount > 0) {
          await self.navigator.setAppBadge(badgeCount);
        } else {
          await self.navigator.clearAppBadge();
        }
      } catch (_) {}
    }

    // На iOS Web Push всегда должен вызывать showNotification при событии push,
    // иначе система может отозвать разрешение на уведомления
    if (!hasFocusedClient || payload.forceNotify !== false) {
      await self.registration.showNotification(title, {
        body,
        icon,
        badge: icon,
        tag,
        renotify: true,
        data: { url, chatId }
      });
    }
  })();

  event.waitUntil(task);
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const data = event.notification.data || {};
  const targetUrl = data.url || "/";

  const task = (async () => {
    if ("clearAppBadge" in self.navigator) {
      try {
        await self.navigator.clearAppBadge();
      } catch (_) {}
    }

    const windowClients = await self.clients.matchAll({
      type: "window",
      includeUncontrolled: true
    });

    for (const client of windowClients) {
      if ("focus" in client) {
        await client.focus();
        client.postMessage({
          type: "NOTIFICATION_CLICK",
          payload: { url: targetUrl, chatId: data.chatId || null }
        });
        if ("navigate" in client && client.url !== new URL(targetUrl, self.location.origin).href) {
          try {
            await client.navigate(targetUrl);
          } catch (_) {}
        }
        return;
      }
    }

    if (self.clients.openWindow) {
      await self.clients.openWindow(targetUrl);
    }
  })();

  event.waitUntil(task);
});
