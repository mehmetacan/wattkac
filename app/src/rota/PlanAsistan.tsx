// Plan ekranındaki asistan düğmesi: haritadakiyle aynı pencere, komutlar açık plana uygulanır.
import { Suspense, lazy, useState } from "react"
import { acan } from "@/components/yerli"
import { ASISTAN_AD, useAsistanAcik } from "@/lib/asistanAc"
import { FazDugmede } from "@/components/FazSimge"
import type { PlanHali } from "@/lib/planHali"

const Asistan = lazy(() => import("@/harita/asistan/Asistan"))

export function PlanAsistan({ hal }: { hal: PlanHali }) {
  const var_ = useAsistanAcik()
  const [acik, setAcik] = useState(false)
  const [yuklu, setYuklu] = useState(false)
  if (!var_) return null
  return (
    <>
      <button
        type="button"
        className="wk-faz max-md:absolute max-md:top-full max-md:right-3 max-md:mt-16"
        aria-label="Asistan: ne istediğini söyle"
        title={ASISTAN_AD}
        aria-haspopup="dialog"
        onClick={acan(() => {
          setYuklu(true)
          setAcik(true)
        })}
      >
        <FazDugmede />
      </button>
      {yuklu && (
        <Suspense fallback={null}>
          <Asistan acik={acik} kapat={() => setAcik(false)} plan={hal} />
        </Suspense>
      )}
    </>
  )
}
