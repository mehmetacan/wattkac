// Yeni sürüm: uygulama açılınca ve arka plandan dönünce sunucudaki sayfaya bakar; derlenmiş dosyaların adı değiştiyse bir kez yenilenir.
// Tek sayfalık uygulama günlerce açık kalabildiği için kendiliğinden yenilenmezse eski sürümde ve eski kampanyalarda kalır.
import { trGun } from "./trSaat"

const YENILEME_ARASI_MS = 60_000
/** Kampanya ve fiyatlar açılışta bir kez alınır: gün değişince ya da bu süre geçince eskimiş sayılır. */
const VERI_OMRU_MS = 6 * 3600e3

/** Başka sayfaya geçiş başladıktan sonra bu süre yenilenmez; navigasyon uygulaması açıldıysa sayfa kalır, süre sonunda normale döner. */
const GECIS_MS = 10_000
let gecis = -GECIS_MS
addEventListener("beforeunload", () => (gecis = performance.now()))

/**
 * Sayfayı yeniler; aynı dakikada ikinci kez yenilemez (döngüye girmez). Yenilenmediyse false.
 * Sayfadan çıkılıyorsa yenilemez: Safari ve Firefox süren indirmeleri keser, yenileme de kullanıcının geçişini iptal ederdi.
 */
export function birKezYenile() {
  if (performance.now() - gecis < GECIS_MS) return false
  const ANAHTAR = "wk.parcaYenile"
  try {
    if (Date.now() - (Number(sessionStorage.getItem(ANAHTAR)) || 0) < YENILEME_ARASI_MS) return false
    sessionStorage.setItem(ANAHTAR, String(Date.now()))
  } catch {
    return false
  }
  location.reload()
  return true
}

/** Sayfadaki derlenmiş dosyalar (adlarında içerik özeti var). */
const dosyalar = (html: string) => new Set(html.match(/\/app-assets\/[\w.-]+/g))

const gorunur = (e: Element) => (typeof e.checkVisibility === "function" ? e.checkVisibility() : true)

/** Yenilenince kaybolacak bir iş sürüyor mu: rota planı, yol üstü, açık istasyon ya da yer, pencere, yazılmış metin. */
function mesgul() {
  if (location.pathname.startsWith("/rota/")) return true
  if ([...document.querySelectorAll("dialog[open], #sh-mz, .sheet.det, .yerk")].some(gorunur)) return true
  const alanlar = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
    "textarea, input:not([type=range], [type=checkbox], [type=radio])",
  )
  return [...alanlar].some(e => e.value !== "" && gorunur(e))
}

async function denetle(yol: string, eski: Set<string>, birak = () => false) {
  const r = await fetch(yol, { cache: "no-store" })
  if (!r.ok) return
  const yeni = [...dosyalar(await r.text())]
  if (yeni.some(d => !eski.has(d)) && !mesgul() && !birak()) birKezYenile()
}

const veriEski = (acilis: number) => trGun(acilis) !== trGun(Date.now()) || Date.now() - acilis > VERI_OMRU_MS

/** Öne gelen uygulamanın verisi eskidiyse, bağlantı varsa ve bir iş sürmüyorsa sayfa yenilenir; yenilendiyse true. */
const veriYenile = (acilis: number) => veriEski(acilis) && navigator.onLine && !mesgul() && birKezYenile()

/**
 * Açılıştaki dosyaları saklar, sunucudakiyle karşılaştırır (bağlantı yoksa sessizce geçer): açılışta bir kez, çünkü yavaş
 * bağlantıda service worker eski kopyayı açar; sonra uygulama her öne geldiğinde. Açılışta ekrana dokunulduysa yenilenmez.
 */
export function surumIzle() {
  const yol = location.pathname
  const eski = dosyalar(document.documentElement.outerHTML)
  if (!eski.size) return
  const acilis = Date.now()
  let dokundu = false
  addEventListener("pointerdown", () => (dokundu = true), { once: true, passive: true })
  denetle(yol, eski, () => dokundu).catch(() => undefined)
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !veriYenile(acilis)) denetle(yol, eski).catch(() => undefined)
  })
}
