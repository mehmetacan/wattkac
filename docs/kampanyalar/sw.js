/* WattKaç service worker: uygulamayı hızlı açar ve bağlantı yokken son görülen veriyi gösterir. */
/* Yalnızca bu sitenin dosyaları saklanır. Harita karoları gibi başka alan adından gelen opak yanıtlar önbelleğe alınmaz:
   tarayıcı her birini kotada birkaç MB sayar (karolar için tarayıcının kendi HTTP önbelleği yeterli). */
const SURUM = "wk-v110"
const KABUK = [
  "./",
  "./harita/",
  "./kampanya/",
  "./profil/",
  "./geri/",
  "./rota/",
  "./manifest.webmanifest",
  "./logo.png",
  "./icons/icon-192.png",
  "./icons/zincir-starbucks.png",
  "./icons/zincir-kofteciyusuf.png",
  "./icons/icon-512.png",
]
const VERI = /\/(kampanyalar|istasyonlar|tarifeler|uygulamalar|yerler|araclar)\.json$/

/** Kabuk dosyasını önbelleğe alır; alınamayan dosya kurulumu durdurmaz (ilk istekte ağdan gelir). */
const kabugaEkle = (c, u) => c.add(u).catch(() => {})

async function kur() {
  const c = await caches.open(SURUM)
  await Promise.all(KABUK.map(u => kabugaEkle(c, u)))
  await self.skipWaiting()
}
self.addEventListener("install", e => e.waitUntil(kur()))
self.addEventListener("activate", e => {
  e.waitUntil(
    caches
      .keys()
      .then(ks => Promise.all(ks.filter(k => k !== SURUM).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

async function agOnce(req, ad) {
  // önce ağ, olmazsa önbellek (sayfa)
  try {
    const r = await fetch(req)
    if (r.ok) (await caches.open(ad)).put(req, r.clone())
    return r
  } catch {
    return (await caches.match(req)) || (await caches.match("./")) || Response.error()
  }
}
async function agOnceVeri(req) {
  // veri dosyaları: her zaman güncelini dene; bağlantı yoksa son kaydedileni ver
  const c = await caches.open(SURUM)
  try {
    const r = await fetch(req)
    if (r.ok) {
      c.put(req, r.clone())
      return r
    }
    return (await c.match(req, { ignoreSearch: true })) || r // sunucu hata verdiyse son kaydedilen veri
  } catch {
    return (await c.match(req, { ignoreSearch: true })) || Response.error()
  }
}
async function onbellekOnce(req, ad) {
  // derlenmiş dosyalar, simgeler, yazı tipleri (opak yanıt saklanmaz)
  const c = await caches.open(ad),
    h = await c.match(req)
  if (h) return h
  const r = await fetch(req)
  if (r.ok && r.type !== "opaque") await c.put(req, r.clone())
  return r
}

self.addEventListener("fetch", e => {
  const req = e.request
  if (req.method !== "GET") return
  const u = new URL(req.url)
  // /api/* (ör. anlık durum) hiç ele alınmaz: service worker önbelleğine girmez, doğrudan ağa gider
  if (req.mode === "navigate") return e.respondWith(agOnce(req, SURUM))
  if (u.origin === location.origin && VERI.test(u.pathname)) return e.respondWith(agOnceVeri(req))
  // React sayfalarının (rota, harita) derlenmiş dosyaları: adlarında içerik özeti var, değişmez; ilk açılışta saklanır, sonra çevrimdışı da açılır
  if (u.origin === location.origin && u.pathname.startsWith("/app-assets/"))
    return e.respondWith(onbellekOnce(req, SURUM))
  if (u.origin === location.origin && /\.(png|webmanifest|woff2|bin)$/.test(u.pathname))
    return e.respondWith(onbellekOnce(req, SURUM))
})

/* Bildirimler: sunucu içeriksiz bir "uyandırma" gönderir; gösterilecek metin /api/bildirim/icerik'ten alınır
   (kampanya bildirimi ya da geri bildirim yanıtı; yanıt "wk-gb" etiketiyle ayrı gösterilir). */
self.addEventListener("push", e =>
  e.waitUntil(
    (async () => {
      let d = { baslik: "WattKaç", metin: "Sana uyan yeni bir kampanya var.", url: "./kampanya/#bana=1" }
      try {
        const s = await self.registration.pushManager.getSubscription()
        if (s) {
          const r = await fetch("/api/bildirim/icerik", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ endpoint: s.endpoint }),
          })
          const j = await r.json()
          if (j.ok && j.baslik) d = { ...d, ...j }
        }
      } catch {}
      await self.registration.showNotification(d.baslik, {
        body: d.metin,
        icon: "icons/icon-192.png",
        badge: "icons/icon-192.png",
        tag: d.tag || "wk-kampanya",
        data: { url: d.url },
      })
    })(),
  ),
)
self.addEventListener("notificationclick", e => {
  e.notification.close()
  const url = new URL((e.notification.data && e.notification.data.url) || "./kampanya/#bana=1", self.registration.scope)
    .href
  e.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then(ws => {
      const w = ws.find(x => x.url.startsWith(self.registration.scope))
      return w ? w.navigate(url).then(c => (c || w).focus()) : clients.openWindow(url)
    }),
  )
})
