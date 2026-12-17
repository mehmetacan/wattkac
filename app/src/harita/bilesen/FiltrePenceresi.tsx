// Harita filtreleri penceresi: kampanya, akım türü, indirim, uygulama, yakındaki yerler, marka, tanımsız istasyonlar.
// Sayılar bağlantılıdır (bkz. cekirdek/suzme.ts). İçerik yalnızca pencere açıkken çizilir.
import { useEffect, useRef, type ReactNode } from "react"
import { TipDugme, closeTip } from "@/components/ipucu"
import { IC, U } from "@/components/simge"
import { adet } from "@/lib/bicim"
import { CEVRE, logoMu } from "@/lib/cevre"
import { markaStili } from "@/lib/marka"
import { pretty } from "@/lib/metin"
import { ALL } from "@/motor/kampanya"
import { M, degisti, useHarita, veri } from "../cekirdek/depo"
import { akimSec, cevreSec, indSec, kampUygula, mTemizle, markaSec, tumSec, uygSec } from "../cekirdek/eylem"
import { kampAd, kampSecili } from "../cekirdek/kampanya"
import { kapali, mFiltreSay } from "../cekirdek/suzme"
import { MarkaArama } from "./MarkaArama"
import { MARKA_ILK, markaSatirlari, uygSatirlari } from "./filtreSecenek"
import { KapatDugme, Pencere } from "@/components/Pencere"
import { AKIM, INDIRIM, kampSimge } from "./Ustler"

const Bilgi = ({ metin, ad }: { metin: string; ad: string }) => (
  <TipDugme cls="ibtn" tip={metin} label={ad + " hakkında bilgi"}>
    {IC.bilgi}
  </TipDugme>
)

function Baslik({ id, ad, bilgi }: { id: string; ad: string; bilgi?: string }) {
  return (
    <div className="fsh">
      <h3 id={id}>{ad}</h3>
      {bilgi && <Bilgi metin={bilgi} ad={ad} />}
    </div>
  )
}

type SatirOz = {
  secili: boolean
  simge?: ReactNode
  ad: ReactNode
  n: number
  tik: () => void
  etiket?: string
  kapali?: boolean
  gizli?: boolean
}
function Satir({ secili, simge, ad, n, tik, etiket, kapali: dis, gizli }: SatirOz) {
  return (
    <button
      type="button"
      className="frow"
      aria-pressed={secili}
      aria-label={etiket}
      disabled={dis}
      hidden={gizli}
      onClick={tik}
    >
      {simge && <span className="fic">{simge}</span>}
      <span className="fad">{ad}</span>
      <span className="fn">{adet(n)}</span>
      <span className="fck" aria-hidden="true" />
    </button>
  )
}

const Nokta = ({ renk }: { renk: string }) => (
  <span className="bdot" style={{ "--bg-b": renk } as React.CSSProperties} />
)

function KampanyaBolumu() {
  const c = useHarita(kampSecili)
  if (!c) return null
  const bilgi = c.st.includes(ALL)
    ? "Bu kampanya tüm istasyonlarda geçerli; harita kampanyaya göre daralmaz."
    : "Yalnızca kampanyanın geçerli olduğu istasyonlar gösteriliyor. Kaldırmak için satıra dokun."
  return (
    <>
      <Baslik id="mfs-kh" ad="Kampanya" bilgi={bilgi} />
      <div className="flist" role="group" aria-labelledby="mfs-kh">
        <button
          type="button"
          className="frow"
          aria-pressed="true"
          aria-label={`Kampanya filtresi: ${kampAd(c)}. Kaldır`}
          onClick={() => kampUygula("")}
        >
          <span className="fic">{kampSimge(c)}</span>
          <span className="fad">{kampAd(c)}</span>
          <span className="fx" aria-hidden="true">
            {IC.x}
          </span>
        </button>
      </div>
    </>
  )
}

function AkimBolumu() {
  const { akim } = useHarita(() => ({ akim: M.f.akim, cnt: M.cnt }))
  return (
    <>
      <Baslik
        id="mfs-ah"
        ad="Akım türü"
        bilgi="Birden fazlası seçilebilir; hiçbiri seçili değilse hepsi görünür. Çok hızlı DC: 120 kW ve üzeri. Seçimlerinle haritadaki alanda olmayan tür soluk görünür."
      />
      <div className="segc" role="group" aria-labelledby="mfs-ah">
        {AKIM.map(([v, t, k]) => (
          <button
            type="button"
            key={v}
            aria-pressed={akim.has(v)}
            title={t}
            aria-label={t}
            disabled={kapali(v, akim.has(v))}
            onClick={() => akimSec(v)}
          >
            {v === "hpc" ? (
              <>
                DC <small>120 kW+</small>
              </>
            ) : (
              k
            )}
          </button>
        ))}
      </div>
    </>
  )
}

