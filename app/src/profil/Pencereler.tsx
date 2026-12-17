// Profilim pencereleri: kart / uygulama / ağ seçimi (ana sitedeki #ps) ve Araç ekle (#as). Yerli <dialog>; Esc, Android geri hareketi tarayıcıdan.
import { useEffect, useRef, useState } from "react"
import type { ReactNode } from "react"
import { fold } from "@/motor/kampanya"
import type { Motor } from "@/motor/kampanya"
import { an } from "@/lib/olay"
import { IC, U } from "@/components/simge"
import { TipDugme, closeTip } from "@/components/ipucu"
import {
  ARAC_EN_COK,
  agSecili,
  aracKopya,
  aracMarka,
  aracVeri,
  otoAglar,
  secimDegistir,
  tr,
  uygAlt,
  uygListesi,
  vg,
} from "./ortak"
import type { AracKayit } from "./ortak"

export function Pencere({
  acik,
  kapat,
  className,
  label,
  labelledby,
  ilkOdak,
  children,
}: {
  acik: boolean
  kapat: () => void
  className: string
  label?: string
  labelledby?: string
  ilkOdak?: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (acik && !d.open) {
      d.showModal()
      const f = ilkOdak ? d.querySelector<HTMLElement>(ilkOdak) : null
      if (f) f.focus()
    } else if (!acik && d.open) d.close()
  }, [acik, ilkOdak])
  useEffect(() => {
    const d = ref.current
    if (!d) return
    const f = () => {
      closeTip()
      kapat()
    }
    d.addEventListener("close", f)
    return () => d.removeEventListener("close", f)
  }, [kapat])
  return (
    <dialog ref={ref} className={className} aria-label={label} aria-labelledby={labelledby}>
      {children}
    </dialog>
  )
}

export type Secim = "banka" | "uyg" | "ag"
const BASLIK = {
  banka: "Kartlarım",
  uyg: "Şarj uygulamalarım",
  ag: "Şarj ağlarım",
}

