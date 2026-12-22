// Yeni sürüm: uygulama arka plandan dönünce sunucudaki sayfaya bakar; derlenmiş dosyaların adı değiştiyse bir kez yenilenir.
// Tek sayfalık uygulama günlerce açık kalabildiği için kendiliğinden yenilenmezse eski sürümde kalır.

const YENILEME_ARASI_MS = 60_000

/** Sayfayı yeniler; aynı dakikada ikinci kez yenilemez (döngüye girmez). Yenilenmediyse false. */
export function birKezYenile() {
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

/** Yenilenince kaybolacak bir iş sürüyor mu: rota planı, yol üstü, açık istasyon ya da yer, pencere, yazılmış metin. */
function mesgul() {
  if (location.pathname.startsWith("/rota/")) return true
  if (document.querySelector("dialog[open], #sh-mz, .sheet.det, .yerk")) return true
  const alanlar = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
    "textarea, input:not([type=range], [type=checkbox], [type=radio])",
  )
  return [...alanlar].some(e => e.value !== "")
}

async function denetle(yol: string, eski: Set<string>) {
  const r = await fetch(yol, { cache: "no-store" })
  if (!r.ok) return
  const yeni = [...dosyalar(await r.text())]
  if (yeni.some(d => !eski.has(d)) && !mesgul()) birKezYenile()
}

/** Açılıştaki dosyaları saklar; uygulama yeniden öne gelince sunucudakiyle karşılaştırır (bağlantı yoksa sessizce geçer). */
export function surumIzle() {
  const yol = location.pathname
  const eski = dosyalar(document.documentElement.outerHTML)
  if (!eski.size) return
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) denetle(yol, eski).catch(() => undefined)
  })
}
