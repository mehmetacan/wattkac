// Taslağın haritada çalıştırılması: yol üstü kurulur, menzil ve yakındaki yer süzgeci uygulanır.
import { M, degisti, setMsg, sheetDurum } from "../cekirdek/depo"
import { bastan } from "../cekirdek/suzme"
import type { Yer, Yol } from "../cekirdek/tipler"
import { yerAc } from "../cekirdek/yer"
import type { Taslak } from "./taslak"
import { musaitSuz, siraSec, suz } from "./komutSuz"
import { yolAltSec, yolKur } from "../cekirdek/yol"

const SAPMA_BEKLE_MS = 20_000
const YOKLAMA_MS = 400
const UYARI_MS = 12_000
/** Bundan kısa bilgi iletisi çabuk kapanır. */
const KISA = 80
const KISA_MS = 4000
/** Düğmeli öneri okunup dokunulabilsin. */
const ONERI_MS = 20_000
const sure = (t: string, kotu: boolean) => (kotu || t.length > KISA ? UYARI_MS : KISA_MS)

/** Yolun sapma hesapları bitince true; o arada yol değiştiyse ya da süre dolduysa false. */
export async function sapmaBitti(y: Yol | null, son = Date.now() + SAPMA_BEKLE_MS): Promise<boolean> {
  if (!y || M.yol !== y || Date.now() > son) return false
  if (!y.bek) return true
  await new Promise(ok => setTimeout(ok, YOKLAMA_MS))
  return sapmaBitti(y, son)
}

/** Haritadaki ileti; kotu: uyarı rengiyle, oneri: düğmeyle açılan istasyon. */
export function uyar(t: string, kotu = true, oneri?: string) {
  setMsg(t, true)
  const m = { t, bad: kotu, oneri }
  M.msg = m
  setTimeout(
    () => {
      if (M.msg === m) setMsg("")
    },
    oneri ? ONERI_MS : sure(t, kotu),
  )
}

/** Plandan haritaya taşınan yolculuk: varış, (bulunulan yer değilse) başlangıç, sapma sınırı ve seçili güzergâh. */
export type Devir = { yer: Yer; bas?: Yer; kor: number; ai?: number }
let devir: Devir | undefined
export const devret = (d?: Devir) => {
  devir = d
}
export const devirVar = () => !!devir
/** Taşınan yolculuk haritada kurulur; cümle ondan sonra çalışır. */
export async function devral() {
  const d = devir
  devir = undefined
  if (!d) return
  yerAc(d.yer)
  await yolKur(d.yer, d)
  yolAltSec(d.ai ?? 0)
  await sapmaBitti(M.yol)
}

/** Kurulan yol istenen yere mi. Konum izni yoksa ya da varış çok yakınsa yol kurulmaz (nedeni yer kartında yazar). */
const buYol = (yol: typeof M.yol, onceki: typeof M.yol, y: Yer) =>
  !!yol && yol !== onceki && yol.yer.lat === y.lat && yol.yer.lon === y.lon

async function musaitlik(k: Taslak["komut"]) {
  if (k.musait && !(await musaitSuz())) uyar("Şu an müsait olduğu bilinen istasyon yok; hepsi gösteriliyor.")
}

/** Yol üstü kurulur; komuttaki öbür koşullar da (ağ, güç, sapma, kampanya) uygulanır. */
export async function yolUstuGoster({ a, menzil, komut: k }: Taslak, y: Yer, not: string) {
  yerAc(y)
  M.f = { ...M.f, cevre: 0, zincir: new Set(), ek: null }
  degisti()
  const onceki = M.yol
  await yolKur(y, { menzil, bas: a ?? undefined, kor: k.sapmaKm ? Math.round(k.sapmaKm * 1000) : undefined })
  const yol = M.yol
  // Beklerken başka yere yol istendiyse geç gelen yanıt onun süzgeçlerini değiştirmez
  if (!yol || !buYol(yol, onceki, y)) return
  M.sort = siraSec(k) ?? M.sort
  suz(k, false)
  if (!(await sapmaBitti(yol))) return
  bastan()
  await musaitlik(k)
  if (not) uyar(not)
  // Koşullar kendiliğinden bırakılmaz: nedeni ve önerisi yarım pencerede yazar
  if (!M.filtered.length) sheetDurum("half")
}
