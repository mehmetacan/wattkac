// Web push altyapısı: abonelik tabloları, VAPID anahtar çifti ve içeriksiz (yalnızca VAPID imzalı) bildirim gönderimi.
// İçerik şifrelenmediği için gövde boştur; cihaz metni /api/bildirim/icerik'ten alır.
import { ANA, b64u, enc } from "./ortak.js"

const PUSH_HOST =
  /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/

let tabloHazir = false

/** abone, gonderim ve ayar tablolarını (yoksa) oluşturur; her yalıtımda bir kez. */
export async function bildirimTablo(env) {
  if (tabloHazir) return
  await env.DB.batch([
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS abone (id INTEGER PRIMARY KEY, endpoint TEXT UNIQUE NOT NULL, profil TEXT NOT NULL, kayit TEXT NOT NULL, son_gun TEXT, bakildi TEXT, bekleyen TEXT)",
    ),
    env.DB.prepare(
      "CREATE TABLE IF NOT EXISTS gonderim (abone_id INTEGER NOT NULL, kampanya TEXT NOT NULL, gun TEXT NOT NULL, PRIMARY KEY (abone_id, kampanya))",
    ),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS ayar (ad TEXT PRIMARY KEY, deger TEXT NOT NULL)"),
  ])
  tabloHazir = true
}

const vapidOku = env => env.DB.prepare("SELECT deger FROM ayar WHERE ad = 'vapid'").first()

/** VAPID anahtar çifti {ozel: JWK, acik: base64url}; ilk kullanımda üretilip ayar tablosuna yazılır. */
export async function vapid(env) {
  let r = await vapidOku(env)
  if (!r) {
    const k = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])
    const deger = JSON.stringify({
      ozel: await crypto.subtle.exportKey("jwk", k.privateKey),
      acik: b64u(await crypto.subtle.exportKey("raw", k.publicKey)),
    })
    await env.DB.prepare("INSERT OR IGNORE INTO ayar (ad, deger) VALUES ('vapid', ?)").bind(deger).run()
    r = await vapidOku(env)
  }
  return JSON.parse(r.deger)
}

/** Adres bilinen bir push hizmetinin https adresi mi. */
export function endpointGecerli(u) {
  if (u.length >= 1000 || !URL.canParse(u)) return false
  const x = new URL(u)
  return x.protocol === "https:" && PUSH_HOST.test(x.hostname)
}

const parca = o => b64u(enc.encode(JSON.stringify(o)))

/** Push hizmetine gidecek 12 saatlik VAPID yetki başlığı. */
async function vapidBaslik(v, endpoint) {
  const anahtar = await crypto.subtle.importKey("jwk", v.ozel, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"])
  const veri =
    parca({ typ: "JWT", alg: "ES256" }) +
    "." +
    parca({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: `https://${ANA}` })
  const imza = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, anahtar, enc.encode(veri))
  return `vapid t=${veri}.${b64u(imza)}, k=${v.acik}`
}

/** İçeriksiz push gönderir; push hizmetinin HTTP durumunu, ağ hatasında 0 döndürür. ttl saniyedir. */
export async function pushGonder(v, endpoint, ttl) {
  try {
    const r = await fetch(endpoint, {
      method: "POST",
      headers: {
        authorization: await vapidBaslik(v, endpoint),
        ttl: String(ttl),
        urgency: "normal",
        "content-length": "0",
      },
    })
    return r.status
  } catch {
    return 0
  }
}

/** Push hizmeti aboneliğin artık geçersiz olduğunu bildirdi mi. */
export const abonelikBitti = durum => durum === 404 || durum === 410

/** Push hizmeti bildirimi kabul etti mi. */
export const kabulEdildi = durum => durum >= 200 && durum < 300
