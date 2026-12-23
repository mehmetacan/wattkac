// Şarj tutarı: liste fiyatı, kasada düşen indirim ve sonradan gelen bonus ayrı ayrı yazılır; bonus nakit indirim gibi gösterilmez.
import { tl } from "@/lib/bicim"
import { campRate, type Kamp } from "@/motor/kampanya"

const tutarOku = (r: RegExp, t = "") => {
  const m = r.exec(t)
  return m ? parseFloat(m[1].replace(/\./g, "")) : null
}

/**
 * Kampanyanın bu tutarda bir kez kazandırdığı, TL; en az tutar tutmuyorsa o tutar. Yüzdede yazılı üst sınır uygulanır.
 * Tutarı kesin çıkarılamayan kampanyada (mil, sabit fiyat duyurusu) 0.
 */
function kazanc(c: Kamp, tutar: number) {
  const oran = campRate(c) ?? 0
  const esik = tutarOku(/(\d[\d.]*)\s*TL\s*\+/i, c.det)
  if (esik !== null && tutar < esik) return { esik }
  if (!c.big?.includes("%")) return { v: oran * (esik ?? 0) }
  return { v: Math.min(tutar * oran, tutarOku(/(?:en fazla|toplam|ayda)\s*(\d[\d.]*)\s*TL/i, c.det) ?? Infinity) }
}

/** Kasada ödenecek tutar ve kampanyanın buna etkisi; cümle cümle. */
export function maliyetYaz(kasada: number, liste: number, c: Kamp | null) {
  const l = [liste > kasada ? `Kasada yaklaşık ${tl(kasada)} (ağ indirimsiz ${tl(liste)}).` : `Yaklaşık ${tl(kasada)}.`]
  if (!c) return l
  const k = kazanc(c, kasada)
  const ad = `${c.kurum}, ${c.big}`
  if (k.esik) return [...l, `${ad}: en az ${tl(k.esik)} harcama gerekir, bu tutarda kazanılmaz.`]
  if (!k.v) return l
  const net = tl(kasada - k.v)
  if (/indirim/i.test(c.big ?? "")) l.push(`${ad}: indirim uygulanırsa ${net}.`)
  else l.push(`${ad}: ${tl(k.v)} sonradan geri gelir; kasada ödenen değişmez, tahmini etkin maliyet ${net}.`)
  return [...l, `Koşul: ${c.det ?? ""}${c.join ? ` · ${c.join}` : ""}. Katıldığın ve kalan sınırın bilinmiyor.`]
}
