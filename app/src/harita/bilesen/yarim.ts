// İstasyon detayı: özet (durum, fiyat, yakındakiler, Kampanyaları göster) ve altında kampanyalar (#dkamp'tan başlar).
// Telefonda yarım pencere özetin altında biter (altta yarım görünen bölüm kalmaz); özet büyüyüp küçülünce yeniden ölçülür.
import { useEffect, useRef } from "react"
import { E, M, genis, sheetDurum, yarimAyarla } from "../cekirdek/depo"

/** #dkamp'ın `ust` öğesinin tepesine uzaklığı (kaydırılmış içerik dahil). */
function dkampa(ust: HTMLElement | null) {
  const b = E.shb,
    k = document.getElementById("dkamp")
  return b && ust && k ? k.getBoundingClientRect().top - ust.getBoundingClientRect().top + b.scrollTop : 0
}

export function useYarimDetay() {
  const ozet = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const o = ozet.current
    if (!o) return
    const g = new ResizeObserver(() => {
      // Aşağı yuvarlanır: kampanyaların ilk pikseli altta görünmez
      // Tam açıkken "Kampanyaları göster" gizlidir: yarım yükseklik düğmeyle birlikte ölçülür
      if (genis() || M.s !== "full") yarimAyarla(Math.floor(dkampa(E.sheet)))
    })
    g.observe(o)
    return () => {
      g.disconnect()
      yarimAyarla(0)
    }
  }, [])
  return ozet
}

/** Kampanyaların başı listenin tepesine gelir (#dkamp en az liste boyu: kısa içerikte de kayabilir). */
function kaydir() {
  // Basılan düğme gizlendi: odak kaybolmasın
  document.getElementById("dkamp-h")?.focus({ preventScroll: true })
  E.shb?.scrollTo({ top: dkampa(E.shb), behavior: "smooth" })
}

/** Kampanyaları göster (yalnızca telefonda): pencere tam açılır, düğmenin yerini "Kampanyalar" başlığı alır, geçiş (0,22 sn) bitince kampanyalar başa kayar. */
export function kampanyalariAc() {
  sheetDurum("full")
  setTimeout(kaydir, 260)
}
