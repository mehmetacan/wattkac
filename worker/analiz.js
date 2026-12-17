// Kullanım analizi: POST /api/olay {e: [[olay, değer, sayı], …]} → analiz tablosunda gün + olay + değer başına sayaç.
// Çerez ve kişisel veri yok; değer kısa bir etikettir (ağ adı, sayfa adı vb.).
import { govdeYaDa, gunTR, json, temiz } from "./ortak.js"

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

/** Bugünkü ziyaret sayısı ayrıntı sınırının altında mı. */
async function ayrintiYazilir(env, gun) {
  const z = await env.DB.prepare("SELECT sayi FROM analiz WHERE gun = ? AND olay = 'ziyaret' AND deger = ''")
    .bind(gun)
    .first()
  return !z || z.sayi < AYRINTI_SINIRI
}

/** POST /api/olay */
export async function olay(request, url, env) {
  if (request.method !== "POST") return json({ ok: false }, 405)
  const b = await govdeYaDa(request, 4000)
  if (!b) return json({ ok: false }, 400)
  const sayac = say(b.e)
  if (!sayac.size) return json({ ok: true })
  const gun = gunTR()
  const ayrinti = await ayrintiYazilir(env, gun)
  const st = env.DB.prepare(
    "INSERT INTO analiz (gun, olay, deger, sayi) VALUES (?, ?, ?, ?) ON CONFLICT (gun, olay, deger) DO UPDATE SET sayi = sayi + excluded.sayi",
  )
  const islemler = []
  for (const [k, n] of sayac) {
    const [ad, deger] = k.split("\u0001")
    if (ayrinti || ad === "ziyaret") islemler.push(st.bind(gun, ad, deger, n))
  }
  if (islemler.length) await env.DB.batch(islemler)
  return json({ ok: true })
}
