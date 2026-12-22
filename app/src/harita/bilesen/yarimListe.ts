// Telefonda alt pencere yarım açıkken yalnızca süzgeçler görünür: pencere "Listele" düğmesinin altında biter (altta yarım
// istasyon kartı kalmaz). Süzgeçlerin yüksekliği değişince (yazı boyutu, satır sayısı) yeniden ölçülür.
import { useEffect, type RefObject } from "react"
import { E, yarimAyarla } from "../cekirdek/depo"

/** Son ölçü: detaydan listeye dönünce hazır olsun. */
let son = 0

export function useYarimListe(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    yarimAyarla(son)
    const g = new ResizeObserver(() => {
      const dugme = el.querySelector<HTMLElement>(".ltum")
      if (!dugme || !E.shb) return
      // Tam sayı ölçüler: kayma sürerken ekran konumundan ölçülürse 1 piksel oynar ve bütün harita yeniden hesaplanır
      son = E.shb.offsetTop + el.offsetHeight + dugme.offsetHeight
      if (son > 0) yarimAyarla(son)
    })
    g.observe(el)
    return () => {
      g.disconnect()
      yarimAyarla(0)
    }
  }, [ref])
}
