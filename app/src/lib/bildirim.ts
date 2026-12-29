// Kampanya bildirimleri (web push): abonelik, profil eşitleme, aç / kapat. Android uygulaması aynı arayüzü telefonun bildirim
// hizmetiyle doldurur (wattkac-android → res/raw/bildirim.js); burada ayrıca bir şey yapmak gerekmez.
import type { Motor } from "@/motor/kampanya"
import { jsonOku, oku, yaz } from "./depo"
import { UYGULAMA } from "./kurulum"
import { an } from "./olay"

const ANAHTAR = "wk.bildirim"
/** Sunucuya son gönderilen abonelik kaydı (JSON). */
const KAYIT = "wk.bildirim.kayit"

/** Tarayıcı web push destekliyor mu. */
export const PUSH_OK =
  typeof navigator !== "undefined" &&
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window
/** Kullanıcı bildirimleri bu cihazda açtı mı. */
export const pushOn = () => oku(ANAHTAR) === "1"
/** Bildirimler açık ve izin verilmiş mi. */
export const pushAcik = () => PUSH_OK && pushOn() && Notification.permission === "granted"

const pushBody = (sub: PushSubscription, K: Motor) =>
  JSON.stringify({
    abonelik: sub.toJSON(),
    profil: {
      banka: K.profil.banka,
      ag: K.agler(),
      uyg: K.profil.uyg,
      arac: K.profil.arac,
      il: K.profil.il,
    },
  })
const pushPost = (yol: string, body: string) =>
  fetch("/api/bildirim/" + yol, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  })

/** Aboneliği sunucuya yazar; olmazsa hata fırlatır. */
async function aboneYaz(body: string) {
  const r = await (await pushPost("abone", body)).json()
  if (!r.ok) throw new Error(r.hata || "kayıt")
  yaz(KAYIT, body)
}

/** Bu tarayıcının mevcut push aboneliği; yoksa null. */
export async function pushSub() {
  try {
    return await (await navigator.serviceWorker.ready).pushManager.getSubscription()
  } catch {
    return null
  }
}

/** Bildirimler açıksa sunucudaki abonelik kaydını güncel profille yeniler. */
export async function pushSync(K: Motor) {
  if (!PUSH_OK || !pushOn() || location.protocol !== "https:") return
  const s = await pushSub()
  if (s) aboneYaz(pushBody(s, K)).catch(() => {})
}

/** Açılışta: abonelik adresi değiştiyse (telefon ya da tarayıcı yenileyebilir) son kayıt yeni adresle gönderilir. */
export async function pushTazele() {
  const kayit = pushAcik() ? (jsonOku(KAYIT) as { abonelik?: { endpoint?: string } } | null) : null
  const s = kayit && (await pushSub())
  if (!s || s.endpoint === kayit.abonelik?.endpoint) return
  await aboneYaz(JSON.stringify({ ...kayit, abonelik: s.toJSON() })).catch(() => {})
}

const anahtarBaytlari = (b64: string) =>
  Uint8Array.from(atob(b64.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0))

/** İzin ister ve aboneliği döndürür (varsa eskisini); izin verilmezse null. */
export async function pushAbonelik() {
  if ((await Notification.requestPermission()) !== "granted") return null
  const reg = await navigator.serviceWorker.ready
  const eski = await reg.pushManager.getSubscription()
  if (eski) return eski
  const k = await (await fetch("/api/bildirim/anahtar")).json()
  if (!k.ok) throw new Error("anahtar")
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: anahtarBaytlari(k.anahtar) })
}

async function kapat() {
  const s = await pushSub()
  if (s) {
    await pushPost("cik", JSON.stringify({ endpoint: s.endpoint })).catch(() => {})
    await s.unsubscribe().catch(() => {})
  }
  yaz(ANAHTAR, "0")
  an("filtre", "bildirim kapat")
  return ""
}

async function ac(K: Motor) {
  if (K.profileEmpty() && !K.profil.arac)
    return "Önce yukarıdan kartını, şarj uygulamanı ya da aracını seç; bildirimler bu seçimlere göre gelir."
  const s = await pushAbonelik()
  if (!s)
    return `Bildirim izni verilmedi. ${UYGULAMA ? "Telefonun" : "Tarayıcı"} ayarlarından WattKaç için bildirimlere izin verebilirsin.`
  await aboneYaz(pushBody(s, K))
  yaz(ANAHTAR, "1")
  an("filtre", "bildirim aç")
  return ""
}

/** Bildirimleri açar ya da kapatır; kullanıcıya gösterilecek iletiyi (sorun yoksa boş) döndürür. */
export async function pushDegistir(K: Motor): Promise<string> {
  try {
    return await (pushAcik() ? kapat() : ac(K))
  } catch {
    return "Bildirimler açılamadı. Biraz sonra tekrar dene."
  }
}