function IndirimBolumu() {
  const { f, cnt } = useHarita(() => ({ f: M.f, cnt: M.cnt }))
  return (
    <>
      <Baslik
        id="mfs-ih"
        ad="İndirim"
        bilgi="İstasyon: ağın herkese açık kendi indirimi. Kart: o ağda geçerli banka kartı kampanyası. Uygulama: şarjı bir uygulamadan (ör. Rotawatt) başlatınca bugün geçerli kampanya. Bölüm içinde herhangi biri, bölümler arasında hepsi geçerli olur; sayılar öteki seçimlerine göre, haritadaki alan için."
      />
      <div className="flist" role="group" aria-labelledby="mfs-ih">
        {INDIRIM.map(([k, ad, simge]) => (
          <Satir
            key={k}
            secili={f[k]}
            simge={<U id={simge} />}
            ad={ad}
            n={cnt?.[k] || 0}
            tik={() => indSec(k)}
            kapali={kapali(k, f[k])}
          />
        ))}
      </div>
    </>
  )
}

function UygulamaBolumu() {
  const { l, bos } = useHarita(
    () => ({ l: uygSatirlari(), bos: mFiltreSay() > 0, h: M.hesap }),
    (a, b) => a.h === b.h && a.bos === b.bos,
  )
  if (!l.length) {
    if (!bos) return null
    return (
      <>
        <Baslik id="mfs-uh" ad="Uygulama" />
        <p className="fbos">Bu seçimlerle haritadaki alanda uygulama yok.</p>
      </>
    )
  }
  return (
    <>
      <Baslik
        id="mfs-uh"
        ad="Uygulama"
        bilgi="Seçtiğin uygulamayla şarj başlatılabilen istasyonlar kalır. Rotawatt ve Voltla birçok ağda geçer; ağ uygulamaları kendi ağında ve ortak kullanım anlaşması olan ağlarda. Sayılar haritadaki alan için."
      />
      <div className="flist" role="group" aria-labelledby="mfs-uh">
        {l.map(u => (
          <Satir
            key={u.id}
            secili={u.secili}
            simge={
              u.ilk.tur === "coklu" ? IC.uygulama : <Nokta renk={u.ilk.ag ? markaStili(u.ilk.ag)[0] : "var(--ico)"} />
            }
            ad={u.ad}
            n={u.n}
            tik={() => uygSec(u.id)}
            etiket={`${u.tamAd}: ${adet(u.n)} istasyon`}
          />
        ))}
      </div>
    </>
  )
}

function CevreBolumu() {
  const { cevre, cv } = useHarita(() => ({ cevre: M.f.cevre, cv: M.cvCnt }))
  if (!veri.cevreVar) return null
  return (
    <>
      <Baslik
        id="mfs-yh"
        ad="Yakınında"
        bilgi="İstasyonun yaklaşık 250 m yakınında olanlar (OpenStreetMap verisi; eksik olabilir). Birden fazlası seçilirse hepsi yakında olmalı. Sayılar haritadaki alan için."
      />
      <div className="flist" role="group" aria-labelledby="mfs-yh">
        {CEVRE.map(([bit, simge, ad]) => (
          <Satir
            key={bit}
            secili={!!(cevre & bit)}
            simge={
              <span className="cve" aria-hidden="true">
                {logoMu(simge) ? <span className={"zlg " + simge} /> : simge}
              </span>
            }
            ad={ad}
            n={cv[bit] || 0}
            tik={() => cevreSec(bit)}
          />
        ))}
      </div>
    </>
  )
}

function tumunuGoster() {
  M.mbAll = true
  degisti()
  requestAnimationFrame(() =>
    document.querySelectorAll<HTMLElement>("#mfs-mc .frow:not(.fmore)")[MARKA_ILK]?.focus({ preventScroll: true }),
  )
}

const MarkaBasligi = () => (
  <Baslik
    id="mfs-mh"
    ad="Marka"
    bilgi="Haritadaki alanda öteki seçimlerine uyan markalar. Birden fazlası seçilebilir; seçililer üstte durur."
  />
)

