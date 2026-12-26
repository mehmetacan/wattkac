// Şarj tutarı: liste fiyatı, kasada düşen indirim ve sonradan gelen bonus ayrı ayrı yazılır; bonus nakit indirim gibi gösterilmez.
import { tl } from "@/lib/bicim"
import { campRate, type Kamp } from "@/motor/kampanya"

const tutarlar = (r: RegExp, t = "") => [...t.matchAll(r)].map(m => parseFloat(m[1].replaceAll(".", "")))
const EN_AZ = /(\d[\d.]*)\s*TL(?:\s*\+| ve üzeri|\s*[–-]\s*\d[\d.]*\s*TL)/gi
const ALTI = /(\d[\d.]*)\s*TL altı/gi
const EN_COK = /(?:en fazla|toplam|ayda|başına)\s*(\d[\d.]*)\s*TL/gi

/**
 * Kampanyanın bu tutarda bir kez kazandırdığı, TL; tutar kampanyanın aralığında değilse nedeni. Yüzdede yazılı üst sınırların en küçüğü uygulanır.
 * Tutarı kesin çıkarılamayan kampanyada (mil, sabit fiyat duyurusu) 0.
 */
function kazanc(c: Kamp, tutar: number) {
  const oran = campRate(c) ?? 0
  const [esik = 0] = tutarlar(EN_AZ, c.det)
  const [ust = Infinity] = tutarlar(ALTI, c.det)
  if (tutar < esik) return { yok: `en az ${tl(esik)} harcama gerekir` }
  if (tutar >= ust) return { yok: `${tl(ust)} altındaki harcamada geçerli` }
  if (!c.big?.includes("%")) return { v: oran * esik }
  return { v: Math.min(tutar * oran, ...tutarlar(EN_COK, c.det)) }
}

/** Kasada ödenecek tutar ve kampanyanın buna etkisi; cümle cümle. */
export function maliyetYaz(kasada: number, liste: number, c: Kamp | null) {
  const l = [liste > kasada ? `Kasada yaklaşık ${tl(kasada)} (ağ indirimsiz ${tl(liste)}).` : `Yaklaşık ${tl(kasada)}.`]
  if (!c) return l
  const k = kazanc(c, kasada)
  const ad = `${c.kurum}, ${c.big}`
  if (k.yok) return [...l, `${ad}: ${k.yok}, bu tutarda kazanılmaz.`]
  if (!k.v) return l
  const net = tl(kasada - k.v)
  if (/indirim/i.test(c.big ?? "")) l.push(`${ad}: indirim uygulanırsa ${net}.`)
  else l.push(`${ad}: ${tl(k.v)} sonradan geri gelir; kasada ödenen değişmez, tahmini etkin maliyet ${net}.`)
  return [...l, `Koşul: ${c.det ?? ""}${c.join ? ` · ${c.join}` : ""}. Katıldığın ve kalan sınırın bilinmiyor.`]
}
