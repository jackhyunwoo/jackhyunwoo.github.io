/* 현황판 — 오프라인 셸 (v16) */
const CACHE = "hw-board-v16";
const SHELL = [
  "./",
  "./index.html",
  "./village.js",
  "./manifest.json",
  "./icons/icon-180.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/favicon.svg"
];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(SHELL))
      .then(() => fetch("./data.json", { cache: "no-store" })
        .then(r => r.ok ? caches.open(CACHE).then(c => c.put("./data.json", r.clone())) : null)
        .catch(() => null))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(async keys => {
      const old = keys.filter(k => k !== CACHE);
      await Promise.all(old.map(k => caches.delete(k)));
      // 업데이트였다면 열려 있는 앱 창을 새 화면으로 다시 띄운다.
      if (old.length) {
        try {
          const wins = await self.clients.matchAll({ type: "window" });
          wins.forEach(c => { try { if (c.navigate) Promise.resolve(c.navigate(c.url)).catch(() => {}); } catch (err) {} });
        } catch (err) {}
      }
    }).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  // 화면(HTML): 네트워크 우선, 실패하면 캐시
  if (req.mode === "navigate" || url.pathname.endsWith("/index.html") || url.pathname.endsWith("/")) {
    e.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
        return res;
      }).catch(() => caches.match(req).then(r => r || caches.match("./index.html")))
    );
    return;
  }

  // 데이터: 항상 네트워크, 오프라인용 사본 하나 유지
  if (url.pathname.endsWith("/data.json")) {
    e.respondWith(
      fetch(req, { cache: "no-store" }).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put("./data.json", copy));
        }
        return res;
      }).catch(() =>
        caches.match("./data.json").then(r => r || new Response('{"error":"offline"}', { status: 503, headers: { "Content-Type": "application/json" } }))
      )
    );
    return;
  }

  // 나머지 자산: 캐시 우선
  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res && res.status === 200 && (res.type === "basic" || res.type === "default")) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
      }
      return res;
    }).catch(() => caches.match("./index.html")))
  );
});
