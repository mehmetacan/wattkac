// Android uygulamasına bildirim (Firebase Cloud Messaging, HTTP v1). WebView'da web push olmadığı için uygulama, sitenin push
// aboneliği yerine telefonun FCM adresini verir (wattkac-android → res/raw/bildirim.js); kayıtlar aynı abone tablosundadır.
// Web push'tan farkı: metin bildirimin içinde gider.
// Gizli anahtar: FCM_HESAP (Firebase hizmet hesabının JSON dosyası). Yoksa uygulamaya bildirim gitmez, kayıtlar bekler.
import { ANA, b64u, enc } from "./ortak.js"
import { pushGonder, vapid } from "./push.js"

/** Uygulamanın verdiği abonelik adresinin başı; devamı telefonun FCM jetonudur. */
const UYGULAMA_ON = "https://fcm.googleapis.com/wattkac-android/"
const YETKI_UCU = "https://oauth2.googleapis.com/token"
const KAPSAM = "https://www.googleapis.com/auth/firebase.messaging"
/** Uygulamadaki bildirim kanalı (wattkac-android → strings.xml → bildirim_kanali). */
const KANAL = "kampanya"
const SURE_SINIRI = 10_000

const uygulamaMi = endpoint => endpoint.startsWith(UYGULAMA_ON)

let yetki = { jeton: "", bit: 0 }

const parca = o => b64u(enc.encode(JSON.stringify(o)))

/** Hizmet hesabıyla imzalanmış, bir saat geçerli yetki isteği (JWT). */
async function yetkiIstegi(h, simdi) {
  const pem = h.private_key.replaceAll(/-----[^-]+-----|\s/g, "")
  const anahtar = await crypto.subtle.importKey(
    "pkcs8",
    Uint8Array.from(atob(pem), c => c.charCodeAt(0)),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  )
  const veri = `${parca({ alg: "RS256", typ: "JWT" })}.${parca({
    iss: h.client_email,
    scope: KAPSAM,
    aud: YETKI_UCU,
    iat: simdi,
    exp: simdi + 3600,
  })}`
  return `${veri}.${b64u(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", anahtar, enc.encode(veri)))}`
}

async function yetkiAl(h) {
  const simdi = Math.floor(Date.now() / 1000)
  if (yetki.bit > simdi) return yetki.jeton
  const r = await fetch(YETKI_UCU, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: await yetkiIstegi(h, simdi),
    }),
    signal: AbortSignal.timeout(SURE_SINIRI),
  })
  if (!r.ok) throw new Error("yetki " + r.status)
  const j = await r.json()
  yetki = { jeton: j.access_token, bit: simdi + j.expires_in - 300 }
  return yetki.jeton
}

/** Gönderim öncesi: hizmet hesabı ve yetki; anahtar yoksa ya da alınamazsa null (hata günlüğe yalnızca kısa metniyle yazılır). */
async function uygulamaYetkisi(env) {
  if (!env.FCM_HESAP) return null
  try {
    const h = JSON.parse(env.FCM_HESAP)
    return { proje: h.project_id, jeton: await yetkiAl(h) }
  } catch (e) {
    console.error("FCM yetkisi alınamadı:", e.name)
    return null
  }
}

const mesaj = (endpoint, icerik, ttl) => ({
  message: {
    token: endpoint.slice(UYGULAMA_ON.length),
    notification: { title: icerik.baslik, body: icerik.metin },
    data: { url: new URL(icerik.url, `https://${ANA}/`).href },
    android: { ttl: `${ttl}s`, notification: { channel_id: KANAL, tag: icerik.tag || "wk-kampanya" } },
  },
})

/** 404 yalnızca "bu telefonda kayıt kalmadı" demekse 404 döner; yanlış proje gibi bir sorun aboneleri sildirmesin. */
async function durumu(r) {
  if (r.status !== 404) return r.status
  return (await r.text()).includes("UNREGISTERED") ? 404 : 500
}

/** Bildirimi gönderir; web push'taki gibi HTTP durumu, yetki yoksa ya da ağ hatasında 0 döner. */
async function uygulamayaGonder(y, endpoint, icerik, ttl) {
  if (!y) return 0
  try {
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${y.proje}/messages:send`, {
      method: "POST",
      headers: { authorization: `Bearer ${y.jeton}`, "content-type": "application/json" },
      body: JSON.stringify(mesaj(endpoint, icerik, ttl)),
      signal: AbortSignal.timeout(SURE_SINIRI),
    })
    // Yetki ya da proje ayarı sorunu abonenin suçu değil: geçici say, sonraki çalışmada yeniden dene
    if (r.status === 401 || r.status === 403) {
      yetki = { jeton: "", bit: 0 }
      console.error("FCM reddetti:", r.status)
      return 0
    }
    return await durumu(r)
  } catch {
    return 0
  }
}

/**
 * Verilen abonelik adresleri için gönderim işlevi: (adres, {baslik, metin, url, tag?}, ttl) → HTTP durumu. Uygulama adresine
 * FCM ile metinli, tarayıcı adresine web push ile içeriksiz gider. Yetki bir kez, yalnızca uygulama adresi varsa alınır.
 */
export async function gonderici(env, adresler) {
  const v = await vapid(env)
  const y = adresler.some(uygulamaMi) ? await uygulamaYetkisi(env) : null
  return (adres, icerik, ttl) =>
    uygulamaMi(adres) ? uygulamayaGonder(y, adres, icerik, ttl) : pushGonder(v, adres, ttl)
}
