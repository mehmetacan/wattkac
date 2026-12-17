// Geri bildirim takibi (site/index.html → gbListe, gbKaydet, gbKodUret, gbKontrol): gönderilenler bu cihazda {id, kod, m (mesajın başı), t}
// olarak tutulur (en çok 10, 90 gün). Sayfa açılınca sunucuya yalnızca id + kod sorulur; panelde "Çözüldü" yapılmışsa yanıt metniyle
// teşekkür kartı çıkar ve kayıt silinir.
const GB_LS = "wk.gb"
type Gb = { id: string; kod: string; m: string; t: number }
const lsGet = (k: string) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
const lsSet = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v)
  } catch {
    /* yok */
  }
}
const gbListe = (): Gb[] => {
  try {
    const a = JSON.parse(lsGet(GB_LS) || "[]")
    return Array.isArray(a) ? a.filter(x => x && x.id && x.kod && Date.now() - x.t < 90 * 864e5) : []
  } catch {
    return []
  }
}
const gbYaz = (a: Gb[]) => lsSet(GB_LS, JSON.stringify(a.slice(-10)))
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
    if (lsGet(GB_LS)) gbYaz([])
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
