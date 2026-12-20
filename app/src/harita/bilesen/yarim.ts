// İstasyon detayı: özet (durum, fiyat, yakındakiler, Kampanyaları göster) ve altında kampanyalar (#dkamp'tan başlar).
// Telefonda yarım pencere özetin altında biter (altta yarım görünen bölüm kalmaz); özet büyüyüp küçülünce yeniden ölçülür.
import { useEffect, useRef } from "react"
import { E, genis, sheetDurum, yarimAyarla } from "../cekirdek/depo"

/** #dkamp'ın `ust` öğesinin tepesine uzaklığı (kaydırılmış içerik dahil). */
function dkampa(ust: HTMLElement | null) {
  const b = E.shb,
    k = document.getElementById("dkamp")
  return b && ust && k ? k.getBoundingClientRect().top - ust.getBoundingClientRect().top + b.scrollTop : 0
}

export function useYarimDetay() {
  const ozet = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const o = ozet.current,
      b = E.shb
    if (!o || !b) return
    const g = new ResizeObserver(() => yarimAyarla(Math.ceil(dkampa(E.sheet) + 10)))
    g.observe(o)
    return () => {
      g.disconnect()
      yarimAyarla(0)
      b.style.removeProperty("--kamp-ek")
    }
  }, [])
  return ozet
}

/** Kampanyaların başı listenin tepesine gelir: içerik yetmiyorsa altına o kadar boşluk (--kamp-ek) eklenir. */
function kaydir() {
  const b = E.shb
  if (!b) return
  b.style.removeProperty("--kamp-ek")
  const hedef = dkampa(b)
  const ek = hedef - b.scrollHeight + b.clientHeight
  if (ek > 0) b.style.setProperty("--kamp-ek", `${Math.ceil(ek)}px`)
  b.scrollTo({ top: hedef, behavior: "smooth" })
}

/** Kampanyaları göster: telefonda pencere tam açılır, geçiş (0,22 sn) bitince kampanyalar başa kayar. */
export function kampanyalariAc() {
  const dar = !genis()
  if (dar) sheetDurum("full")
  setTimeout(kaydir, dar ? 260 : 0)
}
