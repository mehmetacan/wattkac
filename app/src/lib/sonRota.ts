// Son rota planı: yalnızca bu cihazda saklanır, uygulama kapanınca kaldığı yerden açılır. Konum geçmişi tutulmaz.
import { jsonOku, jsonYaz } from "./depo"
import type { Kosul } from "./rotaIstegi"
import type { Ayar, Tur, Yol } from "@/motor/plan/tipler"
import type { Yer } from "@/motor/veri"

const ANAHTAR = "wk.rota.son"
const SURUM = 1
const GUN_MS = 86_400_000
const EN_ESKI_MS = 14 * GUN_MS

/** Yol, istasyonlara uzaklıkları olmadan: onlar açılışta güncel istasyonlarla yeniden bulunur. */
export type SakliYol = Omit<Yol, "m" | "kum" | "L">
export type SonRota = {
  v: typeof SURUM
  /** Son değişiklik, ms. */
  t: number
  /** Yol takip ediliyordu. */
  takip: boolean
  arac: string
  /** Formdaki başlangıç; null ise bulunulan yer. */
  a: Yer | null
  ay: Ayar
  tur: Tur
  kosul: Kosul
  zorla: string[]
  haric: string[]
  yol: SakliYol
}

const gecerli = (x: unknown): x is SonRota => {
  const k = x as Partial<SonRota> | null
  return k?.v === SURUM && !!k.t && Date.now() - k.t < EN_ESKI_MS && (k.yol?.nok.length ?? 0) > 1 && !!k.ay && !!k.kosul
}

/** Metin değişmedikçe aynı nesne döner (useSyncExternalStore). */
let son: { x: SonRota | null } | null = null
const dinleyen = new Set<() => void>()
const duyur = () => {
  son = null
  for (const f of dinleyen) f()
}

export function sonRotaOku(): SonRota | null {
  if (!son) {
    const x = jsonOku(ANAHTAR)
    son = { x: gecerli(x) ? x : null }
  }
  return son.x
}
export function sonRotaYaz(r: Omit<SonRota, "v" | "t">) {
  jsonYaz(ANAHTAR, { v: SURUM, t: Date.now(), ...r })
  duyur()
}
export function sonRotaSil() {
  jsonYaz(ANAHTAR, null)
  duyur()
}
export function sonRotaDinle(f: () => void) {
  dinleyen.add(f)
  return () => void dinleyen.delete(f)
}

/** Takip açıkken bırakılan yolculuk; bir günden eskiyse yolculuk bitmiş sayılır. */
export function surenYolculuk() {
  const r = sonRotaOku()
  return r?.takip && Date.now() - r.t < GUN_MS ? r : null
}
export const varisAdi = ({ yol }: SonRota) => yol.nok[yol.nok.length - 1].ad
