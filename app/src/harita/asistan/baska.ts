// "Burası dolu, başka bul", "bu istasyonu değiştir": açık istasyonun yerine çevresindeki bir başkası; süzgeçler korunur.
import { uzaklik } from "@/lib/bicim"
import { mesafe } from "@/lib/konum"
import { pretty } from "@/lib/metin"
import { durum } from "@/motor/durum"
import { M } from "../cekirdek/depo"
import { gosterilenFiyat, prep } from "../cekirdek/hesap"
import type { HIst } from "../cekirdek/tipler"
import type { Komut } from "./istek"
import { durumBekle, suz } from "./komutSuz"

type Ist = Pick<HIst, "brand" | "name">
export const ad = (s: Ist) => pretty(s.brand) || s.name
export const tamAd = (s: Ist) => (pretty(s.name).startsWith(ad(s)) ? pretty(s.name) : `${ad(s)} ${pretty(s.name)}`)
export const kapaliMi = (s: HIst) => s.pasif || ["dolu", "ariza"].includes(durum(s) ?? "")

const UFUK = [10_000, 30_000, 100_000]
const SORULAN = 8
/** Arka arkaya "başka bul" denince önerilenlere geri dönülmez. */
const gecilen = new Set<string>()
let son = ""

type Deger = (x: HIst) => number
const fiyat: Deger = x => gosterilenFiyat(prep(x)) ?? Infinity
const SIRA: Record<string, Deger | undefined> = { ucuz: fiyat, kamp: fiyat, guc: x => -(x.kw ?? 0) }
/** Söylenen sıraya göre; söylenmediyse açık istasyona yakınlığa göre. */
function sirala(k: Komut, s: HIst, l: HIst[]) {
  const f = SIRA[k.sira ?? ""] ?? (x => mesafe(s, x))
  return l.toSorted((x, y) => f(x) - f(y))
}

/** Yerine geçecek istasyon: dolu ya da arızalı olmadığı bilinen, en yakın çevredeki; yoksa undefined. */
export async function baskaBul(k: Komut, s: HIst) {
  if (s.id !== son) gecilen.clear()
  gecilen.add(s.id)
  suz(k, false)
  const aday = M.filtered.filter(x => !x.pasif && !gecilen.has(x.id) && (x.hasDc || !s.hasDc))
  const cevre = UFUK.map(r => aday.filter(x => mesafe(s, x) <= r)).find(l => l.length) ?? []
  const l = sirala(k, s, cevre).slice(0, SORULAN)
  await durumBekle(l)
  const y = l.find(x => !kapaliMi(x))
  if (y) son = y.id
  return y
}

const DURUM = "Şu an müsait."
/** Neden ve nereye geçildiği. */
export const baskaYazi = (s: HIst, y: HIst) =>
  `${tamAd(s)} yerine ${tamAd(y)}, ${uzaklik(mesafe(s, y))} ötede. ${durum(y) === "bos" ? DURUM : "Müsait olduğu bilinmiyor."}`
