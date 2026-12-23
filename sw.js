/* 安心成分 — Service Worker
 * App 本體先存起來（離線也能開、能用打字檢查）；
 * 辨識程式與字型（cdn.jsdelivr、Google Fonts）用過一次就快取，之後離線也能拍照辨識。
 * 商品資料庫查詢一律走網路，不快取。 */
const VERSION = "cl-v32";
const SHELL = ["./", "index.html", "style.css", "household.css", "household.js", "share.js", "label-data.js", "checkup.js", "assist.js", "model.js", "allergens.js", "lexicon.js", "insight.js", "ml.js", "stage.js", "play.js", "tour.js", "printed.js", "film.js", "barcode.js", "glyph.js", "app.js",
  "icons/bunny.svg", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png"];
const RUNTIME = /^https:\/\/(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com|tessdata\.projectnaptha\.com)\//;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => /^cl-v\d+$/.test(k) && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (!url.href.startsWith(self.registration.scope)) return;
    // 本體：網路優先，並向伺服器確認是不是最新（避免新舊檔案混用），離線時用快取
    e.respondWith(fetch(req, { cache: "no-cache" }).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.open(VERSION).then(async (cache) => {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === "navigate") return cache.match("index.html");
      return Response.error();
    })));
    return;
  }
  if (RUNTIME.test(req.url)) {
    // 函式庫與字型：先用快取，背景更新
    e.respondWith(caches.open("cl-runtime").then(async (c) => {
      const hit = await c.match(req);
      const net = fetch(req).then((res) => { if (res.ok || res.type === "opaque") c.put(req, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    }));
  }
});
