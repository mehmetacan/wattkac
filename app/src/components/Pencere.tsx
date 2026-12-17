// Sayfaların yerli <dialog> pencereleri: açılınca bilgi kutusu kapanır; arka plana dokunmak kapatmaz.
import type { ReactNode } from "react"
import { closeTip } from "@/components/ipucu"
import { IC } from "@/components/simge"
import { usePencere } from "@/components/yerli"

type Oz = {
  acik: boolean
  kapat: () => void
  className: string
  label?: string
  labelledby?: string
  ilkOdak?: string
  children: ReactNode
}
export function Pencere({ acik, kapat, className, label, labelledby, ilkOdak, children }: Oz) {
  const ref = usePencere(
    acik,
    () => {
      closeTip()
      kapat()
    },
    { ilkOdak, arkaKapatir: false },
  )
  return (
    <dialog ref={ref} className={className} aria-label={label} aria-labelledby={labelledby}>
      {children}
    </dialog>
  )
}

export const KapatDugme = ({ kapat, id }: { kapat: () => void; id?: string }) => (
  <button type="button" id={id} aria-label="Kapat" onClick={kapat}>
    {IC.x}
  </button>
)
