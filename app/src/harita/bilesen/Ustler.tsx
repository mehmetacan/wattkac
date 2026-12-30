// Haritanın üstündeki denetimler: etkin filtre çipleri, hızlı filtreler, akım türü düğmeleri, konum düğmesi ve iletiler.
import { useSyncExternalStore, type ReactNode } from "react"
import { IC, U } from "@/components/simge"
import { ZINCIR, cevre } from "@/lib/cevre"
import { adet } from "@/lib/bicim"
import { INAPP } from "@/lib/olay"
import { sonRotaDinle, surenYolculuk, varisAdi } from "@/lib/sonRota"
import type { Kamp } from "@/motor/kampanya"
import {
  E,
  M,
  filtreAc,
  iletiKapat,
  kapatHepsi,
  panelSirasi,
  sheetDurum,
  tutamagaOdakla,
  useHarita,
} from "../cekirdek/depo"
import { akimSec, banaSec, cevreTemizle, ekTemizle, indSec, kampUygula, uygTemizle } from "../cekirdek/eylem"
import type { Filtre } from "../cekirdek/tipler"
import { ekAd } from "../cekirdek/ek"
import { kampAd, kampNot, kampSecili } from "../cekirdek/kampanya"
import { selectStation } from "../cekirdek/secim"
import { kapali } from "../cekirdek/suzme"
import { loadAll } from "../cekirdek/veri"
import { aramaKaldir } from "../cekirdek/yer"
import { seciliAdlar } from "../cekirdek/oneri"
import { kisaAdlar } from "./filtreSecenek"
import { konumDugme, korAd, yolKaldir, yolTumu, yolYenile, yuAc } from "../cekirdek/yol"

/** Hızlı indirim filtreleri: [filtre, ad, simge]. */
const INDIRIM: ["kbk" | "kuy", string, string][] = [
  ["kbk", "Kart indirimi", "s-kart"],
  ["kuy", "Uygulama indirimi", "s-uyg"],
]

const kampSimge = (c: Kamp) => {
  return c.tip === "ag" || c.tip === "uygulama" ? IC.uygulama : IC.banka
}

type CipOz = {
  /** Görünen yazıdan önce ve sonra yalnızca ekran okuyucuya söylenenler. */
  tur?: string
  is: string
  simge: ReactNode
  ac: () => void
  kaldirAd: string
  kaldir: () => void
  children: ReactNode
}
/** Etkin filtre çipi: dokununca filtreyi açar, ✕ kaldırır. */
function Cip({ tur, is, simge, ac, kaldirAd, kaldir, children }: CipOz) {
  return (
    <div className="fchip">
      <button type="button" className="fl" onClick={ac}>
        {simge}
        {tur && <span className="sr-only">{tur}: </span>}
        <span className="ft">{children}</span>
        <span className="sr-only">. {is}</span>
      </button>
      <button type="button" className="fx" aria-label={kaldirAd} title="Kaldır" onClick={kaldir}>
        {IC.x}
      </button>
    </div>
  )
}
const sonraFiltre = (f: () => void) => () => {
  f()
  tutamagaOdakla()
}

function YolCipi({ n }: { n: number }) {
  const y = M.yol
  if (!y) return null
  const alt = y.alt ? y.alt[y.ai || 0].ad + " · " : ""
  const bilgi = y.duz ? "Düz hat (yol bilgisi alınamadı)" : `${alt}${adet(y.km)} km`
  return (
    <Cip
      tur="Yol üstü"
      is="Yolu değiştir"
      simge={
        <span aria-hidden="true" className="fyi">
          <U id="s-yol" />
        </span>
      }
      ac={yuAc}
      kaldirAd="Yol üstü filtresini kaldır"
      kaldir={sonraFiltre(() => {
        kapatHepsi()
        yolKaldir()
      })}
    >
      <b>{y.bas ? `${y.bas.ad} – ${y.ad}` : y.ad}</b> yolu · {adet(n)} istasyon
      <span>
        {bilgi} · sapma en fazla {korAd(y.kor)}
      </span>
    </Cip>
  )
}

