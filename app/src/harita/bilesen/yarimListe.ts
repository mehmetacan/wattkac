// Telefonda alt pencere yarım açıkken yalnızca süzgeçler görünür: pencere "Listele" düğmesinin altında biter (altta yarım
// istasyon kartı kalmaz). Süzgeçlerin (yazı boyutu, satır sayısı) ya da listenin üstündekilerin (menzil çubuğu) yüksekliği
// değişince yeniden ölçülür.
import { useEffect, type RefObject } from "react"
import { E, yarimAyarla } from "../cekirdek/depo"

/** Son ölçü: detaydan listeye dönünce hazır olsun. */
let son = 0
/** Süzgeçler ekrandayken ölçüm; listenin üstündekiler değişince useTutamak çağırır. */
let olc: (() => void) | null = null
export const yarimOlc = () => olc?.()

export function useYarimListe(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    yarimAyarla(son)
    olc = () => {
      const dugme = el.querySelector<HTMLElement>(".ltum")
      if (!dugme || !E.shb) return
      // Tam sayı ölçüler: kayma sürerken ekran konumundan ölçülürse 1 piksel oynar ve bütün harita yeniden hesaplanır
      son = E.shb.offsetTop + el.offsetHeight + dugme.offsetHeight
      if (son > 0) yarimAyarla(son)
    }
    const g = new ResizeObserver(olc)
    g.observe(el)
    // Boş sonuçta düğmenin yerini öneri alır: yüksekliği değişir
    const alt = el.querySelector(".ltum")
    if (alt) g.observe(alt)
    return () => {
      olc = null
      g.disconnect()
      yarimAyarla(0)
    }
  }, [ref])
}
