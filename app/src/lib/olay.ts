// Kullanım sayımı (ana sitedeki an / anFlush / anStart ile aynı): olaylar sayılıp toplu gönderilir (/api/olay), kişisel bilgi yok.
const Q = new Map<string, number>()
export const INAPP = /Instagram|FBAN|FBAV|FB_IAB|musical_ly|TikTok|Twitter|LinkedInApp|Snapchat/i.test(
  navigator.userAgent,
)

export function an(olay: string, deger = "") {
  const k = olay + "\u0001" + String(deger).slice(0, 60)
  Q.set(k, (Q.get(k) || 0) + 1)
}
function gonder() {
  if (!Q.size || location.protocol !== "https:") return
  const e = [...Q]
    .map(([k, n]) => {
      const [a, d] = k.split("\u0001")
      return [a, d, n]
    })
    .slice(0, 40)
  Q.clear()
  const body = JSON.stringify({ e })
  try {
    if (!(navigator.sendBeacon && navigator.sendBeacon("/api/olay", body)))
      fetch("/api/olay", { method: "POST", body, keepalive: true })
  } catch {
    /* sayım kaybolabilir */
  }
}
const ls = {
  get: (k: string) => {
    try {
      return localStorage.getItem(k)
    } catch {
      return null
    }
  },
  set: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v)
    } catch {
      /* yok */
    }
  },
}

// Ziyaret sayımı: sekme başına bir kez (sayfalar ayrı adreslere taşındıkça her sayfa açılışı yeni ziyaret sayılmasın)
export function olayBasla() {
  let ilk = true
  try {
    ilk = !sessionStorage.getItem("wk.ziyaret")
    sessionStorage.setItem("wk.ziyaret", "1")
  } catch {
    /* yok */
  }
  if (ilk) {
    an("ziyaret")
    const bugun = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10)
    if (ls.get("wk.gun") !== bugun) {
      an("tekil")
      ls.set("wk.gun", bugun)
    }
    let ref = ""
    try {
      ref = document.referrer ? new URL(document.referrer).hostname : ""
    } catch {
      /* yok */
    }
    const ua = navigator.userAgent
    const kaynak =
      /Instagram/i.test(ua) || /instagram/.test(ref)
        ? "instagram"
        : /FBAN|FBAV/i.test(ua) || /facebook/.test(ref)
          ? "facebook"
          : /google\./.test(ref)
            ? "google"
            : /bing\.|yandex\.|duckduckgo/.test(ref)
              ? "diğer arama"
              : /t\.co$|twitter|x\.com/.test(ref)
                ? "x / twitter"
                : !ref || ref === location.hostname
                  ? "doğrudan"
                  : ref.replace(/^www\./, "")
    an("kaynak", kaynak)
    an(
      "cihaz",
      /Mobi|Android|iPhone|iPad/i.test(ua) ? (/iPhone|iPad/i.test(ua) ? "iPhone / iPad" : "Android") : "masaüstü",
    )
    an(
      "uygulama",
      matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone
        ? "ana ekrandan (PWA)"
        : INAPP
          ? "uygulama içi tarayıcı"
          : "tarayıcı",
    )
  }
  addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") gonder()
  })
  addEventListener("pagehide", gonder)
  setTimeout(gonder, 20000)
}
