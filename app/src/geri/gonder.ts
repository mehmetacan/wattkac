// Geri bildirim formunun gönderimi: adresteki istasyon bilgisi, bildirim izni ve sunucuya kayıt.
import { gbKaydet, gbKodUret } from "@/lib/gb"
import { PUSH_OK, pushAbonelik, pushOn, pushSub } from "@/lib/bildirim"

/** Haritadaki "Hata bildir"den gelen istasyon: kimlik, açıklama, "enlem,boylam". */
export type Istasyon = { sid: string; ctx: string; ll: string }
export const BOS_ISTASYON: Istasyon = { sid: "", ctx: "", ll: "" }

/** Adresteki #fbs=<kimlik>&fbc=<marka · ad · adres>&fbl=<enlem,boylam> bilgisini okur. */
export function adrestenOku(): Istasyon {
  const p = new URLSearchParams(location.hash.slice(1))
  const fbs = p.get("fbs") || ""
  const fbl = p.get("fbl") || ""
  if (!fbs) return BOS_ISTASYON
  return {
    sid: fbs.slice(0, 120),
    ctx: (p.get("fbc") || "").slice(0, 200),
    ll: /^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(fbl) ? fbl : "",
  }
}

/** "Çözülünce bildirim gönder" sorulur mu: tarayıcı destekliyor, izin reddedilmemiş ve bildirim zaten açık değil. */
export function izinSorulur() {
  if (!PUSH_OK || location.protocol !== "https:") return false
  const izin = Notification.permission
  return izin !== "denied" && !(pushOn() && izin === "granted")
}

/** Çözülünce haber verilecek push ucu: istenirse izin alınır, izin zaten varsa mevcut abonelik kullanılır. */
async function bildirimUcu(iste: boolean) {
  if (iste) return (await pushAbonelik().catch(() => null))?.endpoint ?? ""
  if (PUSH_OK && Notification.permission === "granted" && location.protocol === "https:")
    return (await pushSub())?.endpoint ?? ""
  return ""
}

const istasyonMetni = (ist: Istasyon) => {
  if (!ist.ctx) return ""
  return ist.ctx + (ist.sid ? ` [${ist.sid}]` : "") + (ist.ll ? ` @${ist.ll}` : "")
}

export type Form = {
  tur: string
  mesaj: string
  iletisim: string
  ist: Istasyon
  /** Botlar için gizli alan; insan doldurmaz. */
  web: string
  /** Formun açılış zamanı (ms). */
  t0: number
  bildirimIste: boolean
}

/** Formu gönderir; başarılıysa bildirim gönderilebilecek mi döner, olmazsa hata fırlatır. */
export async function gonder(f: Form) {
  const kod = gbKodUret()
  const endpoint = await bildirimUcu(f.bildirimIste)
  const r = await fetch("/api/geri-bildirim", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      kod,
      endpoint,
      tur: f.tur || "diger",
      mesaj: f.mesaj,
      iletisim: f.iletisim.trim(),
      istasyon: istasyonMetni(f.ist),
      sayfa: location.pathname,
      web: f.web,
      sure: Date.now() - f.t0,
    }),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok || !j.ok) throw new Error(String(r.status))
  if (j.id) gbKaydet({ id: j.id, kod, m: f.mesaj.slice(0, 80), t: Date.now() })
  return !!endpoint
}
