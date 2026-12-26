// Geri bildirim takibi: gönderilenler bu cihazda {id, kod, m (mesajın başı), t}
// olarak tutulur (en çok 10, 90 gün). Sayfa açılınca sunucuya yalnızca id + kod sorulur; panelde "Çözüldü" yapılmışsa yanıt metniyle
// teşekkür kartı çıkar ve kayıt silinir.
import { jsonOku, jsonYaz, oku } from "./depo"

const GB_LS = "wk.gb"
type Gb = { id: string; kod: string; m: string; t: number }
const gbListe = (): Gb[] => {
  const a = jsonOku(GB_LS)
  return Array.isArray(a) ? (a as Gb[]).filter(x => x && x.id && x.kod && Date.now() - x.t < 90 * 864e5) : []
}
const gbYaz = (a: Gb[]) => jsonYaz(GB_LS, a.slice(-10))
export const gbKaydet = (x: Gb) => gbYaz([...gbListe(), x])
export function gbKodUret() {
  const b = crypto.getRandomValues(new Uint8Array(24))
  return btoa(String.fromCharCode(...b))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "")
}
// Çözülen geri bildirim varsa kartın metni döner
export async function gbKontrol(): Promise<{
  yanit: string
  not: string
} | null> {
  const a = gbListe()
  if (!a.length) {
    if (oku(GB_LS)) gbYaz([])
    return null
  }
  try {
    const r = await fetch("/api/geri-bildirim/durum", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ liste: a.map(x => ({ id: x.id, kod: x.kod })) }),
    })
    const j = await r.json()
    if (!j.ok) return null
    const coz = a.filter(x => j.sonuc[x.id] && j.sonuc[x.id].durum === "cozuldu")
    gbYaz(a.filter(x => !j.sonuc[x.id] || j.sonuc[x.id].durum === "acik"))
    if (!coz.length) return null
    const x = coz[coz.length - 1]
    return {
      yanit: j.sonuc[x.id].yanit,
      not:
        (coz.length > 1 ? `${coz.length} geri bildirimin çözüldü. Son: ` : "Bildirimin: ") +
        "“" +
        x.m +
        (x.m.length >= 80 ? "…" : "") +
        "”",
    }
  } catch {
    return null
  }
}