/** Başka yerden başlayan yol önizlemedir: araç ilerledikçe değişmez. Kişi isterse bulunduğu yerden takip başlar. */
const Onizleme = () => (
  <div className="fchip onz">
    <span>Önizleme</span>
    <button type="button" className="btn" onClick={() => yolYenile()}>
      Konumumdan takip et
    </button>
  </div>
)

/** Takip açıkken bırakılan yolculuk: rota planı kaldığı yerden açılır. */
function YolculukCipi() {
  const r = useSyncExternalStore(sonRotaDinle, surenYolculuk)
  if (!r) return null
  return (
    <a className="fchip" href="/rota/">
      <span className="fl">
        <U id="s-yol" />
        <span className="ft">
          <b>{varisAdi(r)} yolculuğun sürüyor</b>
          <span>Kaldığın yerden devam et</span>
        </span>
      </span>
    </a>
  )
}

/** Harita kişiyi izlerken bütün yolu görmek için. */
const TumYol = () => (
  <div className="fchip onz">
    <button type="button" className="btn" onClick={yolTumu}>
      Tüm rotayı göster
    </button>
  </div>
)

/** Alt penceredeki süzgeçler (yarım konum yoksa tam açılır). */
const suzgecleriAc = () => sheetDurum(panelSirasi()[1])

function KampanyaCipi({ c, n }: { c: Kamp; n: number }) {
  const nt = kampNot(c).slice(0, 2).join(" · ")
  return (
    <Cip
      tur="Kampanya filtresi"
      is="Filtreleri aç"
      simge={kampSimge(c)}
      ac={suzgecleriAc}
      kaldirAd="Kampanya filtresini kaldır"
      kaldir={sonraFiltre(() => kampUygula(""))}
    >
      <b>{kampAd(c)}</b> · {adet(n)} istasyon{nt && <span>{nt}</span>}
    </Cip>
  )
}

function UygulamaCipi({ n }: { n: number }) {
  const l = seciliAdlar(M.f)
  if (!l.length) return null
  return (
    <Cip
      tur="Uygulama filtresi"
      is="Seçimi değiştir"
      simge={IC.uygulama}
      ac={filtreAc}
      kaldirAd="Uygulama filtresini kaldır"
      kaldir={sonraFiltre(uygTemizle)}
    >
      <b>{kisaAdlar(l, 2)}</b> ile şarj · {adet(n)} istasyon
    </Cip>
  )
}

function EkCipi({ ad }: { ad: string }) {
  return (
    <Cip
      tur="Asistan koşulları"
      is="Filtreleri aç"
      simge={<U id="s-asistan" />}
      ac={suzgecleriAc}
      kaldirAd="Asistan koşullarını kaldır"
      kaldir={sonraFiltre(ekTemizle)}
    >
      <b>{ad}</b>
    </Cip>
  )
}

/** Yakınında istenen yerler ("Restoran", "Köfteci Yusuf"): liste kapalıyken de görünsün. */
function CevreCipi({ f }: { f: Filtre }) {
  const ad = [...cevre(f.cevre).map(c => c[2]), ...[...f.zincir].map(z => ZINCIR[z][1])].join(", ")
  if (!ad) return null
  return (
    <Cip
      is="Filtreleri aç"
      simge={<U id="s-asistan" />}
      ac={suzgecleriAc}
      kaldirAd="Yakınında filtresini kaldır"
      kaldir={sonraFiltre(cevreTemizle)}
    >
      Yakınında <b>{ad}</b>
    </Cip>
  )
}

