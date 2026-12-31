// Gönderi videolarını ve görsellerini Cloudflare R2'deki "wattkac-medya" deposuna koyar; dosyalar https://medya.wattkac.com/ altında açılır.
//   PUT /api/medya/<yol> yükler · DELETE /api/medya/<yol> siler · GET /api/medya/ozet gönderilen anahtarın özetini verir (kurulum için)
// Anahtar "x-medya-key" başlığındadır. Depoda yalnızca SHA-256 özeti durur (wrangler.jsonc → MEDYA_OZET); özet boşsa uç kapalıdır.
import { esit, json, ozetle } from "./ortak.js"

const ONEK = "/api/medya/"
const ADRES = "https://medya.wattkac.com/"
const YOL = /^(?:reels|gonderi|aday)\/(?:[a-z0-9_-]+\/){0,3}[a-z0-9_-]+\.(mp4|jpg|png)$/
const TUR = { mp4: "video/mp4", jpg: "image/jpeg", png: "image/png" }
const EN_BUYUK = 95 * 1024 * 1024 // Cloudflare ücretsiz planda istek gövdesi en çok 100 MB
const EN_KISA_ANAHTAR = 32

async function yukle(request, env, yol, tur) {
  const boy = Number(request.headers.get("content-length") || 0)
  if (!boy || !request.body) return json({ ok: false, hata: "boş" }, 411)
  if (boy > EN_BUYUK) return json({ ok: false, hata: "büyük" }, 413)
  // Aynı adla ikinci kez yazılmaz: onaylanmış gönderinin dosyası sonradan değişmesin
  if (await env.MEDYA.head(yol)) return json({ ok: false, hata: "var" }, 409)
  await env.MEDYA.put(yol, request.body, {
    httpMetadata: { contentType: TUR[tur], cacheControl: "public, max-age=31536000, immutable" },
  })
  return json({ ok: true, adres: ADRES + yol }, 201)
}

async function sil(env, yol) {
  await env.MEDYA.delete(yol)
  return json({ ok: true })
}

/** Anahtarı doğrulanmış istek: yolu denetler, yükler ya da siler. */
async function isle(request, env, yol) {
  const tur = YOL.exec(yol)?.[1]
  if (!tur) return json({ ok: false, hata: "yol" }, 400)
  if (request.method === "PUT") return yukle(request, env, yol, tur)
  if (request.method === "DELETE") return sil(env, yol)
  return json({ ok: false }, 405)
}

const yetkili = (env, ozet) => !!env.MEDYA && !!env.MEDYA_OZET && esit(ozet, env.MEDYA_OZET)

/** Yükleme ve silme ucu; yalnızca doğru anahtarla çalışır. */
export async function medyaIstek(request, url, env) {
  const anahtar = request.headers.get("x-medya-key") || ""
  if (anahtar.length < EN_KISA_ANAHTAR) return json({ ok: false, hata: "anahtar" }, 401)
  const ozet = await ozetle(anahtar)
  const yol = url.pathname.slice(ONEK.length)
  if (yol === "ozet" && request.method === "GET") return json({ ok: true, ozet })
  return yetkili(env, ozet) ? isle(request, env, yol) : json({ ok: false, hata: "anahtar" }, 401)
}
