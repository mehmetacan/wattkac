// AVM içindeki istasyonlar yalnızca açıkken kullanılabilir: istasyonun kendi açılış saati, yoksa tahmini AVM saatleri.
import { trAn, trDakika, trGun } from "@/lib/trSaat"
import type { Istasyon } from "../veri"

type Yer = Pick<Istasyon, "name" | "tesis" | "tags">
/** Açılış ve kapanış, gün içindeki dakika. */
type Saatler = { ac: number; kap: number }

const AVM = /\bavm\b|al[ıi][şs]veri[şs] merkez|\bmall\b|outlet|shopping/i
const ACILIS = 10
const GUN_DK = 24 * 60

const avmMi = (s: Yer) => AVM.test([s.name, s.tesis].join(" "))

/** Kapanış saati: yaz aylarında (Haziran–Eylül) 23, diğerlerinde 22. */
function avmKap(ms: number) {
  const a = trAn(ms).getUTCMonth()
  return a >= 5 && a <= 8 ? 23 : 22
}

const HER_GUN = /^(?:Mo-Su )?(\d\d:\d\d)-(\d\d:\d\d)$/
const dakika = (x = "") => Number(x.slice(0, 2)) * 60 + Number(x.slice(3))
/** İstasyonun kendi açılış saati ("24/7", "08:00-22:00"); gün gün değişen ya da okunamayan saatte yoktur. */
function kendiSaati(s: Yer): Saatler | null {
  const h = s.tags.opening_hours?.trim() ?? ""
  if (h === "24/7") return { ac: 0, kap: GUN_DK }
  const [, a, k] = HER_GUN.exec(h) ?? []
  const saat = { ac: dakika(a), kap: dakika(k) }
  return saat.kap > saat.ac ? saat : null
}

const saatler = (s: Yer, ms: number): Saatler => kendiSaati(s) ?? { ac: ACILIS * 60, kap: avmKap(ms) * 60 }

/** İstasyon AVM'de ve varış (v) ile çıkış (c) arasında kapalı mı. */
export function avmKapali(s: Yer, v: number, c: number) {
  if (!avmMi(s)) return false
  const { ac, kap } = saatler(s, v)
  if (kap - ac >= GUN_DK) return false
  return trGun(v) !== trGun(c) || trDakika(v) < ac || trDakika(c) > kap
}

/** AVM'de ve saatleri sınırlı (7/24 açık değil). */
export const avmSaatli = (s: Yer) => avmMi(s) && kendiSaati(s)?.kap !== GUN_DK

const yaz = (dk: number) => `${String(Math.floor(dk / 60)).padStart(2, "0")}:${String(dk % 60).padStart(2, "0")}`
/** AVM'deki istasyonun açık olduğu saatler; AVM'de değilse boş. */
export function avmTxt(s: Yer, ms: number) {
  if (!avmMi(s)) return ""
  const { ac, kap } = saatler(s, ms)
  if (kap - ac >= GUN_DK) return "AVM: 7/24 açık"
  return `AVM: ${yaz(ac)}–${yaz(kap)} açık${kendiSaati(s) ? "" : " (tahmini)"}`
}
