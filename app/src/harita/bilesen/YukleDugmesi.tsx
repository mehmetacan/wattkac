// Android'de haritanın sağ üstünde, profil resminin altında "ana ekrana ekle" düğmesi; iPhone kurulumu desteklemediği için gösterilmez.
import { U } from "@/components/simge"
import { kur, kuruluAcik, useKurulumIstegi } from "@/lib/kurulum"

const ANDROID = /android/i.test(navigator.userAgent)

export function YukleDugmesi() {
  const istek = useKurulumIstegi()
  if (!ANDROID || !istek || kuruluAcik()) return null
  return (
    <button
      type="button"
      className="ov mbtn ykl"
      title="Ana ekrana ekle"
      aria-label="WattKaç'ı ana ekrana ekle"
      onClick={() => void kur()}
    >
      <U id="s-yukle" />
    </button>
  )
}
