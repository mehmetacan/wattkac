// Yardım penceresi: bu ekrandaki simgelerin ve alt çubuğun açıklaması.
import { Route } from "lucide-react"
import type { ReactNode } from "react"
import { U } from "@/components/simge"
import { M, degisti, useHarita } from "../cekirdek/depo"
import { KapatDugme, Pencere } from "@/components/Pencere"

const Pin = ({ cls = "", children }: { cls?: string; children?: ReactNode }) => (
  <span className={"pinb gpin " + cls} style={{ "--bg-b": "#E11D2E", "--fg-b": "#fff" } as React.CSSProperties}>
    <span className="lb">ZES</span>
    {children}
  </span>
)
const Dugme = ({ id }: { id: string }) => (
  <span className="gbtn">
    <U id={id} />
  </span>
)
const Cizgi = ({ children }: { children: ReactNode }) => (
  <span className="gline" aria-hidden="true">
    {children}
  </span>
)
const KartSimge = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <rect x="2.5" y="5" width="19" height="14" rx="2.5" />
    <path d="M2.5 10h19" />
  </svg>
)

const EKRAN: [ReactNode, string, string][] = [
  [
    <Pin key="p" />,
    "Şarj istasyonu",
    "Üzerinde şarj ağının kısa adı yazar, rengi ağa göredir. Dokun: fiyat ve yol tarifi.",
  ],
  [
    <Pin key="p" cls="own">
      <i className="pc ag">
        <U id="c-uyg" />
      </i>
    </Pin>,
    "Herkese uygulama indirimi",
    "Yeşil telefon rozeti: bu istasyonda şarj ağının uygulamasıyla şarj eden herkese indirim var; fiyat indirimli yazılır.",
  ],
  [
    <Pin key="p" cls="own">
      <i className="pc ag">
        <U id="c-saat" />
      </i>
    </Pin>,
    "Saat bazlı indirim",
    "Yeşil saat rozeti: indirim belli saatlerde geçerli (ör. gece tarifesi).",
  ],
  [
    <Pin key="p">
      <i className="pc bk">{KartSimge}</i>
    </Pin>,
    "Banka kartı kampanyası",
    "Sarı kart rozeti: bu ağda geçerli kart kampanyası var.",
  ],
  [
    <Pin key="p">
      <i className="pc uy">
        <U id="c-uyg" />
      </i>
    </Pin>,
    "Uygulama kampanyası",
    "Turkuaz telefon rozeti: bugün bu istasyonda bir şarj uygulamasıyla (ör. Rotawatt) ya da koşullu indirim var.",
  ],
  [
    <span key="p" className="tag bk gtag">
      <U id="c-kart" />5
    </span>,
    "Listedeki sayı",
    'Kart simgesinin yanındaki sayı, istasyona dokununca "Banka kartıyla" altında listelenen kampanya sayısıdır; telefon simgesininki "Şarj uygulamasıyla" altındakileri (ağın kendi indirimleri de burada) sayar. Saat simgesi saat bazlı indirim demektir.',
  ],
  [
    <Cizgi key="p">
      <U id="c-bilgi" />
    </Cizgi>,
    "İndirimli fiyat",
    "Üstü çizili liste fiyatı, yanında indirimli fiyat. Bilgi simgesine dokun: indirimin koşulu.",
  ],
  [
    <Cizgi key="p">
      <Route />
    </Cizgi>,
    "Rota planla",
    "Üstteki kutuda gideceğin yeri ara, “Rota planla”ya dokun: aracını ve şarjını gir, şarj durakları planlansın. Ara durak ekleyebilir, plan haritasındaki küçük yeşil noktalardan istediğin istasyonu durak yapabilirsin.",
  ],
  [
    <Cizgi key="p">
      <U id="s-yol" />
    </Cizgi>,
    "Yol üstü",
    "Üstteki kutuda gideceğin yeri ara, “Yol üstü istasyonlar”a dokun ve yoldan ne kadar sapabileceğini seç: yolun yakınındaki istasyonların tamamı yol sırasıyla listelensin. Rotada konum düğmesi maviyse harita seni izliyor. İstasyonun altındaki simgeler yakınındakileri gösterir: 🛒 market, 🍽️ restoran, ☕ kafe, ⛽ akaryakıt, 🛍️ AVM, 🕌 mescit.",
  ],
  [
    <span key="p" className="gnum">
      12
    </span>,
    "Birden çok istasyon",
    "Dokun, harita yakınlaşsın.",
  ],
  [
    <Dugme key="p" id="s-ac" />,
    "AC şarj",
    "Haritanın sol altındaki AC düğmesi: normal hızda şarj (Type 2 fişi). Dokun, yalnızca AC istasyonlar kalsın.",
  ],
  [<Dugme key="p" id="s-dc" />, "DC hızlı şarj", "Hızlı şarj, 120 kW altı (CCS fişi). Dokun, yalnızca bunlar kalsın."],
  [
    <Dugme key="p" id="s-hpc" />,
    "Çok hızlı DC",
    "120 kW ve üzeri istasyonlar (şimşekli fiş). AC, DC ve çok hızlı DC birlikte de seçilebilir.",
  ],
  [<Dugme key="p" id="s-ara" />, "Yer ara", "Adres, yer, il ya da ilçe yaz; sonuca dokun, harita oraya gitsin."],
  [
    <Dugme key="p" id="s-filtre" />,
    "Filtre",
    "Kampanyaya, uygulamaya ya da şarj ağına (markaya) göre süz. Seçili kampanya haritanın üstünde çip olarak durur; ✕ ile kaldırılır.",
  ],
  [<Dugme key="p" id="s-kart" />, "Kart indirimi", "Banka kartı kampanyası geçerli olan istasyonlar."],
  [<Dugme key="p" id="s-uyg" />, "Uygulama indirimi", "Bugün bir şarj uygulamasıyla indirim olan istasyonlar."],
  [
    <Dugme key="p" id="s-konum" />,
    "Konumum",
    "Haritayı bulunduğun yere getirir. Haritadaki mavi konum noktana dokunursan burayı Ev, İşyeri, Okul ya da istediğin adla kaydedebilirsin; kayıtlı yerler aramada ve rota planlarken en üstte çıkar.",
  ],
  [
    <span key="p" className="gbar" />,
    "İstasyon listesi",
    "Haritada gördüğün alandaki istasyonlar. Haritayı kaydır ya da yakınlaş, liste değişir.",
  ],
]
const ALT_CUBUK: [string, string, string][] = [
  ["c-harita", "Harita", "Yakınındaki şarj istasyonları ve fiyatları."],
  ["c-etiket", "Kampanyalar", "Banka kartı, şarj ağı ve uygulama kampanyaları."],
  ["c-kisi", "Profilim", "Kartlarını ve şarj uygulamalarını seç."],
]