const aramaya = () => E.mq?.focus()
function AramaCipi({ q, n }: { q: string; n: number }) {
  return (
    <Cip
      tur="Arama"
      is="Aramayı düzenle"
      simge={<U id="s-ara" />}
      ac={aramaya}
      kaldirAd="Aramayı kaldır"
      kaldir={() => {
        aramaKaldir()
        aramaya()
      }}
    >
      <b>“{q}”</b> · {adet(n)} istasyon
    </Cip>
  )
}

export function FiltreCipleri() {
  const x = useHarita(() => ({
    n: M.filtered.length,
    yol: M.yol,
    ai: M.yol?.ai,
    kor: M.yol?.kor,
    bas: M.yol?.bas,
    takip: M.takip,
    kamp: kampSecili(),
    uyg: M.f.uyg,
    ag: M.f.brands,
    q: M.f.q,
    ek: M.f.ek,
    f: M.f,
  }))
  return (
    <div className="ov fchips" id="fchips" aria-live="polite">
      <YolculukCipi />
      {x.yol && <YolCipi n={x.n} />}
      {x.bas && <Onizleme />}
      {x.yol && x.takip && <TumYol />}
      {x.kamp && <KampanyaCipi c={x.kamp} n={x.n} />}
      <UygulamaCipi n={x.n} />
      <CevreCipi f={x.f} />
      {x.ek && <EkCipi ad={ekAd(x.ek)} />}
      {x.q && <AramaCipi q={x.q} n={x.n} />}
    </div>
  )
}

/** "Bana özel": haritada simge düğmesi, alt penceredeki süzgeçlerde yazılı çip. */
export function BanaDugmesi({ cip = false }: { cip?: boolean }) {
  const secili = useHarita(() => M.f.bana)
  return (
    <button
      type="button"
      className={cip ? "chip" : "mbtn"}
      title="Bana özel"
      aria-label="Bana özel: profilinde seçtiğin ağlar"
      aria-pressed={secili}
      onClick={banaSec}
    >
      <U id="s-bana" />
      {cip && " Bana özel"}
    </button>
  )
}

/** Kart ve uygulama indirimi düğmeleri: haritada sağda, (telefonda liste açıkken) liste araç satırında. */
export function HizliFiltre({ cls }: { cls?: string }) {
  const f = useHarita(() => ({ kbk: M.f.kbk, kuy: M.f.kuy, cnt: M.cnt }))
  return (
    <div className={cls || "ov qf"} role="group" aria-label="Hızlı filtreler">
      {INDIRIM.map(([k, ad, simge]) => {
        const dis = kapali(k, f[k])
        return (
          <button
            type="button"
            key={k}
            className="mbtn"
            title={ad}
            aria-label={ad}
            aria-pressed={f[k]}
            disabled={dis}
            onClick={() => indSec(k)}
          >
            <U id={simge} />
          </button>
        )
      })}
      {!cls && <BanaDugmesi />}
    </div>
  )
}

/** Akım türleri: [değer, açıklama, kısa ad]. */
const AKIM: ["ac" | "dc" | "hpc", string, string][] = [
  ["ac", "AC: normal şarj", "AC"],
  ["dc", "DC: hızlı şarj (120 kW altı)", "DC"],
  ["hpc", "Çok hızlı DC: 120 kW ve üzeri", "DC+"],
]

/** Akım düğmeleri: haritada ve (telefonda liste tam açıkken) liste araç satırında; görünüşü CSS'te (.sortbar .seg). */
export function AkimDugmeleri() {
  const { akim } = useHarita(() => ({ akim: M.f.akim, cnt: M.cnt }))
  return (
    <div className="seg" role="group" aria-label="Akım türü">
      {AKIM.map(([v, t, k]) => (
        <button
          type="button"
          key={v}
          className="mbtn"
          title={t}
          aria-label={t}
          aria-pressed={akim.has(v)}
          disabled={kapali(v, akim.has(v))}
          onClick={() => akimSec(v)}
        >
          <U id={"s-" + v} />
          <i aria-hidden="true">{k}</i>
        </button>
      ))}
    </div>
  )
}

