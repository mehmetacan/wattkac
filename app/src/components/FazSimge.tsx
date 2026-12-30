// Faz'ın yüzü (çizimi harita/semboller.ts'tedir) ve üç hâli: boşta gözleri açık, iş sürerken gözlüklü, yanıt hazırken göz kırpar.
import { useFazHali, type FazHal } from "@/lib/asistanAc"

/** Hangi gözün göründüğünü saran öğenin data-hal değeri belirler (index.css). */
export const FazKafa = () => (
  <>
    <use href="#f-bas" />
    <use href="#f-acik" className="fz-acik" />
    <use href="#f-kirp" className="fz-kirp" />
    <use href="#f-gozluk" className="fz-gozluk" />
  </>
)

export const FazSimge = ({ hal }: { hal: FazHal }) => (
  <svg viewBox="4 -1.2 56 56" className="fz" data-hal={hal} aria-hidden="true">
    <FazKafa />
  </svg>
)

/** Asistan düğmelerindeki yüz: pencere kapalıyken de süren işi (yol hesabı) ve sonucu gösterir. */
export const FazDugmede = () => <FazSimge hal={useFazHali()} />