const Madde = ({ simge, ad, metin }: { simge: ReactNode; ad: string; metin: string }) => (
  <li>
    <span className="gi">{simge}</span>
    <span>
      <b>{ad}</b>
      {metin}
    </span>
  </li>
)

const kapat = () => {
  M.yardimAcik = false
  degisti()
}

export function Yardim() {
  const acik = useHarita(() => M.yardimAcik)
  return (
    <Pencere acik={acik} kapat={kapat} className="fsheet wk-yardim" label="Yardım" ilkOdak="#gs-ok">
      <div className="fs-h">
        <span>Bu ekranda ne var?</span>
        <KapatDugme kapat={kapat} />
      </div>
      <div className="fs-b">
        <ul className="guide">
          {EKRAN.map(([simge, ad, metin]) => (
            <Madde key={ad} simge={simge} ad={ad} metin={metin} />
          ))}
        </ul>
        <h3>Alt çubuk</h3>
        <ul className="guide">
          {ALT_CUBUK.map(([id, ad, metin]) => (
            <Madde
              key={ad}
              simge={
                <Cizgi>
                  <U id={id} />
                </Cizgi>
              }
              ad={ad}
              metin={metin}
            />
          ))}
        </ul>
      </div>
      <div className="fs-f">
        <button type="button" className="btn primary" id="gs-ok" onClick={kapat}>
          Tamam
        </button>
      </div>
    </Pencere>
  )
}
