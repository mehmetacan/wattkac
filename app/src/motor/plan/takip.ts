// Yolda takip: ilerlenen metreye göre sıradaki şarj durağı, kalan yol ve tahmini varış. Ağa ya da yapay zekâya gidilmez.
import { gerideMi } from "@/lib/ilerleme"
import { at } from "./enerji"
import type { Durak, Durum, Plan } from "./tipler"

export type Siradaki = {
  /** Plandaki sırası (0'dan). */
  i: number
  z: Durak
  /** Yol boyunca kalan, metre ve sürüş süresi, dk. */
  m: number
  dk: number
}
export type TakipHali = {
  siradaki: Siradaki | null
  /** Varışa kalan yol, metre. */
  m: number
  /** Kalan sürüş ve şarjla tahmini varış anı, ms. */
  varis_t: number
  vardi: boolean
}

/** Durağa bu kadar kalınca gelindi sayılır, metre. */
export const YANINDA_M = 150
/** Varışa bu kadar kalınca yolculuk biter, metre. */
const VARIS_M = 300

/** ilk: baştan ilerlenen metre; dog: konumun hata payı, metre; t: ölçüldüğü an. */
type Yer = { ilk: number; dog: number; t: number }
export function takipHesapla({ y, en }: Pick<Durum, "y" | "en">, plan: Plan, { ilk, dog, t }: Yer) {
  const dk = (m: number) => Math.max(0, at(en.T, m) - at(en.T, ilk)) / 60
  const i = plan.dur.findIndex(z => !gerideMi(z.x.pos - ilk, dog))
  const kalan = i < 0 ? [] : plan.dur.slice(i)
  const z = kalan[0]
  const mola = kalan.reduce((x, d) => x + (d.cik_t - d.var_t) / 60_000 + d.x.detDk, 0)
  const hal: TakipHali = {
    siradaki: z ? { i, z, m: Math.max(0, z.x.pos - ilk), dk: dk(z.x.pos) } : null,
    m: Math.max(0, y.L - ilk),
    vardi: !z && y.L - ilk <= VARIS_M,
    varis_t: t + (dk(y.L) + mola) * 60_000,
  }
  return hal
}