export function KonumDugmesi() {
  const { takip, bekle } = useHarita(() => ({
    takip: M.takip,
    bekle: M.konumBekle,
  }))
  return (
    <button
      type="button"
      className={"mbtn locbtn" + (takip ? " takip" : "") + (bekle ? " busy" : "")}
      id="loc"
      aria-label="Konumuma git"
      title="Konumuma git"
      onClick={konumDugme}
    >
      <U id="s-konum" />
    </button>
  )
}

const IOS = /iPhone|iPad|iPod/i.test(navigator.userAgent)
/** Uygulama içi tarayıcı (Instagram vb.) konumu paylaşmıyor: gerçek tarayıcıda açma yolu. */
function UygulamaIci() {
  if (IOS)
    return (
      <>
        Uygulama içi tarayıcı konumunu paylaşmıyor. Sağ üstteki <b>⋯</b> menüsünden <b>“Tarayıcıda aç”</b> dersen
        yakınındaki istasyonları görürsün.
      </>
    )
  return (
    <>
      Uygulama içi tarayıcı konumunu paylaşmıyor.
      <br />
      <a className="btn" href={`intent://${location.host}${location.pathname}${location.hash}#Intent;scheme=https;end`}>
        Tarayıcıda aç
      </a>
    </>
  )
}

/** iPhone'da konum izni her açılışta sorulmasın: Safari'de siteye kalıcı izin vermenin yolu. */
function KaliciIzin() {
  return (
    <>
      Konum izni her seferinde sorulmasın: Safari'de adres çubuğundaki <b>aA</b> → <b>Web Sitesi Ayarları</b> →{" "}
      <b>Konum</b> → <b>İzin Ver</b> ya da <b>Ayarlar</b> → <b>Safari</b> → <b>Konum</b> → <b>İzin Ver</b>.
    </>
  )
}

/** Profilde ağ seçilmemişken "Bana özel"e dokununca. */
const BanaBos = () => (
  <>
    Profilinde seçili şarj ağı yok.
    <br />
    <a className="btn" href="/profil/">
      Ağlarımı seç
    </a>
  </>
)

function KonumMetni({ tur }: { tur: "konum" | "izin" | "bana" }) {
  if (tur === "bana") return <BanaBos />
  if (tur === "izin") return <KaliciIzin />
  if (INAPP) return <UygulamaIci />
  return "Konumun kullanılamadı. Haritayı kaydırarak yer seçebilirsin."
}

const OneriAc = ({ id }: { id: string }) => (
  <>
    <br />
    <button
      type="button"
      className="btn"
      onClick={() => {
        iletiKapat()
        selectStation(id)
      }}
    >
      Öneriyi göster
    </button>
  </>
)

export function Ileti() {
  const m = useHarita(() => M.msg)
  if (!m) return <div className="mapmsg" id="mapmsg" hidden />
  // Alttan sabitli kutu metin uzayınca yukarı büyür: konum uyarısı ayrı öğe olarak çizilir ("yükleniyor" kutusu
  // büyümüş sayılmaz, düzen kayması/CLS olmaz)
  if (m.tur)
    return (
      <div key={m.tur} className="mapmsg soft" id="mapmsg">
        <KonumMetni tur={m.tur} />
        <button type="button" className="mx" aria-label="Kapat" onClick={iletiKapat}>
          {IC.x}
        </button>
      </div>
    )
  return (
    <div key="ileti" className={"mapmsg" + (m.bad ? " bad" : "")} id="mapmsg" role="status">
      {m.t}
      {m.retry && (
        <>
          <br />
          <button type="button" className="btn" onClick={() => void loadAll()}>
            Tekrar dene
          </button>
        </>
      )}
      {m.oneri && <OneriAc id={m.oneri} />}
    </div>
  )
}
