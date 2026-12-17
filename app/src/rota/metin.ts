// Plan panelinde ve haritada ortak yazılar.
import { km } from "@/lib/bicim"
import type { Aday, Plan, Yol } from "@/motor/plan"

/** İstasyona sapma: gerçek (/api/sapma) ya da yola uzaklıktan yaklaşık. */
export function sapmaYazisi(x: Aday) {
  if (x.gercek) return x.det < 100 ? "sapma yok" : `+${km(x.det)} · +${Math.max(1, Math.round(x.detDk - 2))} dk sapma`
  return x.off < 150 ? "yolun yanında" : `yola ${km(x.off)} (≈ +${km(x.det)})`
}

/** Alternatifin duraktan önce mi sonra mı olduğu. */
export function farkYazisi(fark: number) {
  if (Math.abs(fark) < 1000) return "aynı yerde"
  return fark > 0 ? `${km(fark)} sonra` : `${km(-fark)} önce`
}

export const gucYazisi = (x: Aday) => (x.kwYok ? "gücü bilinmiyor" : `DC ${Math.round(x.kw)} kW`)

const ll = (y: { lat: number; lon: number }) => `${y.lat.toFixed(5)},${y.lon.toFixed(5)}`

/** Google Haritalar yol tarifi: şarj durakları ve ara duraklar yol üzerindeki sırasıyla (ara durak atlanırsa başka yoldan götürür). */
export function googleUrl(yol: Yol, pl: Plan) {
  const wp = [
    ...pl.dur.map(z => ({ k: z.x.pos, y: ll(z.x.s) })),
    ...yol.nok.slice(1, -1).map((y, i) => ({ k: yol.kum[yol.ara[i]] ?? 0, y: ll(y) })),
  ]
    .toSorted((a, b) => a.k - b.k)
    .map(o => o.y)
  const ara = wp.length ? `&waypoints=${encodeURIComponent(wp.join("|"))}` : ""
  return `https://www.google.com/maps/dir/?api=1&origin=${ll(yol.nok[0])}&destination=${ll(yol.nok[yol.nok.length - 1])}${ara}&travelmode=driving`
}
