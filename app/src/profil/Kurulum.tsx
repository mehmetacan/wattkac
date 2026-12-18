// Hızlı kurulum: haritanın ilk açılışında bir kez (kartlar → uygulamalar → araç). Seçimler doğrudan profile yazılır;
// kapanınca (Atla, ✕, Bitir, Esc) bir daha açılmaz.
import { useEffect, useRef, useState } from "react"
import { fold } from "@/motor/kampanya"
import type { Motor } from "@/motor/kampanya"
import { oku, yaz } from "@/lib/depo"
import { an } from "@/lib/olay"
import { trSira } from "@/lib/metin"
import { IC } from "@/components/simge"
import { KapatDugme, Pencere } from "@/components/Pencere"
import { aracAd, aracKopya, aracVeri, surumYazisi, type AracKayit } from "./arac"
import { profilDegisti, useProfilSurumu } from "./degisim"
import { aracOneAl, tersle } from "./kayit"
import { oneCikanlar, uygListesi } from "./secenek"

const ANAHTAR = "wk.kurulum"
type Adim = { baslik: string; tur: "banka" | "ag" | "arac" }
const ADIMLAR: Adim[] = [
  { baslik: "Hangi kartların var?", tur: "banka" },
  { baslik: "Hangi şarj uygulamalarını kullanıyorsun?", tur: "ag" },
  { baslik: "Aracın hangisi?", tur: "arac" },
]
/** Türkiye'de en çok satanlar (ODMD 2026); araclar.json'da olanlar gösterilir. */
const POP = [
  "Togg T10X",
  "Togg T10F",
  "Tesla Model Y",
  "Mini Countryman",
  "Volvo EX30",
  "Volvo EX40",
  "BMW iX1",
  "Kia EV3",
  "Hyundai IONIQ 5",
  "Hyundai IONIQ 3",
  "BYD Sealion 7",
  "Škoda Elroq",
  "BYD Atto 2",
  "Ford Explorer EV",
  "Kia EV2",
  "BMW iX3",
  "Mercedes-Benz CLA EV",
  "Renault 5 E-Tech",
  "BYD Seal U",
  "Peugeot e-3008",
  "Citroën ë-C3",
  "Tesla Model 3",
]

/** Kurulum hiç yapılmadıysa ve profil boşsa true. */
export const kurulumGerekli = (K: Motor) => !oku(ANAHTAR) && K.profileEmpty() && !K.profil.arac

type Oz = { K: Motor; degisti: () => void }

/** Kartlar ya da uygulamalar: dokununca seçilir / bırakılır. */
function Cipler({ K, degisti, banka }: Oz & { banka: boolean }) {
  const [tum, setTum] = useState(false)
  const P = K.profil
  const { one, dig } = oneCikanlar(uygListesi(K))
  const l: [string, string, "banka" | "uyg" | "ag"][] = banka
    ? K.bankalar.map(b => [b.id, b.name, "banka"])
    : [...one, ...dig.filter(x => tum || P[x.pk].includes(x.v))].map(x => [x.v, x.ad, x.pk])
  return (
    <div className="chips" id="ob-c">
      {l.map(([v, ad, pk]) => (
        <button
          type="button"
          key={pk + v}
          className="chip"
          aria-pressed={P[pk].includes(v)}
          onClick={() => {
            tersle(P[pk], v)
            degisti()
          }}
        >
          {banka ? null : IC.uygulama}
          {ad}
        </button>
      ))}
      {!banka && !tum && (
        <button type="button" className="chip setup" id="ob-tum" onClick={() => setTum(true)}>
          Tümünü göster
        </button>
      )}
    </div>
  )
}

/** Adım ya da liste değişince pencerenin kaydırılan gövdesi başa döner. */
const basaKaydir = (el: HTMLElement | null) => el?.closest(".fs-b")?.scrollTo(0, 0)

const modelAdi = (x: { marka: string; model: string }) => `${x.marka} ${x.model}`

/** Aranan sözcüklerin hepsini içeren modeller; arama boşsa çok satanlar. */
function modelBul(L: AracKayit[], q: string) {
  const modeller = [...new Set(L.map(modelAdi))]
  const w = fold(q.trim()).split(/\s+/).filter(Boolean)
  if (!w.length) return { liste: POP.filter(x => modeller.includes(x)), arama: false }
  const uyan = modeller.filter(x => w.every(y => fold(x).includes(y)))
  return { liste: uyan.toSorted(trSira).slice(0, 40), arama: true }
}

function Surumler({
  L,
  model,
  K,
  sec,
  geri,
}: {
  L: AracKayit[]
  model: string
  K: Motor
  sec: (x: AracKayit) => void
  geri: () => void
}) {
  const secili = K.profil.araclar[0]
  return (
    <>
      <p className="ob-s">
        <button type="button" className="linkbtn" style={{ padding: 0 }} onClick={geri}>
          ‹ Modeller
        </button>{" "}
        · <b>{model}</b> sürümünü seç
      </p>
      <div className="chips">
        {L.filter(x => modelAdi(x) === model).map(x => (
          <button type="button" key={x.id} className="chip" aria-pressed={secili?.id === x.id} onClick={() => sec(x)}>
            {surumYazisi(x)}
          </button>
        ))}
      </div>
    </>
  )
}

