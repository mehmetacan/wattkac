// İki planın farkı: yol ne kadar uzar, varış ne kadar gecikir.
import { adet, sure } from "@/lib/bicim"
import type { Durum, Plan } from "@/motor/plan"

export type Planli = { D: Durum; plan: Plan | null }
/** Eklenen yol, km ve geciken varış, dk; eksi değer kısalma ve erken varıştır. */
export type Fark = { km: number; dk: number }

/** Güzergâhın uzunluğu ve duraklara sapmalar, km. */
const toplamKm = ({ D, plan }: Planli) => D.y.km + (plan?.dur.reduce((t, z) => t + z.x.det, 0) ?? 0) / 1000

/** Yeni planın eskisine göre farkı; biri çıkmadıysa null. */
export const farki = (eski: Planli, yeni: Planli): Fark | null =>
  eski.plan && yeni.plan
    ? { km: toplamKm(yeni) - toplamKm(eski), dk: (yeni.plan.varis_t - eski.plan.varis_t) / 60_000 }
    : null

const DK_AYNI = 2
const kmYazi = (n: number) => {
  const m = Math.round(n)
  if (!m) return "yol uzamıyor"
  return `yol ${adet(Math.abs(m))} km ${m > 0 ? "uzuyor" : "kısalıyor"}`
}
const dkYazi = (n: number) => {
  if (Math.abs(n) < DK_AYNI) return "aynı saatte varıyorsun"
  return `${sure(Math.round(Math.abs(n)))} ${n > 0 ? "geç" : "erken"} varıyorsun`
}
/** "yol 4 km uzuyor, 12 dk geç varıyorsun". */
export const farkSozu = (f: Fark | null) => (f ? `${kmYazi(f.km)}, ${dkYazi(f.dk)}` : "")
