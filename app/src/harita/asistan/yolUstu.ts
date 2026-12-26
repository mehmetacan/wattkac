// Taslağın haritada çalıştırılması: yol üstü kurulur, menzil ve yakındaki yer süzgeci uygulanır.
import { M, degisti, setMsg, sheetDurum } from "../cekirdek/depo"
import { bastan } from "../cekirdek/suzme"
import type { Yer, Yol } from "../cekirdek/tipler"
import { yerAc } from "../cekirdek/yer"
import type { Taslak } from "./taslak"
import { musaitSuz, siraSec, suz } from "./komutSuz"
import { yolKur } from "../cekirdek/yol"

const SAPMA_BEKLE_MS = 20_000
const YOKLAMA_MS = 400
const UYARI_MS = 12_000
/** Bundan kısa bilgi iletisi çabuk kapanır. */
const KISA = 80
const KISA_MS = 4000

/** Yolun sapma hesapları bitince true; o arada yol değiştiyse ya da süre dolduysa false. */
async function sapmaBitti(y: Yol | null, son = Date.now() + SAPMA_BEKLE_MS): Promise<boolean> {
  if (!y || M.yol !== y || Date.now() > son) return false
  if (!y.bek) return true
  await new Promise(ok => setTimeout(ok, YOKLAMA_MS))
  return sapmaBitti(y, son)
}

/** Haritadaki ileti; kotu: uyarı rengiyle. */
export function uyar(t: string, kotu = true) {
  setMsg(t, true)
  const m = { t, bad: kotu }
  M.msg = m
  setTimeout(
    () => {
      if (M.msg === m) setMsg("")
    },
    kotu || t.length > KISA ? UYARI_MS : KISA_MS,
  )
}

/** Hiç istasyon kalmadıysa: önce yer koşulu bırakılır, yine yoksa ne yapılacağı yazılır. */
function bosKaldiysa(menzil: number | null) {
  if (M.filtered.length) return
  if (M.f.cevre) {
    M.f = { ...M.f, cevre: 0 }
    bastan()
    if (M.filtered.length)
      return uyar("İstediğin yerin yakınında istasyon yok; yol üstündeki diğer istasyonlar gösteriliyor.")
  }
  const nerede = menzil ? `Önündeki ${menzil} km'de` : "Bu yolda"
  uyar(
    `${nerede} süzgeçlerine uyan istasyon yok. Sapma sınırını artır ya da konum düğmesiyle en yakın istasyonlara bak.`,
  )
  sheetDurum("half")
}

/** Yol üstü kurulur; komuttaki öbür koşullar da (ağ, güç, sapma, kampanya) uygulanır. */
export async function yolUstuGoster({ a, menzil, komut: k }: Taslak, y: Yer, not: string) {
  yerAc(y)
  M.f = { ...M.f, cevre: 0, zincir: new Set(), ek: null }
  degisti()
  const onceki = M.yol
  await yolKur(y, { menzil, bas: a ?? undefined, kor: k.sapmaKm ? k.sapmaKm * 1000 : undefined })
  // Konum izni yoksa ya da varış çok yakınsa yol kurulmaz: nedeni yer kartında yazar
  if (M.yol === onceki) return
  M.sort = siraSec(k) ?? M.sort
  suz(k, false)
  if (!(await sapmaBitti(M.yol))) return
  bastan()
  if (k.musait && !(await musaitSuz())) uyar("Şu an müsait olduğu bilinen istasyon yok; hepsi gösteriliyor.")
  if (not) uyar(not)
  bosKaldiysa(menzil)
}
