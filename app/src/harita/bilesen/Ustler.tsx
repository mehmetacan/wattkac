// Haritanın üstündeki denetimler: etkin filtre çipleri, hızlı filtreler, akım türü düğmeleri, konum düğmesi ve iletiler.
import type { ReactNode } from "react"
import { IC, U } from "@/components/simge"
import { adet } from "@/lib/bicim"
import { INAPP } from "@/lib/olay"
import type { Kamp } from "@/motor/kampanya"
import { E, M, filtreAc, iletiKapat, kapatHepsi, motor, useHarita } from "../cekirdek/depo"
import { akimSec, indSec, kampUygula, uygSec } from "../cekirdek/eylem"
import { kampAd, kampNot, kampSecili } from "../cekirdek/kampanya"
import { kapali } from "../cekirdek/suzme"
import { loadAll } from "../cekirdek/veri"
import { aramaKaldir } from "../cekirdek/yer"
import { konumDugme, korAd, yolKaldir, yuAc } from "../cekirdek/yol"

/** Hızlı indirim filtreleri: [filtre, ad, simge]. */
export const INDIRIM: ["kbk" | "kuy", string, string][] = [
  ["kbk", "Kart indirimi", "s-kart"],
  ["kuy", "Uygulama indirimi", "s-uyg"],
]

export const kampSimge = (c: Kamp) => {
  if (c.tip === "ag") return IC.ag
  return c.tip === "uygulama" ? IC.uygulama : IC.banka
}

type CipOz = {
  etiket: string
  simge: ReactNode
  ac: () => void
  kaldirAd: string
  kaldir: () => void
  children: ReactNode
}
/** Etkin filtre çipi: dokununca filtreyi açar, ✕ kaldırır. */
function Cip({ etiket, simge, ac, kaldirAd, kaldir, children }: CipOz) {
  return (
    <div className="fchip">
      <button type="button" className="fl" aria-label={etiket} onClick={ac}>
        {simge}
        <span className="ft">{children}</span>
      </button>
      <button type="button" className="fx" aria-label={kaldirAd} title="Kaldır" onClick={kaldir}>
        {IC.x}
      </button>
    </div>
  )
}
const sonraFiltre = (f: () => void) => () => {
  f()
  E.mfOpen?.focus()
}

function YolCipi({ n }: { n: number }) {
  const y = M.yol
  if (!y) return null
  const alt = y.alt ? y.alt[y.ai || 0].ad + " · " : ""
  const bilgi = y.duz ? "Düz hat (yol bilgisi alınamadı)" : `${alt}${adet(y.km)} km`
  return (
    <Cip
      etiket={`Yol üstü: ${y.ad}, ${n} istasyon. Yolu değiştir`}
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
      <b>{y.ad}</b> yolu · {adet(n)} istasyon
      <span>
        {bilgi} · sapma en fazla {korAd(y.kor)}
      </span>
    </Cip>
  )
}

function KampanyaCipi({ c, n }: { c: Kamp; n: number }) {
  const nt = kampNot(c).slice(0, 2).join(" · ")
  return (
    <Cip
      etiket={`Kampanya filtresi: ${kampAd(c)}, ${n} istasyon${nt ? ". " + nt : ""}. Filtreleri aç`}
      simge={kampSimge(c)}
      ac={filtreAc}
      kaldirAd="Kampanya filtresini kaldır"
      kaldir={sonraFiltre(() => kampUygula(""))}
    >
      <b>{kampAd(c)}</b> · {adet(n)} istasyon{nt && <span>{nt}</span>}
    </Cip>
  )
}

function UygulamaCipi({ id, n }: { id: string; n: number }) {
  const ua = motor.K.uygBul(id)
  if (!ua) return null
  return (
    <Cip
      etiket={`Uygulama filtresi: ${ua.ad}, ${n} istasyon. Filtreleri aç`}
      simge={IC.uygulama}
      ac={filtreAc}
      kaldirAd="Uygulama filtresini kaldır"
      kaldir={sonraFiltre(() => uygSec(id))}
    >
      <b>{ua.ad}</b> ile şarj · {adet(n)} istasyon
    </Cip>
  )
}

const aramaya = () => E.mq?.focus()
function AramaCipi({ q, n }: { q: string; n: number }) {
  return (
    <Cip
      etiket={`Arama: ${q}, ${n} istasyon. Aramayı düzenle`}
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
    kamp: kampSecili(),
    uyg: M.f.uyg,
    q: M.f.q,
  }))
  return (
    <div className="ov fchips" id="fchips" aria-live="polite">
      {x.yol && <YolCipi n={x.n} />}
      {x.kamp && <KampanyaCipi c={x.kamp} n={x.n} />}
      {x.uyg && <UygulamaCipi id={x.uyg} n={x.n} />}
      {x.q && <AramaCipi q={x.q} n={x.n} />}
    </div>
  )
}

export function HizliFiltre() {
  const f = useHarita(() => ({ kbk: M.f.kbk, kuy: M.f.kuy, cnt: M.cnt }))
  return (
    <div className="ov qf" id="qf" role="group" aria-label="Hızlı filtreler">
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
    </div>
  )
}

/** Akım türleri: [değer, açıklama, kısa ad]. */
export const AKIM: ["ac" | "dc" | "hpc", string, string][] = [
  ["ac", "AC: normal şarj", "AC"],
  ["dc", "DC: hızlı şarj (120 kW altı)", "DC"],
  ["hpc", "Çok hızlı DC: 120 kW ve üzeri", "DC+"],
]

/** Akım düğmeleri: haritada (#seg) ya da telefonda liste tam açıkken sıralama satırının başında çip olarak (liste). */
export function AkimDugmeleri({ liste = false }: { liste?: boolean }) {
  const { akim } = useHarita(() => ({ akim: M.f.akim, cnt: M.cnt }))
  return (
    <div className={liste ? "sbakim" : "seg"} id={liste ? undefined : "seg"} role="group" aria-label="Akım türü">
      {AKIM.map(([v, t, k]) => (
        <button
          type="button"
          key={v}
          className={liste ? "chip" : "mbtn"}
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

function KonumMetni({ tur }: { tur: "konum" | "izin" }) {
  if (tur === "izin") return <KaliciIzin />
  if (INAPP) return <UygulamaIci />
  return "Konumun kullanılamadı. Haritayı kaydırarak yer seçebilirsin."
}

export function Ileti() {
  const m = useHarita(() => M.msg)
  if (!m) return <div className="mapmsg" id="mapmsg" hidden />
  // Alttan sabitli kutu metin uzayınca yukarı büyür: konum uyarısı ayrı öğe olarak çizilir ("yükleniyor" kutusu
  // büyümüş sayılmaz, düzen kayması/CLS olmaz)
  if (m.tur === "konum" || m.tur === "izin")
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
    </div>
  )
}
