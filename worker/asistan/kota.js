// Yapay zekâ hakkının korunması: günlük istek ve nöron bütçesi, devre kesici ve aynı cümlenin önbelleği.
// Cloudflare'in ücretsiz günlük hakkı 10.000 nörondur ve 00.00 UTC'de yenilenir; bütçe bunun altında tutulur. Bütçe dolunca
// yapay zekâ o gün çağrılmaz; yerel komutlar, harita ve rota çalışmayı sürdürür. Ücretli kullanıma geçen bir yol yoktur.
import { gunTR, json, onbellegeYaz, onbellekten, ozetle } from "../ortak.js"

/** Bütün sitenin günlük yapay zekâ isteği. */
export const GUNLUK = 1000
/** Günlük nöron bütçesi; wrangler.jsonc → vars.ASISTAN_NORON ile değiştirilir, ücretsiz hakkı aşamaz. */
const NORON = 9000
const NORON_HAK = 10_000
const gunUTC = () => new Date().toISOString().slice(0, 10)

export function noronButcesi(env) {
  const n = Number(env.ASISTAN_NORON ?? NORON)
  return Number.isFinite(n) && n >= 0 ? Math.min(n, NORON_HAK) : NORON
}

const ARTIR =
  "INSERT INTO analiz (gun, olay, deger, sayi) VALUES (?, ?, '', ?) ON CONFLICT (gun, olay, deger) DO UPDATE SET sayi = sayi + excluded.sayi RETURNING sayi"

const ilkSayi = r => r.results[0]?.sayi ?? 0

/**
 * İsteği sayar; günlük istek ya da nöron bütçesi dolduysa true. Sayılamıyorsa da true: bütçe bilinmeden harcanmaz.
 * Veritabanı hiç bağlı değilse (deneme sunucusu) sayılmaz.
 */
export async function butceDoldu(env) {
  if (!env.DB) return false
  try {
    const [a, y] = await env.DB.batch([
      env.DB.prepare("SELECT sayi FROM analiz WHERE gun = ? AND olay = 'asistan' AND deger = ''").bind(gunTR()),
      env.DB.prepare("SELECT sayi FROM analiz WHERE gun = ? AND olay = 'asistan_noron' AND deger = ''").bind(gunUTC()),
    ])
    if (ilkSayi(a) >= GUNLUK || ilkSayi(y) >= noronButcesi(env)) return true
    const r = await env.DB.prepare(ARTIR).bind(gunTR(), "asistan", 1).first()
    return (r?.sayi ?? 0) > GUNLUK
  } catch {
    return true
  }
}

/** Bütün sitenin bugün (UTC) harcadığı nöron. */
export async function bugunkuNoron(env) {
  const r = await env.DB.prepare("SELECT sayi FROM analiz WHERE gun = ? AND olay = 'asistan_noron' AND deger = ''")
    .bind(gunUTC())
    .first()
  return r?.sayi ?? 0
}

/** Harcanan nöronu günün (UTC) toplamına ekler. */
export async function noronYaz(env, n) {
  if (!env.DB || !n) return
  await env.DB.prepare(ARTIR)
    .bind(gunUTC(), "asistan_noron", n)
    .run()
    .catch(() => undefined)
}

const HATA_EN_COK = 3
const KAPALI_MS = 60_000
const devre = { hata: 0, son: 0 }
/** Art arda üç hatadan sonra yapay zekâ bir dakika çağrılmaz: herkes zaman aşımını beklemesin. */
export const devreAcik = () => devre.hata >= HATA_EN_COK && Date.now() - devre.son < KAPALI_MS
export function devreYaz(basarili) {
  devre.hata = basarili ? 0 : devre.hata + 1
  devre.son = Date.now()
}

const SAKLA_SN = 6 * 3600
/** Anahtar cümlenin özetidir (cümle adreste ve önbellekte yer almaz); değer yalnızca denetlenmiş komuttur. */
const anahtar = async s => `https://wattkac.com/api/asistan/onbellek/4/${await ozetle(s)}`
export async function saklanan(s) {
  const r = await onbellekten(await anahtar(s))
  return r ? r.json().catch(() => null) : null
}
export async function sakla(ctx, s, komut) {
  onbellegeYaz(ctx, await anahtar(s), json(komut, 200, { "cache-control": `max-age=${SAKLA_SN}` }))
}
