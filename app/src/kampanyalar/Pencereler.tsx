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
  turler: ReactNode
}

export function FiltrePenceresi({ acik, kapat, temizle, bankalar, aglar, turler }: FiltreOz) {
  return (
    <Pencere acik={acik} kapat={kapat} className="fsheet wk-yardim" label="Filtreler" ilkOdak="#fs-ok">
      <div className="fs-h">
        <span>Filtreler</span>
        <KapatDugme kapat={kapat} />
      </div>
      <div className="fs-b">
        <h3>Kartım</h3>
        <div className="chips" id="f-banka">
          {bankalar}
        </div>
        <h3>Geçerli olduğu şarj ağı</h3>
        <div className="chips" id="f-ag">
          {aglar}
        </div>
        <h3>Kampanya türü</h3>
        <div className="chips" id="f-tip">
          {turler}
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

const ikon = (id: string, sinif = "ico") => rehberIkonu(id, sinif)

/** Kampanyalar sayfasının yardım satırları. */
export const KAMPANYA_REHBERI: RehberSatiri[] = [
  { i: ikon("c-kart"), b: "Banka kartı kampanyası", t: "Belirtilen kartla ödeyince kazanırsın." },
  {
    i: ikon("c-uyg", "ico uygulama"),
    b: "Şarj uygulaması kampanyası",
    t: "Şarjı o uygulamadan başlatınca kazanırsın: şarj ağının kendi uygulaması (ZES, Trugo…) ya da birçok ağda geçen uygulama (Rotawatt…).",
  },
  {
    i: ikon("c-saat", "ico uygulama"),
    b: "Saat bazlı",
    t: "Yalnızca belli saatlerde geçerli indirim (ör. gece tarifesi).",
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
  { i: ikon("c-saat", "gline"), b: "Kalan süre", t: "Kampanyanın bitmesine kalan gün." },
]
