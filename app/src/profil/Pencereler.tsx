// Profilim pencereleri: kart / uygulama / ağ seçimi ve araç ekle / düzenle.
import { useState } from "react"
import type { ReactNode } from "react"
import { fold } from "@/motor/kampanya"
import type { Motor } from "@/motor/kampanya"
import { U } from "@/components/simge"
import { Pencere, useAcilis } from "@/components/Pencere"
import { AracFormu } from "./AracFormu"
import { agSecili, oneCikanlar, otoAglar, secimDegistir, uygAlt, uygListesi, type SecimTuru } from "./secenek"

export type Secim = "banka" | "uyg" | "ag"
const BASLIK: Record<Secim, string> = { banka: "Kartlarım", uyg: "Şarj uygulamalarım", ag: "Şarj ağlarım" }

type SatirOz = {
  k: SecimTuru
  v: string
  ad: string
  alt?: string
  sec: boolean
  oto?: boolean
  onSec: (k: SecimTuru, v: string) => void
}

function Satir({ k, v, ad, alt, sec, oto, onSec }: SatirOz) {
  return (
    <button
      type="button"
      className={"psi" + (oto ? " oto" : "")}
      role="checkbox"
      aria-checked={sec}
      onClick={() => onSec(k, v)}
    >
      <span className="psc">
        <U id="c-tik" />
      </span>
      <span className="psn">
        <b>{ad}</b>
        {alt && <small>{alt}</small>}
      </span>
      {oto && <span className="pso">Otomatik</span>}
    </button>
  )
}

const SonucYok = () => <p className="psg">Sonuç yok</p>

type ListeOz = { K: Motor; uy: (s: string) => boolean; onSec: SatirOz["onSec"] }

function Bankalar({ K, uy, onSec }: ListeOz) {
  const l = K.bankalar.filter(b => uy(b.name))
  if (!l.length) return <SonucYok />
  return l.map(b => (
    <Satir key={b.id} k="banka" v={b.id} ad={b.name} sec={K.profil.banka.includes(b.id)} onSec={onSec} />
  ))
}

/** Uygulamalar: önce öne çıkanlar; diğerleri "Tümünü göster"le ya da aramada görünür. */
function Uygulamalar({ K, uy, onSec, arama }: ListeOz & { arama: boolean }) {
  const [tum, setTum] = useState(false)
  const P = K.profil
  const L = uygListesi(K)
    .map(x => Object.assign({}, x, { alt: uygAlt(K, x.v, x.pk) }))
    .filter(x => uy(x.ad) || uy(x.alt))
  if (!L.length) return <SonucYok />
  const { one, dig } = oneCikanlar(L)
  const secili = (x: (typeof L)[number]) => P[x.pk].includes(x.v)
  const sat = (x: (typeof L)[number]) => (
    <Satir
      key={x.pk + x.v}
      k={x.pk === "ag" ? "uag" : "uyg"}
      v={x.v}
      ad={x.ad}
      alt={x.alt}
      sec={secili(x)}
      onSec={onSec}
    />
  )
  const secDig = dig.filter(secili)
  return (
    <>
      {one.length > 0 && <p className="psg">En çok kullanılanlar</p>}
      {one.map(sat)}
      {tum || arama ? (
        dig.length > 0 && (
          <>
            <p className="psg">Diğer uygulamalar ve şarj ağları</p>
            {dig.map(sat)}
          </>
        )
      ) : (
        <>
          {secDig.map(sat)}
          <button type="button" className="chip setup ps-tum" id="ps-tum" onClick={() => setTum(true)}>
            Tümünü göster ({dig.length - secDig.length} daha)
          </button>
        </>
      )}
    </>
  )
}

/** Ağlar: açılışta seçili olanlar en üstte (pencere kapanana dek yerinde kalır), kalanı baş harfe göre. */
function Aglar({ K, uy, onSec, duz, ilk }: ListeOz & { duz: boolean; ilk: Set<string> }) {
  const P = K.profil
  const oto = otoAglar(K)
  const secili = (n: string) => oto.has(n) || P.ag.includes(n)
  const sat = (n: string) => {
    const o = oto.get(n)
    const l = o?.filter(Boolean) ?? []
    let alt = ""
    if (o) alt = l.length ? l.join(", ") + " uygulamasıyla" : "Uygulaması seçili"
    return <Satir key={n} k="ag" v={n} ad={n} alt={alt} sec={secili(n)} oto={!!o} onSec={onSec} />
  }
  const L = K.agTum().filter(uy)
  const parca = duz ? L.map(sat) : gruplu(L, ilk, sat)
  return (
    <>
      {oto.size > 0 && (
        <p className="psnot">
          Yeşil tikliler seçtiğin uygulamalardan geliyor. Kaldırırsan yalnızca o ağ çıkar, uygulama seçili kalır.
        </p>
      )}
      {parca.length ? parca : <SonucYok />}
    </>
  )
}

