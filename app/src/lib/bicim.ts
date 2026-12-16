// Türkçe biçimler (sitedeki fmtAdet / fmtNum / sureAd / rpSaat ile aynı)
export const adet = (n: number) => Math.round(n).toLocaleString("tr-TR")
export const sayi = (n: number, k = 2) => n.toLocaleString("tr-TR", { minimumFractionDigits: k, maximumFractionDigits: k })
export const vg = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 1, minimumFractionDigits: 1 })
export const tl = (n: number) => adet(n) + " TL"
export function sure(dk: number) {
  const s = Math.floor(dk / 60), d = Math.round(dk % 60)
  return s ? (d ? `${s} sa ${d} dk` : `${s} sa`) : `${d} dk`
}
export function saat(ms: number, t0: number) {
  const d = new Date(ms), s = d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })
  const g = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(t0).setHours(0, 0, 0, 0)) / 864e5)
  return g === 0 ? s : g === 1 ? `yarın ${s}` : `${d.toLocaleDateString("tr-TR", { day: "numeric", month: "short" })} ${s}`
}
export const km = (m: number) => m < 1000 ? `${Math.round(m / 10) * 10} m` : `${vg(m / 1000)} km`
export const pretty = (n: string) => n && n === n.toLocaleLowerCase("tr") ? n.charAt(0).toLocaleUpperCase("tr") + n.slice(1) : n
// çevre bit maskesi (istasyonlar.json → y)
const CEVRE: [number, string, string][] = [[1, "🛒", "Market"], [4, "🍽️", "Restoran"], [8, "☕", "Kafe"], [16, "⛽", "Akaryakıt"], [32, "🛍️", "AVM"], [64, "🕌", "Mescit"]]
export const cevre = (y: number) => CEVRE.filter(([b]) => y & b)
