// Kullanım analizi: POST /api/olay {e: [[olay, değer, sayı], …]} → analiz tablosunda gün + olay + değer başına sayaç.
// Çerez ve kişisel veri yok; değer kısa bir etikettir (ağ adı, sayfa adı vb.).
import { govdeYaDa, gunTR, json, kisiSiniriAsildi, temiz } from "./ortak.js"

const OLAYLAR = new Set([
  "ziyaret",
  "tekil",
  "kaynak",
  "cihaz",
  "uygulama",
  "gorunum",
  "istasyon",
  "kampanya",
  "yol_tarifi",
  "yol_uygulama",
  "filtre",
  "siralama",
  "konum",
  "geri_bildirim",
  "kurulum",
  "seo_sayfa",
  "panel_disi",
])
/** Günlük ziyaret bu sayıyı aşınca yalnızca ziyaret sayılır (ücretsiz D1 yazma sınırı günde 100.000 satır). */
export const AYRINTI_SINIRI = 3000
/**
 * Bugün yazılan satır sayısı (olay = YAZIM; istemci gönderemez) bu sınırları aşınca önce ayrıntı, sonra bütün sayım durur:
 * giriş, profil ve geri bildirim aynı veritabanının günlük yazma hakkını kullanır. Yeni satır dizinle birlikte iki yazmadır.
 */
export const YAZIM = "yazim"
const YAZMA_AYRINTI = 20_000
const YAZMA_EN_COK = 30_000
const EN_COK = 50

/** İzinli olayları "olay\u0001değer" anahtarıyla toplar; tek istekte bir anahtar en çok 50 artar. */
function say(e) {
  const sayac = new Map()
  for (const x of Array.isArray(e) ? e.slice(0, 40) : []) {
    if (!Array.isArray(x) || !OLAYLAR.has(String(x[0] || ""))) continue
    const k = x[0] + "\u0001" + temiz(x[1], 60)
    const n = Math.max(1, Math.min(EN_COK, Math.floor(Number(x[2]) || 1)))
    sayac.set(k, Math.min(EN_COK, (sayac.get(k) || 0) + n))
  }
  return sayac
}

/** Bugün hangi olaylar yazılabilir: hepsi, yalnızca ziyaret ya da hiçbiri. */
async function yazilabilir(env, gun) {
  const r = await env.DB.prepare(
    "SELECT olay, sayi FROM analiz WHERE gun = ? AND olay IN ('ziyaret', ?) AND deger = ''",
  )
    .bind(gun, YAZIM)
    .all()
  const n = Object.fromEntries(r.results.map(x => [x.olay, x.sayi]))
  const yazim = n[YAZIM] || 0
  if (yazim >= YAZMA_EN_COK) return () => false
  const ayrinti = yazim < YAZMA_AYRINTI && (n.ziyaret || 0) < AYRINTI_SINIRI
  return ad => ayrinti || ad === "ziyaret"
}

/** POST /api/olay */
export async function olay(request, url, env) {
  if (request.method !== "POST") return json({ ok: false }, 405)
  if (await kisiSiniriAsildi(env.OLAY_KISI, request, "olay")) return json({ ok: false }, 429)
  const b = await govdeYaDa(request, 4000)
  if (!b) return json({ ok: false }, 400)
  const sayac = say(b.e)
  if (sayac.size)
    await sayacYaz(
      env,
      [...sayac].map(([k, n]) => k.split("\u0001").concat(n)),
    )
  return json({ ok: true })
}

/** Sayaçları [olay, değer, sayı (yoksa 1)] günün satırlarına ekler; günlük yazma sınırına uyar. */
export async function sayacYaz(env, l) {
  const gun = gunTR()
  const yazilir = await yazilabilir(env, gun)
  const st = env.DB.prepare(
    "INSERT INTO analiz (gun, olay, deger, sayi) VALUES (?, ?, ?, ?) ON CONFLICT (gun, olay, deger) DO UPDATE SET sayi = sayi + excluded.sayi",
  )
  const islemler = []
  for (const [ad, deger, n = 1] of l) if (yazilir(ad)) islemler.push(st.bind(gun, ad, deger, n))
  if (islemler.length) await env.DB.batch([...islemler, st.bind(gun, YAZIM, "", islemler.length + 1)])
}
