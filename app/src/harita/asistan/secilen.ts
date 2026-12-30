// Tek istasyon istendiğinde hangisinin açılacağı: dolu ya da arızalı olmayanların ilki.
import { mesafe } from "@/lib/konum"
import { M } from "../cekirdek/depo"
import { prep, referans } from "../cekirdek/hesap"
import { sirali } from "../cekirdek/suzme"
import type { HIst } from "../cekirdek/tipler"
import { kapaliMi, tamAd } from "./baska"
import type { Komut } from "./istek"
import { durumBekle } from "./komutSuz"
import { fiyatli, yollu } from "./uygun"

/** Sonucu istasyonun kendisi olan komutlar. */
export const TEK = new Set(["STATION_DETAILS", "LOW_BATTERY_ASSISTANCE"])

/** Tek istasyon aranan uzaklıklar, metre: ilkinde yoksa sonrakine bakılır. */
const UFUK = [10_000, 30_000, 100_000]

/** Haritada görünmese de çevredeki istasyonlar; fiyat aranıyorsa uzaklık da hesaba katılır. */
export function cevredekiler(uygun: (s: HIst) => boolean) {
  if (M.yol) return M.view.filter(uygun)
  const o = referans()
  for (const r of UFUK) {
    const l = M.filtered.filter(s => uygun(s) && mesafe(o, s) <= r).map(prep)
    if (l.length) return fiyatli() ? l.toSorted((x, y) => yollu(x) - yollu(y)) : sirali(l)
  }
  return M.view
}

export const acik = (x: HIst) => !kapaliMi(x)
/** Seçimden önce durumu sorulan istasyon sayısı. */
const SORULAN = 8
/** Söylenen istasyon olduğu gibi; "en yakın" ise durumu sorulur, dolu ya da arızalı olmayanlardan seçilir ve atlanan yazılır. */
export async function secilen(k: Komut, l: HIst[]) {
  if (TEK.has(k.niyet)) return { s: l[0], not: "" }
  const aday = cevredekiler(x => !x.pasif).slice(0, SORULAN)
  await durumBekle(aday)
  const s = cevredekiler(acik).find(acik)
  if (!s) return { s: l[0], not: "Uyan istasyonlar şu an dolu ya da arızalı." }
  return { s, not: aday[0] && kapaliMi(aday[0]) ? `${tamAd(aday[0])} şu an dolu ya da arızalı, atlandı.` : "" }
}
