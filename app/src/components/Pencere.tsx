// Sayfaların yerli <dialog> pencereleri: açılınca bilgi kutusu kapanır; arka plana dokunmak kapatmaz.
import { useState } from "react"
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

/**
 * Pencereye verilen değerin (null = kapalı) son açık hâli ve her açılışta artan sayı. İçerik bu sayıyla anahtarlanınca
 * her açılışta durumu sıfırlanır; kapanırken son içerik görünmeye devam eder.
 */
/** "Bu ekranda ne var?" yardım penceresinin çerçevesi: başlık, içerik ve "Tamam" düğmesi. */
export function YardimCercevesi({ acik, kapat, children }: { acik: boolean; kapat: () => void; children: ReactNode }) {
  return (
    <Pencere acik={acik} kapat={kapat} className="fsheet wk-yardim" label="Yardım" ilkOdak="#gs-ok">
      <div className="fs-h">
        <span>Bu ekranda ne var?</span>
        <KapatDugme kapat={kapat} />
      </div>
      <div className="fs-b">{children}</div>
      <div className="fs-f">
        <button type="button" className="btn primary" id="gs-ok" onClick={kapat}>
          Tamam
        </button>
      </div>
    </Pencere>
  )
}

export function useAcilis<T>(deger: T | null) {
  const [d, setD] = useState({ onceki: deger, son: deger, n: 0 })
  if (deger !== d.onceki)
    setD({ onceki: deger, son: deger ?? d.son, n: deger !== null && d.onceki === null ? d.n + 1 : d.n })
  return { son: deger ?? d.son, n: d.n }
}
