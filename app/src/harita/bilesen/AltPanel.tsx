// Alt pencere (masaüstünde soldaki liste): tutamak ve başlık, yol üstü menzil çubuğu, liste ya da istasyon detayı.
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react"
import { closeTip } from "@/components/ipucu"
import { IC } from "@/components/simge"
import { useMedya } from "@/lib/medya"
import { surukleme } from "@/lib/surukle"
import { E, M, YMZ, degisti, panelSirasi, sheetDurum, useHarita } from "../cekirdek/depo"
import { listeOgeleri } from "../cekirdek/liste"
import { detayKapat, tutamakTik } from "../cekirdek/secim"
import { menzilAdim, menzilIndeks, menzilSec, menzilYazi } from "../cekirdek/yolMenzil"
import { Detay } from "./Detay"
import { DetayBaslik } from "./DetayBaslik"
import { Liste } from "./Liste"
import { YerKart } from "./YerKart"
import { useSurukle, useTutamak } from "./surukle"

/** Dar ekran mı (alt pencere yerleşimi). */
const useDar = () => useMedya("(max-width: 899px)")

/** Başlığın sağı: kapalıyken "Listele"; iki konumlu pencerede (aranan yer) açıkken "Haritaya dön". */
function Ok({ acik, iki }: { acik: boolean; iki: boolean }) {
  if (acik && !iki) return null
  return (
    <span className={"tg" + (acik ? "" : " lst-ac")}>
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

/** Kaydırıcı bırakıldı. Güncel değer okunur: arada başka tuşa basıldıysa eskisine dönülmesin. */
const bitti = () =>
  setTimeout(() => {
    if (YMZ.surukle && M.yol) menzilSec(menzilIndeks(M.yol), true)
  }, 50)

/** Yol üstü menzil çubuğu (listenin kaydırılan bölümünün dışında). */
function Menzil() {
  const x = useHarita(() => {
    const y = M.yol
    if (!y || M.sel) return null
    return { n: menzilAdim(y).length, i: menzilIndeks(y), yazi: menzilYazi(y) }
  })
  if (!x) return null
  return (
    <div className="ymz" id="sh-mz">
      <label htmlFor="mz">
        <span>Şarjım kaç km götürür?</span>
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
        onKeyUp={bitti}
      />
    </div>
  )
}

const yolTarifiAc = () => {
  M.yolTarifiAcik = true
  degisti()
}

/** Dokunulan yer "Listele" yazısı mı. Tutamak işaretçiyi yakaladığı için tıklamanın hedefi hep tutamaktır: konuma bakılır. */
const listeleMi = (e: React.MouseEvent) => !!document.elementFromPoint(e.clientX, e.clientY)?.closest(".lst-ac")

/** Tutamağa dokunma; sürüklemenin bıraktığı tıklama yok sayılır. "Listele" yazısı listeyi doğrudan tam açar. */
const tutamakTiklandi = (e: React.MouseEvent) => {
  e.stopPropagation()
  if (surukleme.yeni) return
  if (M.s === "peek" && listeleMi(e)) return sheetDurum("full")
  tutamakTik()
}

/** Adı içindeki yazıdır (sayaç ve "Listele"); yazı yokken (istasyon açık) ayrıca söylenir. */
const Tutamak = ({ ad, acik, children }: { ad?: string; acik: boolean; children: ReactNode }) => (
  <button type="button" className="handle" id="handle" aria-label={ad} aria-expanded={acik} onClick={tutamakTiklandi}>
    <span className="bar" />
    {children}
  </button>
)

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

/** Aranan yerin kartı; telefonda liste tam açılınca (`tam`) yerini listeye bırakır. */
const yerUstVar = (tam: boolean) => !M.sel && !M.group && !!M.yer && !M.yol && !tam

/** Pencerenin geçişi (harita.css → --kayma) bittikten sonra. */
const KAYMA_MS = 260

/**
 * Kapalı pencerenin içeriği odaklanamaz (inert). Geçiş bitince değişir: inert bütün satırlara miras kalır, hareketin ilk
 * karesinde değişirse pencere geç başlar.
 */
function useKapali(peek: boolean) {
  const [kapali, setKapali] = useState(peek)
  useEffect(() => {
    const t = setTimeout(() => setKapali(peek), KAYMA_MS)
    return () => clearTimeout(t)
  }, [peek])
  return kapali
}

export function AltPanel({ ust }: { ust: RefObject<HTMLDivElement | null> }) {
  const sheet = useRef<HTMLDivElement>(null)
  const shb = useRef<HTMLDivElement>(null)
  const dar = useDar()
  const { s, peek, yerUst } = useHarita(() => ({
    s: M.sel ? M.byId.get(M.sel) : undefined,
    peek: M.s === "peek",
    yerUst: yerUstVar(dar && M.s === "full"),
  }))
  const kapali = useKapali(peek)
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
      <Tutamak ad={s && "Listeyi aç veya kapat"} acik={!peek}>
        {!yerUst && (
          <span className="sh-h" id="sh-h">
            {!s && <ListeBaslik />}
          </span>
        )}
      </Tutamak>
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
        inert={dar && kapali}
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