function gruplu(L: string[], ilk: Set<string>, sat: (n: string) => ReactNode) {
  const ust = L.filter(n => ilk.has(n))
  const parca: ReactNode[] = []
  if (ust.length)
    parca.push(
      <p key="g1" className="psg">
        Seçili ({ust.length})
      </p>,
      ...ust.map(sat),
      <p key="g2" className="psg">
        Tüm ağlar
      </p>,
    )
  let harf = ""
  for (const n of L.filter(x => !ilk.has(x))) {
    const c = n[0].toLocaleUpperCase("tr")
    if (c !== harf) {
      harf = c
      parca.push(
        <p key={"h" + c} className="psh">
          {c}
        </p>,
      )
    }
    parca.push(sat(n))
  }
  return parca
}

const yerTutucu = (k: Secim, K: Motor) =>
  ({ banka: "Banka ara", uyg: "Uygulama ara", ag: `${K.agTum().length} ağ içinde ara` })[k]

type IcerikOz = { k: Secim; K: Motor; degisti: () => void }

function SecimIcerigi({ k, K, degisti }: IcerikOz) {
  const [q, setQ] = useState("")
  const [yalnizSecili, setYalnizSecili] = useState(false)
  const [ilk] = useState(() => new Set(k === "ag" ? agSecili(K) : []))
  const qq = fold(q.trim())
  const uy = (s: string) => !qq || fold(s).includes(qq)
  const onSec = (t: SecimTuru, v: string) => {
    secimDegistir(K, t, v)
    degisti()
  }
  const oz = { K, uy, onSec }
  const listeler: Record<Secim, ReactNode> = {
    banka: <Bankalar {...oz} />,
    uyg: <Uygulamalar {...oz} arama={!!qq} />,
    ag: <AgListesi {...oz} q={q} yalnizSecili={yalnizSecili} ilk={ilk} />,
  }
  return (
    <>
      <div className="ps-ust">
        <label className="ps-ara">
          <U id="s-ara" />
          <input
            id="ps-q"
            type="search"
            autoComplete="off"
            aria-label="Ara"
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder={yerTutucu(k, K)}
          />
        </label>
        {k === "ag" && (
          <div className="ps-seg" id="ps-seg">
            <button type="button" className="wk-dg" aria-pressed={!yalnizSecili} onClick={() => setYalnizSecili(false)}>
              Tümü
            </button>
            <button type="button" className="wk-dg" aria-pressed={yalnizSecili} onClick={() => setYalnizSecili(true)}>
              Yalnızca seçili
            </button>
          </div>
        )}
      </div>
      <div className="fs-b" id="ps-b">
        {listeler[k]}
      </div>
    </>
  )
}

/** "Yalnızca seçili" ya da aramada düz liste; yoksa gruplu. */
function AgListesi(oz: ListeOz & { q: string; yalnizSecili: boolean; ilk: Set<string> }) {
  const { K, yalnizSecili } = oz
  const oto = otoAglar(K)
  const uy = yalnizSecili ? (n: string) => oz.uy(n) && (oto.has(n) || K.profil.ag.includes(n)) : oz.uy
  return <Aglar K={K} uy={uy} onSec={oz.onSec} duz={!!oz.q || yalnizSecili} ilk={oz.ilk} />
}

/** Kart / uygulama / ağ seçimi: tikli liste ve arama. Uygulamadan gelen ağlar yeşil tikle "Otomatik" görünür. */
export function SecimPenceresi({ k, K, kapat, degisti }: Omit<IcerikOz, "k"> & { k: Secim | null; kapat: () => void }) {
  const { son, n } = useAcilis(k)
  return (
    <Pencere acik={!!k} kapat={kapat} className="fsheet ps" labelledby="ps-t">
      <div className="fs-h">
        <span id="ps-t">{son ? BASLIK[son] : ""}</span>
        <button type="button" className="ps-ok wk-dg" id="ps-x" onClick={kapat}>
          Tamam
        </button>
      </div>
      {son && <SecimIcerigi key={n} k={son} K={K} degisti={degisti} />}
    </Pencere>
  )
}

/** Araç ekle (i = -1) / i. aracı düzenle. */
export function AracPenceresi({ i, K, kapat, degisti }: Omit<IcerikOz, "k"> & { i: number | null; kapat: () => void }) {
  const { son, n } = useAcilis(i)
  const eski = son !== null && son >= 0 ? K.profil.araclar[son] : null
  return (
    <Pencere
      acik={i !== null}
      kapat={kapat}
      className="fsheet as"
      labelledby="as-t"
      ilkOdak={eski ? undefined : "#as-marka"}
    >
      {son !== null && <AracFormu key={n} i={son} K={K} kapat={kapat} degisti={degisti} />}
    </Pencere>
  )
}
