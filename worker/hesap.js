// Hesap: Google ile giriş ve profilin cihazlar arası eşitlenmesi. Şifre yok: tarayıcı Google'dan kimlik jetonu alır.
//   GET  /api/hesap/ayar             → {google: istemci kimliği} (boşsa giriş kapalı; wrangler.jsonc → vars.GOOGLE_CLIENT_ID)
//   POST /api/hesap/giris {kimlik}   → hesap yoksa açılır; oturum anahtarı + hesap bilgisi
//   GET  /api/hesap                  → {eposta, profil, guncel, izin}       (Authorization: Bearer <oturum anahtarı>)
//   POST /api/hesap/profil {profil, guncel} → profil yalnızca daha yeniyse yazılır (son yazan kazanır)
//   POST /api/hesap/izin {izin}      → kampanya e-postası izni (tarihiyle; varsayılan kapalı)
//   POST /api/hesap/cikis            → bu cihazın oturumu silinir
//   POST /api/hesap/sil              → hesap ve bütün oturumları silinir
// Saklanan: Google kimliği (sub), e-posta, profil seçimleri, tarih alanları. Oturum anahtarının yalnızca SHA-256 özeti
// saklanır; OTURUM_GUN gün kullanılmayan oturum düşer.
import { googleDogrula } from "./google.js"
import { b64u, govdeYaDa, gunTR, json, ozetle, temiz } from "./ortak.js"

const OTURUM_GUN = 180
const eskiOturum = () => new Date(Date.now() - OTURUM_GUN * 864e5).toISOString()
let tabloHazir = false

async function hesapTablo(env) {
  if (tabloHazir) return
  await env.DB.batch([
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS hesap (sub TEXT PRIMARY KEY, eposta TEXT NOT NULL, profil TEXT, guncel INTEGER, kayit TEXT NOT NULL, son_giris TEXT, izin INTEGER NOT NULL DEFAULT 0, izin_tarih TEXT)",
    ),
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS oturum (ozet TEXT PRIMARY KEY, sub TEXT NOT NULL, kayit TEXT NOT NULL, son TEXT NOT NULL)",
    ),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS oturum_sub ON oturum (sub)"),
  ])
  tabloHazir = true
}

const hesapOku = (env, sub) =>
  env.DB.prepare("SELECT eposta, profil, guncel, izin FROM hesap WHERE sub = ?").bind(sub).first()

function hesapCikti(h) {
  let profil = null
  try {
    profil = h.profil ? JSON.parse(h.profil) : null
  } catch {}
  return { eposta: h.eposta, profil, guncel: h.guncel || 0, izin: Boolean(h.izin) }
}

/** Bearer oturum anahtarının oturumu; süresi geçmişse silinir. Son kullanım günde bir güncellenir. */
async function oturumBul(request, env) {
  const m = /^Bearer ([A-Za-z0-9_-]{40,60})$/.exec(request.headers.get("authorization") || "")
  if (!m) return null
  const ozet = await ozetle(m[1])
  const o = await env.DB.prepare("SELECT sub, son FROM oturum WHERE ozet = ?").bind(ozet).first()
  if (!o) return null
  if (o.son < eskiOturum()) {
    await env.DB.prepare("DELETE FROM oturum WHERE ozet = ?").bind(ozet).run()
    return null
  }
  if (gunTR(Date.parse(o.son)) !== gunTR())
    await env.DB.prepare("UPDATE oturum SET son = ? WHERE ozet = ?").bind(new Date().toISOString(), ozet).run()
  return { sub: o.sub, ozet }
}

