// AVM içindeki istasyonlar: yalnızca AVM açıkken kullanılabilir (saatler tahminidir).
import { trAn, trDakika, trGun } from "@/lib/trSaat"
import type { Istasyon } from "../veri"

const AVM = /\bavm\b|al[ıi][şs]veri[şs] merkez|\bmall\b|outlet|shopping/i
const ACILIS = 10

export const avmMi = (s: Istasyon) => AVM.test([s.name, s.tesis].join(" "))

/** Kapanış saati: yaz aylarında (Haziran–Eylül) 23, diğerlerinde 22. */
function avmKap(ms: number) {
  const a = trAn(ms).getUTCMonth()
  return a >= 5 && a <= 8 ? 23 : 22
}

/** Varış (v) ve çıkış (c) aynı gün, AVM'nin açık saatleri içinde mi. */
export const avmAcik = (v: number, c: number) =>
  trGun(v) === trGun(c) && trDakika(v) >= ACILIS * 60 && trDakika(c) <= avmKap(v) * 60

export const avmTxt = (ms: number) => `AVM: ${ACILIS}:00–${avmKap(ms)}:00 açık (tahmini)`
