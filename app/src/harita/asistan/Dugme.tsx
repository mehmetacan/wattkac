// Asistan penceresi ve masaüstündeki düğmesi (telefonda düğme alt çubuğun ortasındadır): yalnızca sunucuda asistan açıksa
// çizilir; pencere ilk açılışta indirilir.
import { Suspense, lazy, useState } from "react"
import { FazDugmede } from "@/components/FazSimge"
import { acan } from "@/components/yerli"
import { ASISTAN_AD, asistanPencere, useAsistanAcik, useAsistanPencere } from "@/lib/asistanAc"
import { kapatHepsi } from "../cekirdek/depo"

const Asistan = lazy(() => import("./Asistan"))

export function AsistanDugmesi() {
  const var_ = useAsistanAcik()
  const acik = useAsistanPencere()
  /** Pencere bir kez açıldıktan sonra bellekte kalır (kapanma geçişi ve yazılan cümle korunur). */
  const [yuklu, setYuklu] = useState(false)
  if (acik && !yuklu) setYuklu(true)
  if (!var_) return null
  return (
    <>
      <button
        type="button"
        className="asbtn"
        aria-label="Asistan: ne istediğini söyle"
        title={ASISTAN_AD}
        aria-haspopup="dialog"
        onClick={acan(() => {
          kapatHepsi()
          asistanPencere(true)
        })}
      >
        <FazDugmede />
      </button>
      {yuklu && (
        <Suspense fallback={null}>
          <Asistan acik={acik} kapat={() => asistanPencere(false)} />
        </Suspense>
      )}
    </>
  )
}
