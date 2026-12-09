// Service worker: deja la app disponible sin conexión y muestra las notificaciones.
const VERSION = "nd-v5";
const SHELL = ["./", "index.html", "styles.css", "app.js", "config.js", "manifest.webmanifest", "icons/icon-192.png",
  "vendor/supabase.js", "js/core.js", "js/kinds.js", "js/pet.js", "js/hoy.js", "js/mimos.js", "js/super.js", "js/gastos.js", "js/mas.js"];

self.addEventListener("install", (e) => {
  // Si algún archivo no se puede guardar, igual se instala (antes se quedaba con la versión vieja).
  e.waitUntil(caches.open(VERSION).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Archivos propios: red primero (para recibir actualizaciones), pero si la red tarda más de 3 s
// se usa la copia guardada (antes, con mala señal, la app se quedaba en blanco esperando).
const fromCache = (req) => caches.match(req, { ignoreSearch: true })
  .then((r) => r || (req.mode === "navigate" ? caches.match("index.html").then((x) => x || caches.match("./")) : undefined));

// Cuando la red ya demostró ser lenta, los demás archivos salen directo de la copia por unos segundos.
let slowUntil = 0;

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  const net = fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  e.respondWith(new Promise((resolve) => {
    let done = false;
    const finish = (r) => { if (!done && r) { done = true; resolve(r); } };
    // Si pasan 3 s, usa la copia guardada (si existe); la red sigue y actualiza la copia para la próxima.
    const t = setTimeout(() => { slowUntil = Date.now() + 15000; fromCache(e.request).then(finish); }, Date.now() < slowUntil ? 0 : 3000);
    net.then((r) => { clearTimeout(t); finish(r); })
      .catch(() => { clearTimeout(t); fromCache(e.request).then((r) => finish(r || Response.error())); });
  }));
});

self.addEventListener("push", (e) => {
  let msg = { title: "Nuestro Día", body: "" };
  try { msg = { ...msg, ...e.data.json() }; } catch { /* texto plano */ }
  e.waitUntil(
    self.registration.showNotification(msg.title, {
      body: msg.body,
      tag: msg.tag,
      renotify: !!msg.tag,
      icon: "icons/icon-192.png",
      badge: "icons/icon-192.png",
      data: { url: msg.url || "./" },
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = e.notification.data?.url || "./";
  const tab = (url.split("#")[1] || "").trim();
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) if ("focus" in c) { if (tab) c.postMessage({ tab }); return c.focus(); }
      return self.clients.openWindow(url);
    }),
  );
});
