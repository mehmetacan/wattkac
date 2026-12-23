// Worker modüllerinin ortak yardımcıları: yanıt, girdi temizliği, tarih, kodlama, önbellek.

export const ANA = "wattkac.com"
export const enc = new TextEncoder()

/** JSON yanıtı; ek başlık verilmezse önbelleğe alınmaz. */
export const json = (o, status = 200, h = {}) =>
  new Response(JSON.stringify(o), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...h },
  })

/** Denetim karakterlerini boşluğa çevirir, kenar boşluklarını atar ve n karakterle sınırlar. */
export const temiz = (v, n) =>
  String(v ?? "")
    .replace(/\p{Cc}/gu, " ")
    .trim()
    .slice(0, n)

/** Türkiye saatine (UTC+3) göre t anının tarihi: YYYY-AA-GG. */
export const gunTR = (t = Date.now()) => new Date(t + 3 * 3600e3).toISOString().slice(0, 10)

/** İstek gövdesini en çok max karakterlik JSON olarak okur; uzunsa ya da bozuksa hata fırlatır. */
async function govde(request, max) {
  if (Number(request.headers.get("content-length") || 0) > max) throw new Error("uzun")
  const t = await request.text()
  if (t.length > max) throw new Error("uzun")
  return JSON.parse(t || "{}")
}

/** İstek gövdesini okur; okunamazsa null. */
export const govdeYaDa = (request, max) => govde(request, max).catch(() => null)

/** Baytları dolgusuz base64url metnine çevirir. */
export const b64u = buf =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "")

/** Dolgulu ya da dolgusuz base64url metnini baytlara çevirir. */
export const b64uCoz = s =>
  Uint8Array.from(
    atob(
      s
        .replaceAll("-", "+")
        .replaceAll("_", "/")
        .padEnd(Math.ceil(s.length / 4) * 4, "="),
    ),
    c => c.charCodeAt(0),
  )

/** Metnin SHA-256 özeti (base64url). */
export const ozetle = async v => b64u(await crypto.subtle.digest("SHA-256", enc.encode(v)))

/** Sabit sürede metin karşılaştırma (imza ve özet denetimi için). */
export function esit(a, b) {
  if (a.length !== b.length) return false
  let r = 0
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return r === 0
}

/** Nokta Türkiye sınır kutusundaysa 5 haneye yuvarlanmış [enlem, boylam], değilse null. */
export function tr5(a, o) {
  return a >= 35.5 && a <= 42.5 && o >= 25.5 && o <= 45 ? [Math.round(a * 1e5) / 1e5, Math.round(o * 1e5) / 1e5] : null
}

const onbellek = () => (typeof caches === "undefined" ? null : caches.default)

/** Cloudflare konum önbelleğindeki yanıt; yoksa ya da okunamazsa undefined. */
export async function onbellekten(anahtar) {
  const o = onbellek()
  return o ? o.match(anahtar).catch(() => undefined) : undefined
}

/** Yanıtı istek bittikten sonra konum önbelleğine yazar (hata yok sayılır). */
export function onbellegeYaz(ctx, anahtar, yanit) {
  const o = onbellek()
  if (o && ctx) ctx.waitUntil(o.put(anahtar, yanit.clone()).catch(() => {}))
}

/** Bu sitenin dış hizmetlere gönderdiği tanıtıcı başlık. */
export const tanitim = amac => ({
  "user-agent": `WattKac/1.0 (+https://wattkac.com; ${amac})`,
  accept: "application/json",
})

/** Cloudflare hız sınırlayıcısı (wrangler.jsonc → ratelimits) anahtara izin veriyor mu; tanımlı değilse ya da hata verirse evet. */
async function izinli(sinirlayici, anahtar) {
  if (!sinirlayici) return true
  const r = await sinirlayici.limit({ key: anahtar }).catch(() => null)
  return r?.success !== false
}

/** İsteği gönderenin (IP) dakikalık sınırı aşıldı mı. IP yalnızca sayaç anahtarıdır, saklanmaz. */
export const kisiSiniriAsildi = async (sinirlayici, request, uc) =>
  !(await izinli(sinirlayici, `${uc}:${request.headers.get("cf-connecting-ip") || ""}`))

/**
 * OSRM'e gidecek istek için 429 yanıtı ya da null: önce kişinin, sonra bütün sitenin dakikalık sınırı. Yalnızca önbellekte
 * olmayan istekte çağrılır.
 */
export async function osrmSiniri(request, env, uc) {
  const dolu = (await kisiSiniriAsildi(env.OSRM_KISI, request, uc)) || !(await izinli(env.OSRM_GENEL, uc))
  return dolu
    ? json({ ok: false, hata: "Çok fazla istek, bir dakika sonra tekrar dene." }, 429, { "retry-after": "60" })
    : null
}
