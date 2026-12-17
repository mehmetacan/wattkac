// Kampanyalar sayfasının pencereleri: süzgeçler ve yardım.
import type { ReactNode } from "react"
import { Pencere } from "@/components/Pencere"
import { IC, U } from "@/components/simge"

function Baslik({ yazi, kapat }: { yazi: string; kapat: () => void }) {
  return (
    <div className="fs-h">
      <span>{yazi}</span>
      <button type="button" aria-label="Kapat" onClick={kapat}>
        {IC.x}
      </button>
    </div>
  )
}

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
      <Baslik yazi="Filtreler" kapat={kapat} />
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

const ikon = (id: string, sinif = "ico") => (
  <span className={sinif}>
    <U id={id} />
  </span>
)

const YARDIM: { i: ReactNode; b: string; t: string }[] = [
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

const ALT_CUBUK = [
  { i: ikon("c-harita", "gline"), b: "Harita", t: "Yakınındaki şarj istasyonları ve fiyatları." },
  { i: ikon("c-etiket", "gline"), b: "Kampanyalar", t: "Banka kartı, şarj ağı ve uygulama kampanyaları." },
  { i: ikon("c-kisi", "gline"), b: "Profilim", t: "Kartlarını ve şarj uygulamalarını seç." },
]

function Rehber({ l }: { l: { i: ReactNode; b: string; t: string }[] }) {
  return (
    <ul className="guide">
      {l.map(x => (
        <li key={x.b}>
          <span className="gi">{x.i}</span>
          <span>
            <b>{x.b}</b>
            {x.t}
          </span>
        </li>
      ))}
    </ul>
  )
}

export function YardimPenceresi({ acik, kapat }: { acik: boolean; kapat: () => void }) {
  return (
    <Pencere acik={acik} kapat={kapat} className="fsheet wk-yardim" label="Yardım" ilkOdak="#gs-ok">
      <Baslik yazi="Bu ekranda ne var?" kapat={kapat} />
      <div className="fs-b">
        <Rehber l={YARDIM} />
        <h3>Alt çubuk</h3>
        <Rehber l={ALT_CUBUK} />
      </div>
      <div className="fs-f">
        <button type="button" className="btn primary" id="gs-ok" onClick={kapat}>
          Tamam
        </button>
      </div>
    </Pencere>
  )
}
