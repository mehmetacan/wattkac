// Profilim bölümlerinin ortak parçaları.
import { TipDugme } from "@/components/ipucu"
import { IC } from "@/components/simge"

/** Sayfanın durum satırına ileti yazar; bad hata görünümü verir. */
export type Mesaj = (t: string, bad?: boolean) => void

/** Başlığın yanındaki (i) bilgi düğmesi. */
export function Bilgi({ tip, label, link, linkAd }: { tip: string; label: string; link?: string; linkAd?: string }) {
  return (
    <TipDugme cls="rp-ib" tip={tip} label={label} link={link} linkAd={linkAd}>
      {IC.bilgi}
    </TipDugme>
  )
}
