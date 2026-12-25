// Kampanyalar sayfasının süzgeç penceresi ve yardım satırları.
import type { ReactNode } from "react"
import { KapatDugme, Pencere } from "@/components/Pencere"
import { rehberIkonu, type RehberSatiri } from "@/components/SayfaKabugu"

type FiltreOz = {
  acik: boolean
  kapat: () => void
  temizle: () => void
  bankalar: ReactNode
  aglar: ReactNode
  siralar: ReactNode
}

export function FiltrePenceresi({ acik, kapat, temizle, bankalar, aglar, siralar }: FiltreOz) {
  return (
    <Pencere acik={acik} kapat={kapat} className="fsheet wk-yardim" label="Filtreler" ilkOdak="#fs-ok">
      <div className="fs-h">
        <span>Filtreler</span>
        <KapatDugme kapat={kapat} />
      </div>
      <div className="fs-b">
        <h3>Sıralama</h3>
        <div className="chips">{siralar}</div>
        <h3>Kartım</h3>
        <div className="chips" id="f-banka">
          {bankalar}
        </div>
        <h3>Geçerli olduğu şarj ağı</h3>
        <div className="chips" id="f-ag">
          {aglar}
        </div>
      </div>
      <div className="fs-f">
        <button type="button" className="btn" id="fs-clear" onClick={temizle}>
          Temizle
        </button>
        <button type="button" className="btn primary" id="fs-ok" onClick={kapat}>
          Sonuçları göster
        </button>
      </div>
    </Pencere>
  )
}

/** Kampanyalar sayfasının yardım satırları. */
export const KAMPANYA_REHBERI: RehberSatiri[] = [
  {
    i: rehberIkonu("c-etiket", "ico"),
    b: "Şarj ağları, Bankalar ve Diğer",
    t: "Satıra dokun, kampanyaları açılsın; kampanyaya dokun, nasıl katılacağını gör. Birden çok ağda geçen banka kampanyaları “Birçok ağda geçerli” satırındadır. Diğer'de Vodafone, TokenFlex gibi markaların kampanyaları durur.",
  },
  {
    i: <span className="bdg gun">Her salı</span>,
    b: "Belli günlerde",
    t: "Yalnızca yazan günlerde geçerli; haritada da yalnızca o gün uygulanır.",
  },
  { i: <span className="bdg new">Yeni</span>, b: "Yeni", t: "Son 7 günde eklenen kampanya." },
  {
    i: <span className="bdg wait">?</span>,
    b: "Doğrulanıyor",
    t: "Resmi sayfa otomatik açılamadı; ayrıntıyı resmi sayfadan teyit et.",
  },
  { i: <span className="bdg me">Kartın</span>, b: "Kartın", t: "Profilinde seçtiğin karta uyan kampanya." },
  { i: rehberIkonu("c-saat"), b: "Kalan süre", t: "Kampanyanın bitmesine kalan gün." },
]
