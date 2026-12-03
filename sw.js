const CACHE_NAME = "cook-to-do-v2-design-16";

const FILES = [
    "./",
    "./index.html",
    "./style.css?v=2.0.15",
    "./app.js?v=2.0.15",
    "./archive-banner.webp",
    "./archive-paper.webp",
    "./cafe-leaves.webp",
    "./curry.webp",
    "./ribs.webp",
    "./manifest.json",
    "./logo.png",
    "./icon-192.png",
    "./icon-512.png"
];

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(FILES))
    );
    self.skipWaiting();
});

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys().then(keys =>
            Promise.all(
                keys.filter(key =>
                    key.startsWith("cook-to-do-") &&
                    key !== CACHE_NAME
                ).map(key => caches.delete(key))
            )
        )
    );
    self.clients.claim();
});

self.addEventListener("fetch", event => {
    if (event.request.method !== "GET") return;

    event.respondWith(
        fetch(event.request, {cache: "no-cache"}).catch(() =>
            caches.match(event.request)
        )
    );
});// プッシュ通知の受信
self.addEventListener("push", event => {
    let data = {};

    if (event.data) {
        try {
            data = event.data.json() || {};
        } catch {
            data = { body: event.data.text() };
        }
    }

    const title = data.title || "COOK TO DO";

    const options = {
        body: data.body || "調理予定時刻になりました。",
        icon: "./icon-192.png",
        badge: "./icon-192.png",
        tag: data.id || "cook-to-do-alarm",
        renotify: true
    };

    event.waitUntil(
        self.registration.showNotification(title, options)
    );
});

// 通知をクリックしたときにアプリを開く
self.addEventListener("notificationclick", event => {
    event.notification.close();

    const url = new URL(
        "./index.html",
        self.registration.scope
    ).href;

    event.waitUntil(
        self.clients.matchAll({
            type: "window",
            includeUncontrolled: true
        }).then(async clients => {
            for (const client of clients) {
                if (client.url.startsWith(self.registration.scope)) {
                    return client.focus();
                }
            }

            return self.clients.openWindow(url);
        })
    );
});