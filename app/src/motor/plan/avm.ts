// AVM içindeki istasyonlar: yalnızca AVM açıkken kullanılabilir (saatler tahminidir).
import type { Istasyon } from "../veri"

const AVM = /\bavm\b|al[ıi][şs]veri[şs] merkez|\bmall\b|outlet|shopping/i
const ACILIS = 10

export const avmMi = (s: Istasyon) => AVM.test([s.name, s.tesis].join(" "))

/** Kapanış saati: yaz aylarında (Haziran–Eylül) 23, diğerlerinde 22. */
function avmKap(ms: number) {
  const a = new Date(ms).getMonth()
  return a >= 5 && a <= 8 ? 23 : 22
}

const saat = (d: Date) => d.getHours() + d.getMinutes() / 60

/** Varış (v) ve çıkış (c) aynı gün, AVM'nin açık saatleri içinde mi. */
export function avmAcik(v: number, c: number) {
  const a = new Date(v)
  const b = new Date(c)
  return a.toDateString() === b.toDateString() && saat(a) >= ACILIS && saat(b) <= avmKap(v)
}

export const avmTxt = (ms: number) => `AVM: ${ACILIS}:00–${avmKap(ms)}:00 açık (tahmini)`
