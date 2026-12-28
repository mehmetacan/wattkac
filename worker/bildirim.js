// Web push aboneliği.
//   POST /api/bildirim/abone   {abonelik: {endpoint}, profil: {banka, ag, uyg, arac, il}} → kayıt / güncelleme
//   POST /api/bildirim/cik     {endpoint}  → kaydı sil
//   GET  /api/bildirim/anahtar             → VAPID açık anahtarı
//   POST /api/bildirim/icerik  {endpoint}  → son gönderilen bildirimin metni (service worker okur)
import { gbBekleyenYanit } from "./geri-bildirim.js"
import { govdeYaDa, gunTR, json, temiz } from "./ortak.js"
import { bildirimTablo, endpointGecerli, vapid } from "./push.js"

const ABONE_SINIRI = 50000

/** Yalnızca metin öğeleri, her biri temizlenmiş, en çok n tane. */
const liste = (v, n) =>
  (Array.isArray(v) ? v : [])
    .filter(x => typeof x === "string")
    .map(x => temiz(x, 40))
    .filter(Boolean)
    .slice(0, n)

async function cik(env, endpoint) {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM gonderim WHERE abone_id IN (SELECT id FROM abone WHERE endpoint = ?)").bind(endpoint),
    env.DB.prepare("DELETE FROM abone WHERE endpoint = ?").bind(endpoint),
  ])
  return json({ ok: true })
}

/** Önce bekleyen geri bildirim yanıtı (abonelik formda kullanıldıysa), yoksa son kampanya bildirimi. */
async function icerik(env, endpoint) {
  const gb = await gbBekleyenYanit(env, endpoint)
  if (gb) return json({ ok: true, ...gb })
  const r = await env.DB.prepare("SELECT bekleyen FROM abone WHERE endpoint = ?").bind(endpoint).first()
  const d = r && r.bekleyen ? JSON.parse(r.bekleyen) : null
  return json(d ? { ok: true, ...d } : { ok: false })
}

async function abone(env, endpoint, { profil: p }) {
  const profil = JSON.stringify({
    banka: liste(p?.banka, 60),
    ag: liste(p?.ag, 40),
    uyg: liste(p?.uyg, 20),
    arac: temiz(p?.arac, 30),
    il: temiz(p?.il, 30),
  })
  const g = await env.DB.prepare("UPDATE abone SET profil = ? WHERE endpoint = ?").bind(profil, endpoint).run()
  if (g.meta?.changes) return json({ ok: true })
  const say = await env.DB.prepare("SELECT COUNT(*) AS n FROM abone").first()
  if (say && say.n >= ABONE_SINIRI) return json({ ok: false, hata: "dolu" }, 503)
  await env.DB.prepare(
    "INSERT INTO abone (endpoint, profil, kayit) VALUES (?, ?, ?) ON CONFLICT (endpoint) DO UPDATE SET profil = excluded.profil",
  )
    .bind(endpoint, profil, gunTR())
    .run()
  return json({ ok: true })
}

/** POST alt yolları: (env, abonelik adresi, gövde) → yanıt. */
const ISLER = { cik, icerik, abone }

/** Gövdedeki geçerli push adresi ({abonelik: {endpoint}} ya da {endpoint}); yoksa null. */
function aboneAdresi(b) {
  const endpoint = String(b.abonelik?.endpoint || b.endpoint || "")
  return endpointGecerli(endpoint) ? endpoint : null
}

/** /api/bildirim/* */
export async function bildirim(request, url, env) {
  await bildirimTablo(env)
  const yol = url.pathname.slice("/api/bildirim/".length)
  if (yol === "anahtar") return json({ ok: true, anahtar: (await vapid(env)).acik })
  if (request.method !== "POST") return json({ ok: false }, 405)
  const b = await govdeYaDa(request, 6000)
  if (!b) return json({ ok: false, hata: "geçersiz" }, 400)
  const endpoint = aboneAdresi(b)
  if (!endpoint) return json({ ok: false, hata: "abonelik" }, 400)
  return Object.hasOwn(ISLER, yol) ? ISLER[yol](env, endpoint, b) : json({ ok: false }, 404)
}