function Modeller({ L, q, K, sec }: { L: AracKayit[]; q: string; K: Motor; sec: (m: string) => void }) {
  const secili = K.profil.araclar[0]
  const { liste, arama } = modelBul(L, q)
  return (
    <>
      {secili && (
        <p className="ob-s">
          Seçili: <b>{aracAd(secili)}</b>
          {secili.surum ? " · " + secili.surum : ""}
        </p>
      )}
      {!arama && <p className="ob-s">Çok satanlar</p>}
      <div className="chips">
        {liste.length ? (
          liste.map(x => (
            <button
              type="button"
              key={x}
              className="chip"
              aria-pressed={!!secili && modelAdi(secili) === x}
              onClick={() => sec(x)}
            >
              {x}
            </button>
          ))
        ) : (
          <p className="ob-s">Bulunamadı. Başka bir yazımla dene (ör. "model y", "t10x").</p>
        )}
      </div>
    </>
  )
}

/** Araç: ara → model → sürüm. Seçilen sürüm varsayılan araç olur. */
function AracAdimi({ K, degisti }: Oz) {
  const [L, setL] = useState<AracKayit[] | null>(null)
  const [hata, setHata] = useState(false)
  const [q, setQ] = useState("")
  const [model, setModel] = useState("")
  const govde = useRef<HTMLDivElement>(null)
  useEffect(() => {
    aracVeri().then(
      d => setL(d.araclar),
      () => setHata(true),
    )
  }, [])
  const modelSec = (m: string) => {
    setModel(m)
    basaKaydir(govde.current)
  }
  const surumSec = (x: AracKayit) => {
    const [a] = K.aracNorm([aracKopya(x)])
    if (!a) return
    aracOneAl(K.profil, a)
    modelSec("")
    an("profil", "kurulum araç " + a.marka)
    degisti()
  }
  let icerik
  if (!L)
    icerik = (
      <p className="ob-s">
        {hata ? "Araç listesi yüklenemedi. Bağlantını kontrol edip yeniden dene." : "Araç listesi yükleniyor…"}
      </p>
    )
  else if (model) icerik = <Surumler L={L} model={model} K={K} sec={surumSec} geri={() => modelSec("")} />
  else icerik = <Modeller L={L} q={q} K={K} sec={modelSec} />
  return (
    <div className="chips" id="ob-c" ref={govde}>
      <input
        id="ob-q"
        className="ob-q"
        type="search"
        placeholder="Aracını ara: ör. Togg T10X, Model Y"
        autoComplete="off"
        aria-label="Araç ara"
        value={q}
        onChange={e => {
          setQ(e.target.value)
          modelSec("")
        }}
      />
      <div id="ob-ar" className="ob-ar">
        {icerik}
      </div>
    </div>
  )
}

function Adimlar({ i }: { i: number }) {
  return (
    <span className="ob-d" id="ob-d" aria-hidden="true">
      {ADIMLAR.map((a, j) => (
        <i key={a.tur} className={j === i ? "on" : ""} />
      ))}
    </span>
  )
}

type KurulumOz = { acik: boolean; K: Motor; kapandi: () => void; degisti: () => void }

export function Kurulum({ acik, K, kapandi, degisti }: KurulumOz) {
  useProfilSurumu()
  const [i, setI] = useState(0)
  const govde = useRef<HTMLDivElement>(null)
  const { baslik, tur } = ADIMLAR[i]
  const son = i === ADIMLAR.length - 1
  const kapat = () => {
    yaz(ANAHTAR, "1")
    kapandi()
  }
  const yenile = () => {
    profilDegisti(K)
    degisti()
  }
  const ileri = () => {
    if (!son) {
      setI(i + 1)
      return basaKaydir(govde.current)
    }
    an("filtre", "kurulum bitti")
    kapat()
  }
  return (
    <Pencere acik={acik} kapat={kapat} className="fsheet ob" label="Hızlı kurulum" ilkOdak="#ob-next">
      <div id="ob" className="contents">
        <div className="fs-h">
          <span id="ob-t">{baslik}</span>
          <KapatDugme kapat={kapat} id="ob-x" />
        </div>
        <div className="fs-b" ref={govde}>
          {tur === "arac" ? (
            acik && <AracAdimi K={K} degisti={yenile} />
          ) : (
            <Cipler key={tur} K={K} degisti={yenile} banka={tur === "banka"} />
          )}
        </div>
        <div className="fs-f ob-f">
          <button type="button" className="btn" id="ob-skip" onClick={kapat}>
            Atla
          </button>
          <Adimlar i={i} />
          <button type="button" className="btn primary" id="ob-next" onClick={ileri}>
            {son ? "Bitir" : "İleri"}
          </button>
        </div>
      </div>
    </Pencere>
  )
}
