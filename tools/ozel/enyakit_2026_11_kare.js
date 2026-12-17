// En Yakıt Reels videosunun kareleri: enyakit_2026_11.mjs bu dosyayı sayfaya ekler (page.addScriptTag). Sayfanın kendi
// betiğindeki ST, sigdir ve harita kullanılır. window.kareKur(duraklar, z) çağrılınca window.kare(t) t saniyesindeki kareyi çizer.
/* global ST, sigdir, harita */

const yumusak = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const ara = (a, b, t) => a + (b - a) * t

/** a kamerasından b'ye geçişin t (0–1) anı; uzak geçişte kamera yolda biraz uzaklaşır. */
function gec(a, b, t) {
  const u = yumusak(Math.min(1, Math.max(0, t))),
    m = Math.hypot(b.cx - a.cx, b.cy - a.cy)
  return {
    cx: ara(a.cx, b.cx, u),
    cy: ara(a.cy, b.cy, u),
    w: Math.exp(ara(Math.log(a.w), Math.log(b.w), u)) * (1 + Math.min(1.2, m / 400) * Math.sin(Math.PI * u)),
  }
}

/** Alttaki durak kartı: il adı ve istasyonlar (çoksa iki sütun). */
function kartHtml(d) {
  return (
    `<div style="font-size:26px;font-weight:800;color:#E30A17;letter-spacing:.5px">${d.ad.toLocaleUpperCase("tr")}</div>` +
    `<div style="display:grid;grid-template-columns:${d.ids.length > 4 ? "1fr 1fr" : "1fr"};gap:6px 24px;margin-top:12px">` +
    d.ids.map(i => `<div style="font-size:${d.ids.length > 4 ? 25 : 34}px;font-weight:700">${ST[i].n}</div>`).join("") +
    "</div>"
  )
}

/** Kartı gösterir ya da gizler; içerik değişmediyse yeniden yazmaz. Toplam kartının (ids boş) kendi içeriği vardır. */
function kartGoster(kd, d) {
  if (!d) {
    kd.style.opacity = 0
    return
  }
  kd.style.opacity = 1
  const h = kartHtml(d)
  if (kd.dataset.h !== h) {
    kd.innerHTML = h
    kd.dataset.h = h
  }
  if (!d.ids.length)
    kd.innerHTML = `<div style="font-size:40px;font-weight:800">${d.ad}</div><div style="font-size:30px;color:#5B6680;margin-top:8px">20–30 Kasım · DC 10,90 TL/kWh</div>`
}

/** Giriş: tüm Türkiye, işaretler sırayla belirir. */
function girisKaresi(t, s) {
  s.bas.style.opacity = 1
  const pin = ST.map((_, i) => ({ i, olcek: Math.min(1, Math.max(0, (t - 0.6 - i * 0.03) * 4)) * 0.7 }))
  return { kam: s.tum, pin, kart: null }
}

/** Tur karesinde istasyon işareti: geçilen duraklar küçük, bu duraktakiler halkayla belirir, diğerleri yok. */
function turPini(i, gorulen, durak, f) {
  if (gorulen.has(i)) return { i, olcek: 0.7 }
  if (!durak.ids.includes(i)) return null
  return {
    i,
    olcek: f < 0.4 ? 0 : Math.min(1.15, (f - 0.4) * 6),
    halka: f < 0.4 ? 0 : 30 + (f - 0.4) * 140,
    hop: Math.max(0, 1 - (f - 0.4) * 1.8),
  }
}

/** Tur: kamera duraktan durağa geçer; tt turun başından geçen süre. */
function turKaresi(tt, s) {
  const n = Math.floor(tt / s.z.DURAK),
    f = (tt - n * s.z.DURAK) / s.z.DURAK,
    durak = s.duraklar[n]
  s.bas.style.opacity = Math.max(0, 1 - tt * 2)
  const gorulen = new Set(s.duraklar.slice(0, n).flatMap(d => d.ids))
  return {
    kam: gec(n ? s.kamlar[n - 1] : s.tum, s.kamlar[n], f / 0.45),
    pin: ST.map((_, i) => turPini(i, gorulen, durak, f)).filter(Boolean),
    kart: durak,
  }
}

/** Çıkış: kamera tüm Türkiye'ye döner, toplam kartı ve kapanış ekranı. */
function cikisKaresi(t, tt, s) {
  const z = s.z
  s.son.style.opacity = Math.max(0, Math.min(1, (t - (z.GIRIS + z.TUR + z.CIKIS)) * 2.5))
  return {
    kam: gec(s.kamlar.at(-1), s.tum, (tt - z.TUR) / z.CIKIS),
    pin: ST.map((_, i) => ({ i, olcek: 0.8 })),
    kart: { ad: "Toplam " + z.SAYI + " istasyon", ids: [] },
  }
}

/** Durak kameralarını hesaplar ve window.kare'yi kurar. z: {GIRIS, TUR, CIKIS, DURAK, SAYI} (saniye). */
window.kareKur = (duraklar, z) => {
  const el = document.getElementById("h"),
    W = el.clientWidth,
    H = el.clientHeight
  const tum = sigdir(
    ST.map((_, i) => i),
    W,
    H,
    0.02,
  )
  tum.cy -= (40 * tum.w) / W
  const kamlar = duraklar.map(d => {
    const k = sigdir(d.ids, W, H, 0.3)
    k.w = Math.max(k.w, d.ids.length > 3 ? 150 : 420)
    k.cy += (70 * k.w) / W
    return k
  })
  const s = {
    z,
    tum,
    kamlar,
    duraklar,
    bas: document.getElementById("bas"),
    son: document.getElementById("son"),
    kd: document.getElementById("kart"),
  }
  window.kare = t => {
    const tt = t - z.GIRIS
    let k
    if (t < z.GIRIS) k = girisKaresi(t, s)
    else if (tt < z.TUR) k = turKaresi(tt, s)
    else k = cikisKaresi(t, tt, s)
    harita(el, k.kam, k.pin)
    kartGoster(s.kd, k.kart)
  }
}