function MarkaBolumu({ kutu }: { kutu: React.RefObject<HTMLDivElement | null> }) {
  const x = useHarita(
    () => ({
      l: markaSatirlari(),
      ara: !!M.mbq.trim(),
      hepsi: M.mbAll,
      odak: M.mbAra,
      var: mFiltreSay() > 0,
      h: M.hesap,
      q: M.mbq,
    }),
    (a, b) => a.h === b.h && a.q === b.q && a.hepsi === b.hepsi && a.odak === b.odak && a.var === b.var,
  )
  if (!x.l.length)
    return (
      <>
        <MarkaBasligi />
        <p className="fbos">{x.var ? "Bu seçimlerle haritadaki alanda marka yok." : "Haritadaki alanda marka yok."}</p>
      </>
    )
  return (
    <>
      <MarkaBasligi />
      <MarkaArama kutu={kutu} />
      <div className="flist" id="mfs-mc" role="group" aria-labelledby="mfs-mh">
        {x.l.map(b => (
          <Satir
            key={b.ad}
            secili={b.secili}
            simge={<Nokta renk={markaStili(b.ad)[0]} />}
            ad={pretty(b.ad)}
            n={b.n}
            tik={() => markaSec(b.ad)}
            gizli={!b.gorunur}
          />
        ))}
        <button
          type="button"
          className="frow fmore"
          id="mfs-mm"
          hidden={x.ara || x.hepsi || x.l.length <= MARKA_ILK}
          onClick={tumunuGoster}
        >
          <span className="fad">Tümünü göster</span>
          <span className="fn">{adet(x.l.length)}</span>
          <span className="fck" aria-hidden="true" />
        </button>
      </div>
      <p className="fbos" id="mfs-mn" hidden={!x.ara || x.l.some(b => b.gorunur)}>
        Bu alanda bu adla marka yok. Haritayı uzaklaştırıp tekrar dene.
      </p>
      {x.odak && <div className="mbq-bos" aria-hidden="true" />}
    </>
  )
}

function Tanimsiz() {
  const tum = useHarita(() => M.f.tum)
  return (
    <div className="flist ftek">
      <div className="frow tg">
        <label className="fad" htmlFor="m-tum">
          Tanımsız istasyonları göster
        </label>
        <Bilgi
          metin="Markası bilinmeyen ya da tanınmayan istasyonlar varsayılan olarak gizlenir."
          ad="Tanımsız istasyonlar"
        />
        <input
          type="checkbox"
          role="switch"
          aria-checked={tum}
          className="sw"
          id="m-tum"
          checked={tum}
          onChange={e => tumSec(e.target.checked)}
        />
      </div>
    </div>
  )
}

function Goster({ kapat }: { kapat: () => void }) {
  const n = useHarita(() => (M.f.kamp || M.f.q ? M.filtered.length : M.view.length))
  return (
    <button type="button" className="btn primary" id="mfs-ok" onClick={kapat}>
      {adet(n)} istasyonu göster
    </button>
  )
}

const kapat = () => {
  M.filtreAcik = false
  degisti()
}

function Icerik() {
  const kutu = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (kutu.current) kutu.current.scrollTop = 0
  }, [])
  return (
    <>
      <div className="fs-h">
        <span>Harita filtreleri</span>
        <KapatDugme kapat={kapat} id="mfs-x" />
      </div>
      <div className="fs-b" id="mfs-b" ref={kutu} onScroll={() => closeTip()}>
        <KampanyaBolumu />
        <AkimBolumu />
        <IndirimBolumu />
        <UygulamaBolumu />
        <CevreBolumu />
        <MarkaBolumu kutu={kutu} />
        <Tanimsiz />
      </div>
      <div className="fs-f">
        <button type="button" className="btn" id="mfs-clear" onClick={mTemizle}>
          Temizle
        </button>
        <Goster kapat={kapat} />
      </div>
    </>
  )
}

export function FiltrePenceresi() {
  const { acik, ara } = useHarita(() => ({ acik: M.filtreAcik, ara: M.mbAra }))
  return (
    <Pencere
      acik={acik}
      kapat={kapat}
      className={"fsheet mfs" + (ara ? " ara" : "")}
      label="Harita filtreleri"
      ilkOdak="#mfs-ok"
    >
      {acik && <Icerik />}
    </Pencere>
  )
}
