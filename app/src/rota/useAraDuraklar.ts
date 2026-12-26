// Ara duraklar ve kalıcı anahtarları (ortadaki silinince diğerlerinin alanı, açık listesi ve odağı karışmasın).
import { useRef, useState } from "react"
import { rotaIstegiOku } from "@/lib/rotaIstegi"
import type { Yer } from "@/motor/veri"

/** En çok ara durak sayısı. */
export const ARA_EN_COK = 3

export function useAraDuraklar() {
  const sayac = useRef(ARA_EN_COK)
  const [l, setL] = useState<{ y: Yer | null; k: number }[]>(() =>
    // Asistanda söylenen ara duraklar
    (rotaIstegiOku()?.ara ?? []).map((y, k) => ({ y, k })),
  )
  /** Yeni eklenen boş durağın anahtarı: alanı açık gelir. */
  const [yeni, setYeni] = useState(-1)
  return {
    l,
    yeni,
    ekle() {
      const k = sayac.current++
      setL(o => [...o, { y: null, k }])
      setYeni(k)
    },
    sec: (i: number, y: Yer | null) => setL(o => o.with(i, { ...o[i], y })),
    sil: (i: number) => setL(o => o.toSpliced(i, 1)),
    /** Listeyi baştan kurar ("Yoldayım": geçilenler çıkar). */
    koy: (yerler: Yer[]) => setL(yerler.map(y => ({ y, k: sayac.current++ }))),
  }
}
