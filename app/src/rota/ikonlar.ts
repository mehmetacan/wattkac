// Plan haritasının işaretleri. Aynı görünümlü ikon bir kez kurulur.
import { markaStili, shortName } from "@/lib/marka"
import type { IkonAyar } from "@/lib/vektorHarita"
import type { Alt } from "@/motor/plan"

const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }
const esc = (s: string) => s.replace(/[&<>"]/g, c => ESC[c] ?? c)

function onbellekli(kur: (k: string) => IkonAyar) {
  const m = new Map<string, IkonAyar>()
  return (k: string) => {
    const i = m.get(k) ?? kur(k)
    m.set(k, i)
    return i
  }
}

/** Yalnızca HTML'den oluşan, boyutu içeriğe göre olan ikon. */
const html = (h: string): IkonAyar => ({ className: "", iconSize: [0, 0], html: h })

const durak = onbellekli(k => {
  const [n, on] = k.split("|")
  return {
    className: "",
    html: `<div class="wk-durak${on === "1" ? " on" : ""}">${n}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  }
})
export const durakIkon = (n: number, on: boolean) => durak(`${n}|${on ? 1 : 0}`)

const uc = (son: boolean): IkonAyar => ({
  className: "",
  html: `<div class="wk-uc${son ? " son" : ""}"></div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
})
export const BAS_IKON = uc(false)
export const SON_IKON = uc(true)

/** Ara durak: yolun üstünde kaybolmasın diye koyu zeminli, bayraklı ve adı yazan iğne. */
const BAYRAK = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.33 2q2 0 3.67-.67V14q-1.67.67-3.67.67C13 14.67 11 12.67 8 12.67a6 6 0 0 0-4 1.33"/></svg>`
export const araIkon = onbellekli(ad =>
  html(`<div class="wk-ara"><span>${BAYRAK}<b>${esc(ad.length > 22 ? ad.slice(0, 21) + "…" : ad)}</b></span></div>`),
)

const pin = (brand: string, ek: string, ic: string) => {
  const [bg, fg] = markaStili(brand)
  return `<div class="wk-mkw${ek}"><div class="wk-pin" style="--bg-b:${bg};--fg-b:${fg}"><span class="lb">${esc(shortName(brand))}</span>${ic}</div></div>`
}

/** Alternatif istasyon: ağın renginde, varış şarjını yazan iğne (%15'in altı uyarı renginde). */
const alt = onbellekli(k => {
  const [brand, v, d] = k.split("\u0000")
  return html(pin(brand, "", `<i class="pc${d === "1" ? " d" : ""}">%${v}</i>`))
})
export const altIkon = (o: Alt) => alt([o.x.s.brand, Math.round(o.v), o.v < 15 ? 1 : 0].join("\u0000"))

/** Yol üstü istasyonun yakınlaşınca gösterilen adı. */
export const adIkon = onbellekli(brand => html(pin(brand, " wk-nad", "")))

/** Takipte bulunulan yer; içindeki ok gidiş yönüne döner. */
export const KONUM_IKON: IkonAyar = {
  className: "",
  html: `<div class="wk-ben"><i></i></div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
}