function Satir({
  k,
  v,
  ad,
  alt,
  sec,
  oto,
  onSec,
}: {
  k: string
  v: string
  ad: string
  alt?: string
  sec: boolean
  oto?: boolean
  onSec: (k: string, v: string) => void
}) {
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

/* Kart / uygulama / ağ seçimi: tikli liste ve arama. Uygulamadan gelen ağlar yeşil tikle "Otomatik" görünür. */
export function SecimPenceresi({
  k,
  K,
  kapat,
  degisti,
}: {
  k: Secim | null
  K: Motor
  kapat: () => void
  degisti: () => void
}) {
  const [q, setQ] = useState(""),
    [f, setF] = useState<"hepsi" | "secili">("hepsi"),
    [ilk, setIlk] = useState<Set<string>>(new Set()),
    [tum, setTum] = useState(false)
  // açılışta: arama boş, "Tümü"; ağ listesinde açılıştaki seçili ağlar en üstte (seçim değişse de pencere kapanana dek yerinde kalır)
  useEffect(() => {
    if (k) {
      setQ("")
      setF("hepsi")
      setTum(false)
      setIlk(new Set(k === "ag" ? agSecili(K) : []))
    }
  }, [k, K])
  const sec = (kk: string, v: string) => {
    secimDegistir(K, kk as "banka", v)
    degisti()
  }
  const qq = fold(q.trim()),
    uy = (s: string) => !qq || fold(s).includes(qq),
    P = K.profil
  let govde: ReactNode = null
  if (k === "banka")
    govde = K.bankalar
      .filter(b => uy(b.name))
      .map(b => <Satir key={b.id} k="banka" v={b.id} ad={b.name} sec={P.banka.includes(b.id)} onSec={sec} />)
  else if (k === "uyg") {
    // Tek liste: önce en çok kullanılanlar; diğer uygulamalar ve küçük ağlar "Tümünü göster"le (aramada hepsi)
    const L = uygListesi(K)
      .map(x => ({ ...x, alt: uygAlt(K, x.v, x.pk) }))
      .filter(x => uy(x.ad) || uy(x.alt))
    const sat = (x: (typeof L)[0]) => (
      <Satir
        key={x.pk + x.v}
        k={x.pk === "ag" ? "uag" : "uyg"}
        v={x.v}
        ad={x.ad}
        alt={x.alt}
        sec={P[x.pk].includes(x.v)}
        onSec={sec}
      />
    )
    const one = L.filter(x => x.one >= 0).toSorted((a, b) => a.one - b.one),
      dig = L.filter(x => x.one < 0),
      acik = tum || !!qq
    const secDig = dig.filter(x => P[x.pk].includes(x.v))
    govde = L.length ? (
      <>
        {one.length > 0 && (
          <>
            <p className="psg">En çok kullanılanlar</p>
            {one.map(sat)}
          </>
        )}
        {acik ? (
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
    ) : null
  } else if (k === "ag") {
    const oto = otoAglar(K),
      secili = (n: string) => oto.has(n) || P.ag.includes(n)
    const sat = (n: string) => {
      const o = oto.get(n),
        l = o ? o.filter(Boolean) : []
      return (
        <Satir
          key={n}
          k="ag"
          v={n}
          ad={n}
          alt={o ? (l.length ? l.join(", ") + " uygulamasıyla" : "Uygulaması seçili") : ""}
          sec={secili(n)}
          oto={!!o}
          onSec={sec}
        />
      )
    }
    let L = K.agTum().filter(uy)
    if (f === "secili") L = L.filter(secili)
    const parca: ReactNode[] = []
    if (q || f === "secili") parca.push(...L.map(sat))
    else {
      const ust = L.filter(n => ilk.has(n))
      let harf = ""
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
      for (const n of L.filter(n => !ilk.has(n))) {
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
    }
    govde = (
      <>
        {oto.size > 0 && (
          <p className="psnot">
            Yeşil tikliler seçtiğin uygulamalardan geliyor. Kaldırırsan yalnızca o ağ çıkar, uygulama seçili kalır.
          </p>
        )}
        {parca.length ? parca : null}
      </>
    )
    if (!parca.length)
      govde = (
        <>
          {govde}
          <p className="psg">Sonuç yok</p>
        </>
      )
  }
  const bos = k !== "ag" && (!govde || (Array.isArray(govde) && !govde.length))
  return (
    <Pencere acik={!!k} kapat={kapat} className="fsheet ps" labelledby="ps-t">
      <div className="fs-h">
        <span id="ps-t">{k ? BASLIK[k] : ""}</span>
        <button type="button" className="ps-ok" id="ps-x" onClick={kapat}>
          Tamam
        </button>
      </div>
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
            placeholder={
              k === "banka" ? "Banka ara" : k === "uyg" ? "Uygulama ara" : `${K.agTum().length} ağ içinde ara`
            }
          />
        </label>
        {k === "ag" && (
          <div className="ps-seg" id="ps-seg">
            <button type="button" aria-pressed={f === "hepsi"} onClick={() => setF("hepsi")}>
              Tümü
            </button>
            <button type="button" aria-pressed={f === "secili"} onClick={() => setF("secili")}>
              Yalnızca seçili
            </button>
          </div>
        )}
      </div>
      <div className="fs-b" id="ps-b">
        {bos ? <p className="psg">Sonuç yok</p> : govde}
      </div>
    </Pencere>
  )
}

/* Araç ekle / düzenle: marka → model → sürüm; araclar.json değerleri ve kaynağı */
const yilYaz = (y: [number, number]) => (y[0] === y[1] ? `${y[0]}` : `${y[0]}–${y[1]}`)
export function AracPenceresi({
  i,
  K,
  kapat,
  degisti,
}: {
  i: number | null
  K: Motor
  kapat: () => void
  degisti: () => void
}) {
  const [L, setL] = useState<AracKayit[] | null>(null),
    [hata, setHata] = useState("")
  const [marka, setMarka] = useState(""),
    [model, setModel] = useState(""),
    [surum, setSurum] = useState(""),
    [ad, setAd] = useState("")
  const son = useRef<number | null>(null)
  const eski = i !== null && i >= 0 ? K.profil.araclar[i] : null
  useEffect(() => {
    if (i === null) {
      son.current = null
      return
    }
    if (son.current === i) return
    son.current = i
    setHata("")
    setAd(eski?.ad || "")
    setMarka("")
    setModel("")
    setSurum("")
    aracVeri()
      .then(d => {
        setL(d.araclar)
        if (eski) {
          setMarka(eski.marka)
          setModel(eski.model)
          setSurum(d.araclar.some(x => x.id === eski.id) ? eski.id : "")
        } else setTimeout(() => document.getElementById("as-marka")?.focus(), 0)
      })
      .catch(() => setHata("Araç listesi yüklenemedi. Bağlantını kontrol edip yeniden dene."))
  }, [i, eski])
  const markalar = L ? [...new Set(L.map(x => x.marka))].toSorted(tr) : []
  const modeller = L && marka ? [...new Set(L.filter(x => x.marka === marka).map(x => x.model))].toSorted(tr) : []
  const surumler = L && model ? L.filter(x => x.marka === marka && x.model === model) : []
  const k = L && surum ? L.find(x => x.id === surum) || null : null
  const eskiKaldi = !!eski && !k && eski.marka === marka && eski.model === model
  const markaSec = (m: string) => {
    setMarka(m)
    const ms = L ? [...new Set(L.filter(x => x.marka === m).map(x => x.model))] : []
    modelSec(m && ms.length === 1 ? ms[0] : "", m)
  }
  const modelSec = (md: string, m = marka) => {
    setModel(md)
    const ss = L && md ? L.filter(x => x.marka === m && x.model === md) : []
    setSurum(ss.length === 1 ? ss[0].id : "")
  }
  const kaydet = () => {
    if (!k && !eskiKaldi) return
    const o: Record<string, unknown> = k ? aracKopya(k) : { ...eski }
    delete o.ad
    const a2 = ad.trim().slice(0, 30)
    if (a2) o.ad = a2
    const [a] = K.aracNorm([o])
    if (!a) return
    const P = K.profil
    if (eski) P.araclar[i!] = a
    else P.araclar.push(a)
    if (P.araclar[0] === a) P.arac = aracMarka(a.marka) // varsayılan aracın markası kampanya eşleşmesine
    an("profil", "araç " + a.marka)
    degisti()
    kapat()
  }
  const ok = !!k || eskiKaldi
  return (
    <Pencere acik={i !== null} kapat={kapat} className="fsheet as" labelledby="as-t">
      <div className="fs-h">
        <span id="as-t">{eski ? "Aracı düzenle" : "Araç ekle"}</span>
        <button type="button" aria-label="Kapat" onClick={kapat}>
          {IC.x}
        </button>
      </div>
      <div className="fs-b" id="as-b">
        <label className="alab">
          Marka
          <select id="as-marka" aria-label="Marka" value={marka} onChange={e => markaSec(e.target.value)}>
            {!L ? (
              <option value="">{hata ? "Araç listesi yüklenemedi" : "Yükleniyor…"}</option>
            ) : (
              <>
                <option value="">Marka seç</option>
                {markalar.map(x => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </>
            )}
          </select>
        </label>
        <label className="alab">
          Model
          <select
            id="as-model"
            aria-label="Model"
            disabled={!marka}
            value={model}
            onChange={e => modelSec(e.target.value)}
          >
            {marka && (
              <>
                <option value="">Model seç</option>
                {modeller.map(x => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </>
            )}
          </select>
        </label>
        <label className="alab">
          Sürüm
          <select
            id="as-surum"
            aria-label="Sürüm"
            disabled={!surumler.length}
            value={surum}
            onChange={e => setSurum(e.target.value)}
          >
            {surumler.length > 1 && <option value="">Sürüm seç</option>}
            {surumler.map(x => (
              <option
                key={x.id}
                value={x.id}
              >{`${x.surum || "Standart"} · ${vg(x.kwh)} kWh · ${x.menzil} km · ${yilYaz(x.yil)}`}</option>
            ))}
          </select>
        </label>
        {k ? (
          <div className="abil" id="as-bil">
            <span style={{ float: "right", margin: "-4px -6px 0 0" }}>
              <TipDugme
                cls="rp-ib"
                label="Kaynak"
                linkAd="Kaynak"
                link={/^https?:\/\//.test(k.u || "") ? k.u : undefined}
                tip={
                  (k.k === "resmi"
                    ? "Değerler üreticinin resmi sayfasından alındı."
                    : k.k === "db"
                      ? "Değerler dolubatarya.com derlemesinden alındı (üçüncü taraf derleme, resmi sayfada doğrulanmadı)."
                      : "Değerler OpenEV Data (CDLA-Permissive-2.0) verisinden alındı.") +
                  " Rota planlamada hız, eğim ve hava sıcaklığına göre düzeltilir."
                }
              >
                {IC.bilgi}
              </TipDugme>
            </span>
            <b>Batarya</b> {vg(k.kwh)} kWh{k.brut ? " (brüt)" : ""} · <b>Menzil</b> {k.menzil} km {k.dongu || "WLTP"}
            <br />
            <b>Ortalama tüketim</b> {vg(k.wh / 10)} kWh/100 km · <b>Şarj</b> AC {vg(k.ac || 0)} kW
            {k.dc ? ` · DC ${Math.round(k.dc)} kW` : ""}
            {k.dk ? ` · %${k.dka || "10-80"}: ${vg(k.dk)} dk` : ""}
          </div>
        ) : eskiKaldi ? (
          <div className="abil" id="as-bil">
            Bu araç artık listede yok; kayıtlı değerleri korunur. Başka sürüm seçebilirsin.
          </div>
        ) : null}
        <label className="alab">
          Takma ad <small>(isteğe bağlı)</small>
          <input
            className="field"
            id="as-ad"
            maxLength={30}
            placeholder="ör. Benim Togg"
            autoComplete="off"
            value={ad}
            onChange={e => setAd(e.target.value)}
            onKeyDown={e => {
              if (e.key === "Enter" && ok) kaydet()
            }}
          />
        </label>
        <p className="note" id="as-msg" role="status" aria-live="polite">
          {hata}
        </p>
      </div>
      <div className="fs-f">
        <button type="button" className="btn" id="as-vz" onClick={kapat}>
          Vazgeç
        </button>
        <button type="button" className="btn primary" id="as-ok" disabled={!ok} onClick={kaydet}>
          {eski ? "Kaydet" : "Ekle"}
        </button>
      </div>
    </Pencere>
  )
}
export { ARAC_EN_COK }
