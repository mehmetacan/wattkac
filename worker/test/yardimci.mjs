// Worker testlerinin ortak araçları: her testte taze modül, bellekte D1, sahte ağ.
import { vi } from "vitest"
import { d1 } from "./d1.mjs"

/** Modül düzeyindeki "tablo hazır" bayrakları testler arasında taşınmasın diye worker her seferinde yeniden yüklenir. */
export async function worker() {
  vi.resetModules()
  return (await import("../index.js")).default
}

/** Worker ortamı: bellekte D1 ve statik dosyaları veren ASSETS. */
export function ortam(ek = {}, dosyalar = {}) {
  return {
    DB: d1(),
    ASSETS: {
      fetch: async r => {
        const yol = new URL(r.url).pathname
        return yol in dosyalar
          ? Response.json(dosyalar[yol])
          : new Response("site", { status: yol === "/" ? 200 : 404 })
      },
    },
    ...ek,
  }
}

/** ctx.waitUntil ile başlatılan işleri toplar. */
export function baglam() {
  const isler = []
  return { waitUntil: p => isler.push(p), bitir: () => Promise.all(isler) }
}

/** İstek gönderir; yanıtın durumunu, JSON gövdesini ve başlıklarını döndürür. */
export async function istek(w, env, yol, { govde, yontem, baslik } = {}) {
  const body = govde === undefined || typeof govde === "string" ? govde : JSON.stringify(govde)
  const r = await w.fetch(
    new Request("https://wattkac.com" + yol, {
      method: yontem || (body === undefined ? "GET" : "POST"),
      body,
      headers: baslik,
    }),
    env,
    baglam(),
  )
  const metin = await r.text()
  let j = null
  try {
    j = JSON.parse(metin)
  } catch {
    j = metin
  }
  return { durum: r.status, j, baslik: r.headers }
}

/** Üyenin oturumunu açar; isteğe konacak başlığı döndürür. */
export async function uye(env, sub = "e:uye@ornek.com") {
  const { hesapTablo } = await import("../hesap.js")
  const { ozetle } = await import("../ortak.js")
  await hesapTablo(env)
  const jeton = "deneme-oturumu-".padEnd(43, "0") + sub.replace(/[^a-z0-9]/g, "")
  const t = new Date().toISOString()
  await env.DB.prepare("INSERT OR IGNORE INTO oturum (ozet, sub, kayit, son) VALUES (?, ?, ?, ?)")
    .bind(await ozetle(jeton), sub, t, t)
    .run()
  return { authorization: "Bearer " + jeton }
}

/** Üyenin asistana söylediği söz. */
export async function asistanaSor(w, env, govde) {
  return istek(w, env, "/api/asistan", { govde, baslik: await uye(env) })
}

/** Genel fetch'i sahtesiyle değiştirir. kurallar: [önek | RegExp, (url, init) => Response]. Çağrılar döner. */
export function sahteAg(kurallar) {
  const cagri = []
  vi.stubGlobal("fetch", async (u, init = {}) => {
    const s = String(u)
    cagri.push({ url: s, init })
    for (const [k, f] of kurallar) if (typeof k === "string" ? s.startsWith(k) : k.test(s)) return f(s, init)
    throw new TypeError("ağ yok")
  })
  return cagri
}

/** Türkiye saatine göre bugünün tarihi (YYYY-AA-GG). */
export const bugun = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10)

export const UC = "https://fcm.googleapis.com/fcm/send/abc"

/** Cache API'nin (caches.default) kullanılan kısmı: match / put. */
export function sahteOnbellek() {
  const depo = new Map()
  vi.stubGlobal("caches", {
    default: {
      match: async k => depo.get(String(k))?.clone(),
      put: async (k, r) => void depo.set(String(k), r),
    },
  })
  return depo
}

/** Cloudflare hız sınırlayıcısının sahtesi: anahtar başına en çok n istek. */
export function sinirlayici(n) {
  const sayac = new Map()
  return {
    limit: async ({ key }) => {
      const k = (sayac.get(key) || 0) + 1
      sayac.set(key, k)
      return { success: k <= n }
    },
  }
}
