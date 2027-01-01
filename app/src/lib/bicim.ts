// Türkçe sayı, süre ve saat biçimleri.
import { trAn, trGunBasi } from "./trSaat"
export const adet = (n: number) => Math.round(n).toLocaleString("tr-TR")
export const sayi = (n: number, k = 2) =>
  n.toLocaleString("tr-TR", {
    minimumFractionDigits: k,
    maximumFractionDigits: k,
  })
export const vg = (n: number) =>
  n.toLocaleString("tr-TR", {
    maximumFractionDigits: 1,
    minimumFractionDigits: 1,
  })
/** En çok bir ondalık, gereksiz sıfırsız: 60 → "60", 58.25 → "58,3". */
export const kisaOndalik = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",")
export const tl = (n: number) => adet(n) + " TL"
/** Dakikayı "1 sa 25 dk" biçiminde yazar. */
export function sure(dk: number) {
  const s = Math.floor(dk / 60)
  const d = Math.round(dk % 60)
  if (!s) return `${d} dk`
  return d ? `${s} sa ${d} dk` : `${s} sa`
}

/** Türkiye saatini yazar; t0'dan sonraki günlerde "yarın" ya da tarih eklenir. */
export function saat(ms: number, t0: number) {
  const d = trAn(ms)
  const s = d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })
  const g = Math.round((trGunBasi(ms) - trGunBasi(t0)) / 864e5)
  if (g === 0) return s
  if (g === 1) return `yarın ${s}`
  return `${d.toLocaleDateString("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" })} ${s}`
}
export const km = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${vg(m / 1000)} km`)

export const AY = [
  "Ocak",
  "Şubat",
  "Mart",
  "Nisan",
  "Mayıs",
  "Haziran",
  "Temmuz",
  "Ağustos",
  "Eylül",
  "Ekim",
  "Kasım",
  "Aralık",
]
/** "2026-12-17" → "17 Aralık 2026"; biçim tutmazsa boş. */
export function tarih(s?: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || "")
  return m ? `${+m[3]} ${AY[+m[2] - 1]} ${m[1]}` : ""
}
/** Harita uzaklığı: 10 m'ye yuvarlı (en az 10 m) ya da km (10 km altında bir ondalık). */
export const uzaklik = (m: number) =>
  m < 1000
    ? `${Math.max(10, Math.round(m / 10) * 10)} m`
    : `${(m / 1000).toFixed(m < 10000 ? 1 : 0).replace(".", ",")} km`
