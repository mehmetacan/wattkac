// Alt pencere (masaüstünde soldaki liste): tutamak ve başlık, yol üstü menzil çubuğu, liste ya da istasyon detayı.
import { useRef, type RefObject } from "react"
import { closeTip } from "@/components/ipucu"
import { IC } from "@/components/simge"
import { adet } from "@/lib/bicim"
import { useMedya } from "@/lib/medya"
import { E, M, YMZ, degisti, panelSirasi, useHarita } from "../cekirdek/depo"
import { listeOgeleri } from "../cekirdek/liste"
import { detayKapat, tutamakTik } from "../cekirdek/secim"
import type { Yol } from "../cekirdek/tipler"
import { yolKalan } from "../cekirdek/yolHesap"
import { menzilAdim, menzilIndeks, menzilSec } from "../cekirdek/yolMenzil"
import { Detay } from "./Detay"
import { DetayBaslik } from "./DetayBaslik"
import { Liste } from "./Liste"
import { YerKart } from "./YerKart"
import { surukleme, useSurukle, useTutamak } from "./surukle"

/** Dar ekran mı (alt pencere yerleşimi). */
const useDar = () => useMedya("(max-width: 899px)")

/** Başlığın sağı: kapalıyken "Listele"; iki konumlu pencerede (aranan yer, yol üstü) açıkken "Haritaya dön". */
function Ok({ acik, iki }: { acik: boolean; iki: boolean }) {
  if (acik && !iki) return null
  return (
    <span className="tg">
      {acik ? "Haritaya dön" : "Listele"} <span aria-hidden="true">{acik ? "↓" : "↑"}</span>
    </span>
  )
}

function baslikMetni() {
  if (M.yol) {
    const bek = M.yol.bek || 0
    const yuzde = bek > 0 && M.yol.top ? ` · sapmalar hesaplanıyor %${Math.round(100 * (1 - bek / M.yol.top))}` : ""
    return { yer: `${M.yol.ad} yolunda`, ek: yuzde }
  }
  if (M.yer) return { yer: `${M.yer.ad} çevresinde`, ek: "" }
  return {
    yer: "haritadaki alanda",
    ek: M.f.kamp || M.f.q ? ` · toplam ${M.filtered.length}` : "",
  }
}

/** Tutamaktaki başlık satırı. */
function ListeBaslik() {
  const x = useHarita(() => ({
    acik: M.s !== "peek",
    iki: panelSirasi().length === 2,
    grup: M.group ? listeOgeleri().length : 0,
    yuklendi: M.all.length > 0,
    n: M.view.length,
    ...baslikMetni(),
  }))
  if (x.grup)
    return (
      <>
        <span className="back">
          {IC.geri}
          Tüm liste
        </span>
        <span className="tg grp">Bu noktada {x.grup} istasyon</span>
      </>
    )
  if (!x.yuklendi) return <b>Şarj istasyonları</b>
  return (
    <>
      <span className="sh-y">
        <b>{x.n}</b> istasyon · {x.yer}
        {x.ek && <span className="sn">{x.ek}</span>}
      </span>
      <Ok acik={x.acik} iki={x.iki} />
    </>
  )
}

/** Kaydırıcının yeri; sürüklenirken seçilen adım olduğu gibi kalır (en sağ "varışa kadar"). */
function kaydiriciYeri(y: Yol, a: number[]) {
  if (!YMZ.surukle) return menzilIndeks(y)
  return y.menzil ? Math.max(0, a.indexOf(y.menzil)) : a.length
}

/** Yol üstü menzil çubuğu (listenin kaydırılan bölümünün dışında). */
function Menzil() {
  const x = useHarita(() => {
    const y = M.yol
    if (!y || M.sel) return null
    const a = menzilAdim(y)
    const i = kaydiriciYeri(y, a)
    const yazi = i >= a.length ? `Varışa kadar · ${adet(yolKalan(y))} km` : `${a[i]} km'ye kadar`
    return { n: a.length, i, yazi }
  })
  if (!x) return null
  const bitti = () =>
    setTimeout(() => {
      if (YMZ.surukle) menzilSec(x.i, true)
    }, 50)
  return (
    <div className="ymz" id="sh-mz">
      <label htmlFor="mz">
        <span>Menzil</span>
        <b id="mz-v">{x.yazi}</b>
      </label>
      <input
        type="range"
        id="mz"
        min={0}
        max={x.n}
        step={1}
        value={x.i}
        aria-valuetext={x.yazi}
        style={
          {
            "--p": (x.n ? (100 * x.i) / x.n : 100) + "%",
          } as React.CSSProperties
        }
        onChange={e => menzilSec(+e.target.value, false)}
        onPointerUp={bitti}
        onPointerCancel={bitti}
        onLostPointerCapture={bitti}
        onBlur={bitti}
        onKeyUp={e => menzilSec(+e.currentTarget.value, true)}
      />
    </div>
  )
}

const yolTarifiAc = () => {
  M.yolTarifiAcik = true
  degisti()
}

/** Tutamağa dokunma; sürüklemenin bıraktığı tıklama yok sayılır. */
const tutamakTiklandi = (e: React.MouseEvent) => {
  e.stopPropagation()
  if (!surukleme.yeni) tutamakTik()
}

/** Aranan yerin kartı ve altında sayaç; sayaca dokununca liste tam açılır (sürüklenebilir de) */
function YerUst() {
  return (
    <>
      <div className="yerk-ust">
        <YerKart />
      </div>
      <button type="button" className="handle sh-say" onClick={tutamakTiklandi}>
        <span className="sh-h" id="sh-h">
          <ListeBaslik />
        </span>
      </button>
    </>
  )
}

export function AltPanel({ ust }: { ust: RefObject<HTMLDivElement | null> }) {
  const sheet = useRef<HTMLDivElement>(null)
  const shb = useRef<HTMLDivElement>(null)
  const dar = useDar()
  const { s, peek, yerUst } = useHarita(() => ({
    s: M.sel ? M.byId.get(M.sel) : undefined,
    peek: M.s === "peek",
    // Aranan yerin kartı alt pencerenin başında; telefonda liste tam açılınca yerini listeye bırakır
    yerUst: !!M.yer && !M.yol && !M.sel && !M.group && !(dar && M.s === "full"),
  }))
  useSurukle(sheet, ust)
  useTutamak(shb)
  const geri = () => {
    detayKapat()
    requestAnimationFrame(() => shb.current?.querySelector<HTMLElement>(".stn")?.focus({ preventScroll: true }))
  }
  return (
    <div
      className={"sheet" + (s ? " det" : "")}
      id="sheet"
      ref={el => {
        sheet.current = el
        E.sheet = el
      }}
    >
      <button type="button" className="handle" id="handle" aria-label="Listeyi aç veya kapat" onClick={tutamakTiklandi}>
        <span className="bar" />
        {!yerUst && (
          <span className="sh-h" id="sh-h">
            {!s && <ListeBaslik />}
          </span>
        )}
      </button>
      {yerUst && <YerUst />}
      {s && (
        <div className="dhead" id="sh-dh">
          <DetayBaslik s={s} geri={geri} />
        </div>
      )}
      <Menzil />
      <div
        className="sh-b"
        id="sh-b"
        inert={dar && peek}
        ref={el => {
          shb.current = el
          E.shb = el
        }}
        onScroll={() => closeTip()}
      >
        {s ? <Detay key={s.id} s0={s} onYol={yolTarifiAc} /> : <Liste />}
      </div>
    </div>
  )
}
