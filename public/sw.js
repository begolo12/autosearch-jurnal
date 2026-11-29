const CACHE_NAME = "smartsari-shell-v10";
const SHELL_ASSETS = [
  "/",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

const OFFLINE_HTML = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>SmartSari - Sedang Offline</title>
  <style>
    body{margin:0;min-height:100vh;display:grid;place-items:center;background:#F9FAFB;color:#1F2937;font-family:system-ui,-apple-system,sans-serif;text-align:center;padding:24px}
    .card{max-width:380px;background:#FFFFFF;border:1px solid #D1D5DB;border-radius:16px;padding:28px;box-shadow:0 4px 12px rgba(17,24,39,.06)}
    .badge{display:inline-block;background:#EFF6FF;color:#1D4ED8;font-weight:700;font-size:12px;padding:4px 12px;border-radius:8px;margin-bottom:14px}
    h1{font-size:18px;margin:0 0 8px;color:#111827}
    p{font-size:14px;color:#4B5563;line-height:1.5;margin:0 0 18px}
    button{background:#1D4ED8;color:#fff;border:0;border-radius:8px;padding:10px 20px;font-weight:600;font-size:13px;cursor:pointer}
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">SmartSari</div>
    <h1>Koneksi Terputus</h1>
    <p>Periksa koneksi internet Anda lalu muat ulang halaman untuk melanjutkan riset.</p>
    <button onclick="location.reload()">Muat Ulang</button>
  </div>
</body>
</html>`;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.hostname === "localhost" || url.hostname === "127.0.0.1") return;
  if (url.pathname.startsWith("/api/")) return;
  if (url.pathname === "/pdf.worker.min.mjs") return;

  if (request.mode === "navigate" || url.pathname.startsWith("/_next/")) {
    const fetchReq =
      request.mode === "navigate"
        ? new Request(request, { cache: "no-cache" })
        : request;
    event.respondWith(
      fetch(fetchReq)
        .then((res) => {
          if (res.ok && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() =>
          caches
            .match(request)
            .then((r) => r || (request.mode === "navigate" ? caches.match("/") : undefined))
            .then(
              (r) =>
                r ||
                (request.mode === "navigate"
                  ? new Response(OFFLINE_HTML, {
                      status: 503,
                      headers: { "Content-Type": "text/html; charset=utf-8" },
                    })
                  : Response.error())
            )
        )
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((res) => {
          if (res.ok && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return res;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