async function giris(request, env) {
  if (!env.GOOGLE_CLIENT_ID) return json({ ok: false, hata: "kapalı" }, 503)
  const b = await govdeYaDa(request, 6000)
  if (!b) return json({ ok: false, hata: "geçersiz" }, 400)
  const y = await googleDogrula(b.kimlik, env.GOOGLE_CLIENT_ID)
  if (!y) return json({ ok: false, hata: "kimlik" }, 401)
  const simdi = new Date().toISOString()
  const jeton = b64u(crypto.getRandomValues(new Uint8Array(32)))
  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO hesap (sub, eposta, kayit, son_giris) VALUES (?, ?, ?, ?) ON CONFLICT(sub) DO UPDATE SET eposta = excluded.eposta, son_giris = excluded.son_giris",
    ).bind(y.sub, temiz(y.email, 200), simdi, simdi),
    env.DB.prepare("INSERT INTO oturum (ozet, sub, kayit, son) VALUES (?, ?, ?, ?)").bind(
      await ozetle(jeton),
      y.sub,
      simdi,
      simdi,
    ),
    env.DB.prepare("DELETE FROM oturum WHERE son < ?").bind(eskiOturum()),
  ])
  // Ad ve profil resmi saklanmaz; yalnızca girişi yapan cihaza döner
  const kisi = {
    ad: temiz(y.name, 80),
    foto: /^https:\/\/[\w.-]+\.googleusercontent\.com\//.test(y.picture) ? y.picture : "",
  }
  return json({ ok: true, jeton, ...kisi, ...hesapCikti(await hesapOku(env, y.sub)) })
}

async function bilgiOku(request, env, o) {
  const h = await hesapOku(env, o.sub)
  return h ? json({ ok: true, ...hesapCikti(h) }) : json({ ok: false, hata: "oturum" }, 401)
}

async function profilYaz(request, env, o) {
  const b = await govdeYaDa(request, 40000)
  const g = Math.min(Number(b?.guncel) || 0, Date.now() + 60e3)
  if (!b?.profil || typeof b.profil !== "object" || Array.isArray(b.profil) || !g)
    return json({ ok: false, hata: "geçersiz" }, 400)
  const r = await env.DB.prepare(
    "UPDATE hesap SET profil = ?, guncel = ? WHERE sub = ? AND (guncel IS NULL OR guncel < ?)",
  )
    .bind(JSON.stringify(b.profil), g, o.sub, g)
    .run()
  return json({ ok: true, yazildi: r.meta?.changes > 0 })
}

async function izinYaz(request, env, o) {
  const b = await govdeYaDa(request, 200)
  if (!b) return json({ ok: false, hata: "geçersiz" }, 400)
  await env.DB.prepare("UPDATE hesap SET izin = ?, izin_tarih = ? WHERE sub = ?")
    .bind(b.izin === true ? 1 : 0, new Date().toISOString(), o.sub)
    .run()
  return json({ ok: true, izin: b.izin === true })
}

async function oturumKapat(request, env, o) {
  await env.DB.prepare("DELETE FROM oturum WHERE ozet = ?").bind(o.ozet).run()
  return json({ ok: true })
}

async function hesapSil(request, env, o) {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM oturum WHERE sub = ?").bind(o.sub),
    env.DB.prepare("DELETE FROM hesap WHERE sub = ?").bind(o.sub),
  ])
  return json({ ok: true })
}

/** Oturum gerektiren uçlar. */
const OTURUMLU = { "/": bilgiOku, "/profil": profilYaz, "/izin": izinYaz, "/cikis": oturumKapat, "/sil": hesapSil }

/** /api/hesap ve /api/hesap/* */
export async function hesap(request, url, env) {
  const yol = url.pathname.slice("/api/hesap".length) || "/"
  if (yol === "/ayar")
    return json({ ok: true, google: env.GOOGLE_CLIENT_ID || "" }, 200, { "cache-control": "public, max-age=600" })
  if (request.method !== "POST" && !(yol === "/" && request.method === "GET"))
    return json({ ok: false, hata: "yöntem" }, 405)
  await hesapTablo(env)
  if (yol === "/giris") return giris(request, env)
  const o = await oturumBul(request, env)
  if (!o) return json({ ok: false, hata: "oturum" }, 401)
  return Object.hasOwn(OTURUMLU, yol) ? OTURUMLU[yol](request, env, o) : json({ ok: false }, 404)
}
