// Asistan düğmesi: yalnızca sunucuda asistan açıksa çizilir; penceresi ilk açılışta indirilir.
import { Suspense, lazy, useState } from "react"
import { U } from "@/components/simge"
import { acan } from "@/components/yerli"
import { kapatHepsi } from "../cekirdek/depo"
import { useAsistanAcik } from "./istek"

const Asistan = lazy(() => import("./Asistan"))

export function AsistanDugmesi() {
  const var_ = useAsistanAcik()
  const [acik, setAcik] = useState(false)
  /** Pencere bir kez açıldıktan sonra bellekte kalır (kapanma geçişi ve yazılan cümle korunur). */
  const [yuklu, setYuklu] = useState(false)
  if (!var_) return null
  return (
    <>
      <button
        type="button"
        className="mbtn asbtn"
        aria-label="Asistan: ne istediğini söyle"
        title="Asistan"
        aria-haspopup="dialog"
        onClick={acan(() => {
          kapatHepsi()
          setYuklu(true)
          setAcik(true)
        })}
      >
        <U id="s-asistan" />
      </button>
      {yuklu && (
        <Suspense fallback={null}>
          <Asistan acik={acik} kapat={() => setAcik(false)} />
        </Suspense>
      )}
    </>
  )
}
