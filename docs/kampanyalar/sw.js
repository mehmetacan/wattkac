/* WattKaç service worker: uygulamayı hızlı açar ve bağlantı yokken son görülen veriyi gösterir. */
/* Yalnızca bu sitenin dosyaları saklanır. Harita karoları gibi başka alan adından gelen opak yanıtlar önbelleğe alınmaz:
   tarayıcı her birini kotada birkaç MB sayar (karolar için tarayıcının kendi HTTP önbelleği yeterli). */
const SURUM = "wk-v127"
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

/* İlk ziyarette sayfanın dosyaları service worker'dan önce iner, buradan geçmediği için saklanmaz: kurulurken alınırlar.
   Az önce indikleri için tarayıcının kendi önbelleğinden gelirler (parçalar değişmez, veriler ETag ile sorulur). */
const VERILER = ["istasyonlar", "kampanyalar", "tarifeler", "uygulamalar"].map(ad => `/${ad}.json`)
/** Derlenmiş dosyanın adı: "harita-DtNwagTF.js". */
const PARCA = /[\w-]+-[\w-]{8}\.(?:js|css)/g

/** Metinde adı geçen derlenmiş dosyaları ve onların içinde adı geçenleri saklar. */
async function parcalariEkle(c, metin, alinan = new Set()) {
  const yeni = [...new Set(metin.match(PARCA))].filter(ad => !alinan.has(ad))
  for (const ad of yeni) alinan.add(ad)
  const icindekiler = async ad => {
    await kabugaEkle(c, "/app-assets/" + ad)
    const r = ad.endsWith(".js") && (await c.match("/app-assets/" + ad))
    if (r) await parcalariEkle(c, await r.text(), alinan)
  }
  await Promise.all(yeni.map(icindekiler))
}
async function veriEkle(c, u) {
  const r = await fetch(u).catch(() => null)
  if (r?.ok) await sakla(c, u, r)
}

async function kur() {
  const c = await caches.open(SURUM)
  await Promise.all(KABUK.map(u => kabugaEkle(c, u)))
  const sayfa = await c.match("./harita/")
  if (sayfa) await parcalariEkle(c, await sayfa.text())
  await Promise.all(VERILER.map(u => veriEkle(c, u)))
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

/* Veri her açılışta yeniden indirilmesin: son 10 dakikada alınan kopya doğrudan verilir. Daha eskiyse önce ağ denenir. */
const TAZE_MS = 10 * 60 * 1000
const ZAMAN = "x-wk-alindi"
const taze = h => !!h && Date.now() - Number(h.headers.get(ZAMAN) || 0) < TAZE_MS
/** Yanıtı alındığı zamanla birlikte saklar. */
async function sakla(c, req, r) {
  const h = new Headers(r.headers)
  h.set(ZAMAN, String(Date.now()))
  await c.put(req, new Response(await r.blob(), { status: r.status, statusText: r.statusText, headers: h }))
}
/** Sayfa yenilendiğinde ya da yeniden deneme isteğinde (cache: "reload") önbellek atlanır. */
const yenile = req => req.cache === "reload" || req.cache === "no-cache" || req.cache === "no-store"

/** Yavaş bağlantıda sayfa bu kadar beklenir, sonra saklanan kopya açılır. */
const SAYFA_BEKLE_MS = 2500
const bekle = ms => new Promise(bitti => setTimeout(bitti, ms))

/** Sayfa hep ağdan (yeni sürüm hemen görünsün); bağlantı yok ya da yavaşsa son saklanan kopya. */
async function sayfaAl(e) {
  const req = e.request
  const kaydet = async r => sakla(await caches.open(SURUM), req, r)
  const ag = fetch(req)
    .then(r => {
      if (r.ok) e.waitUntil(kaydet(r.clone()).catch(() => {}))
      return r
    })
    .catch(() => null)
  // Kopya açıldıktan sonra gelen yanıt da saklansın diye işçi açık tutulur
  e.waitUntil(ag)
  const h = yenile(req) ? null : await caches.match(req, { ignoreSearch: true })
  const r = await (h ? Promise.race([ag, bekle(SAYFA_BEKLE_MS)]) : ag)
  return r || h || (await caches.match(req, { ignoreSearch: true })) || (await caches.match("./")) || Response.error()
}
async function agOnceVeri(req) {
  // veri dosyaları: 10 dk içinde alındıysa önbellekten; değilse güncelini dene, bağlantı yoksa son kaydedileni ver
  const c = await caches.open(SURUM)
  const h = await c.match(req, { ignoreSearch: true })
  if (taze(h) && !yenile(req)) return h
  try {
    const r = await fetch(req)
    if (r.ok) {
      sakla(c, req, r.clone()).catch(() => {})
      return r
    }
    return h || r // sunucu hata verdiyse son kaydedilen veri
  } catch {
    return h || Response.error()
  }
}
/**
 * Yayın anında henüz ulaşmamış dosyanın 404 yanıtını tarayıcı bir yıl saklar (_headers: immutable).
 * Bulunamayan dosya, tarayıcının önbelleği atlanarak sunucuya bir kez daha sorulur.
 */
async function dosyaAl(req) {
  const r = await fetch(req)
  return r.status === 404 ? fetch(new Request(req, { cache: "reload" })) : r
}
async function onbellekOnce(req, ad) {
  // derlenmiş dosyalar, simgeler, yazı tipleri (opak yanıt saklanmaz)
  const c = await caches.open(ad),
    h = await c.match(req)
  if (h) return h
  const r = await dosyaAl(req)
  if (r.ok && r.type !== "opaque") await c.put(req, r.clone())
  return r
}

self.addEventListener("fetch", e => {
  const req = e.request
  if (req.method !== "GET") return
  const u = new URL(req.url)
  // /api/* (ör. anlık durum) hiç ele alınmaz: service worker önbelleğine girmez, doğrudan ağa gider
  if (req.mode === "navigate") return e.respondWith(sayfaAl(e))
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
