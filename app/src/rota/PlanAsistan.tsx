// Plan ekranındaki asistan düğmesi: haritadakiyle aynı pencere, komutlar açık plana uygulanır.
import { Suspense, lazy, useState } from "react"
import { U } from "@/components/simge"
import { Button } from "@/components/ui/button"
import { acan } from "@/components/yerli"
import { useAsistanAcik } from "@/lib/asistanAc"
import type { PlanHali } from "@/lib/planHali"

const Asistan = lazy(() => import("@/harita/asistan/Asistan"))

export function PlanAsistan({ hal }: { hal: PlanHali }) {
  const var_ = useAsistanAcik()
  const [acik, setAcik] = useState(false)
  const [yuklu, setYuklu] = useState(false)
  if (!var_) return null
  return (
    <>
      <Button
        size="icon"
        className="size-10 shrink-0 rounded-full shadow-md max-md:absolute max-md:top-full max-md:right-3 max-md:mt-14"
        aria-label="Asistan: ne istediğini söyle"
        title="Asistan"
        aria-haspopup="dialog"
        onClick={acan(() => {
          setYuklu(true)
          setAcik(true)
        })}
      >
        <U id="s-asistan" />
      </Button>
      {yuklu && (
        <Suspense fallback={null}>
          <Asistan acik={acik} kapat={() => setAcik(false)} plan={hal} />
        </Suspense>
      )}
    </>
  )
}
