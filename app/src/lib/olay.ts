// Kullanım sayımı: olaylar sayılıp toplu gönderilir (/api/olay). Kişisel bilgi gönderilmez; yalnızca olay adı,
// kısa bir değer ve sayısı.
import { oku, yaz } from "./depo"

const Q = new Map<string, number>()
const AYRAC = "\u0001"
const EN_COK_OLAY = 40
const GONDERME_MS = 20_000

/** Uygulama içi tarayıcı (Instagram, Facebook, TikTok…): konum ve kurulum kısıtlı olabilir. */
export const INAPP = /Instagram|FBAN|FBAV|FB_IAB|musical_ly|TikTok|Twitter|LinkedInApp|Snapchat/i.test(
  navigator.userAgent,
)

/** Olayı sayar; değer 60 karakterde kesilir. */
export function an(olay: string, deger = "") {
  const k = olay + AYRAC + String(deger).slice(0, 60)
  Q.set(k, (Q.get(k) || 0) + 1)
}

/** Biriken sayımları gönderir (yalnızca https'te); gönderilemeyen sayım kaybolur. */
function gonder() {
  if (!Q.size || location.protocol !== "https:") return
  const e = [...Q].slice(0, EN_COK_OLAY).map(([k, n]) => {
    const [olay, deger] = k.split(AYRAC)
    return [olay, deger, n]
  })
  Q.clear()
  const body = JSON.stringify({ e })
  try {
    if (!navigator.sendBeacon?.("/api/olay", body)) void fetch("/api/olay", { method: "POST", body, keepalive: true })
  } catch {
    /* sayım kaybolabilir */
  }
}

/** [tarayıcı kimliğinde, yönlendiren alan adında, ad]; sırayla denenir. */
const KAYNAKLAR: [RegExp | null, RegExp, string][] = [
  [/Instagram/i, /instagram/, "instagram"],
  [/FBAN|FBAV/i, /facebook/, "facebook"],
  [null, /google\./, "google"],
  [null, /bing\.|yandex\.|duckduckgo/, "diğer arama"],
  [null, /t\.co$|twitter|x\.com/, "x / twitter"],
]

function yonlendiren() {
  try {
    return document.referrer ? new URL(document.referrer).hostname : ""
  } catch {
    return ""
  }
}

/** Ziyaretin geldiği yer: tanınan uygulama ya da site, yoksa yönlendiren alan adı. */
function kaynak(ua: string, ref: string) {
  const k = KAYNAKLAR.find(([u, r]) => u?.test(ua) || r.test(ref))
  if (k) return k[2]
  return !ref || ref === location.hostname ? "doğrudan" : ref.replace(/^www\./, "")
}

function cihaz(ua: string) {
  if (/iPhone|iPad/i.test(ua)) return "iPhone / iPad"
  return /Mobi|Android/i.test(ua) ? "Android" : "masaüstü"
}

function acilis() {
  const pwa = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone
  if (pwa) return "ana ekrandan (PWA)"
  return INAPP ? "uygulama içi tarayıcı" : "tarayıcı"
}

/** Sekmenin ilk açılışı mı (sayfalar arası geçiş yeni ziyaret sayılmaz). */
function ilkAcilis() {
  const ilk = !oku("wk.ziyaret", "session")
  yaz("wk.ziyaret", "1", "session")
  return ilk
}

function ziyaretiSay() {
  an("ziyaret")
  const bugun = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10)
  if (oku("wk.gun") !== bugun) {
    an("tekil")
    yaz("wk.gun", bugun)
  }
  const ua = navigator.userAgent
  an("kaynak", kaynak(ua, yonlendiren()))
  an("cihaz", cihaz(ua))
  an("uygulama", acilis())
}

/** Ziyareti (sekme başına bir kez) sayar; sayımlar sayfa gizlenince ve 20 saniye sonra gönderilir. */
export function olayBasla() {
  if (ilkAcilis()) ziyaretiSay()
  addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") gonder()
  })
  addEventListener("pagehide", gonder)
  setTimeout(gonder, GONDERME_MS)
}
