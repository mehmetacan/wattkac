// Haritanın üstündeki yer arama kutusu ve sonuç listesi.
import { useSyncExternalStore, type KeyboardEvent } from "react"
import { IC, U } from "@/components/simge"
import { Simsek } from "@/components/Kabuk"
import { KAY_IKON } from "@/components/YerSec"
import { uzaklik } from "@/lib/bicim"
import { mesafe } from "@/lib/konum"
import { fold } from "@/lib/metin"
import { E, M, abone, degisti, surumAl, useHarita } from "../cekirdek/depo"
import { qWords } from "../cekirdek/hesap"
import { useSes } from "../cekirdek/ses"
import type { Yer } from "../cekirdek/tipler"
import { aramaHesap, aramaTemizle, aramaUygula, aramaYaz, sonYerVar, yerSec, yerYukle } from "../cekirdek/yer"

/** Aranan sözcüğün ilk geçtiği yer vurgulanır (harf sayısı sadeleştirmeyle değişmiyorsa). */
function Vurgulu({ metin, w }: { metin: string; w: string[] }) {
  const f = fold(metin)
  const x = f.length === metin.length ? w.find(k => f.includes(k)) : undefined
  if (!x) return metin
  const i = f.indexOf(x)
  return (
    <>
      {metin.slice(0, i)}
      <mark>{metin.slice(i, i + x.length)}</mark>
      {metin.slice(i + x.length)}
    </>
  )
}

function YerSimgesi({ y, simge }: { y: Yer; simge: string }) {
  if (!y.kay) return <U id={simge} />
  const Ik = KAY_IKON[y.kay]
  return <Ik />
}

function YerSatir({
  y,
  i,
  w,
  simge,
  me,
}: {
  y: Yer
  i: number
  w: string[]
  simge: string
  me: { lat: number; lon: number } | null
}) {
  return (
    <button
      type="button"
      className="mqi yer"
      aria-label={[y.ad, y.alt].filter(Boolean).join(", ") + ": haritada göster"}
      onClick={() => yerSec(i)}
      onKeyDown={tus}
    >
      <span className="yi" aria-hidden="true">
        <YerSimgesi y={y} simge={simge} />
      </span>
      <span className="mt">
        <span className="t1">
          <Vurgulu metin={y.ad} w={w} />
        </span>
        <span className="t2">{[y.tur, y.alt].filter(Boolean).join(" · ")}</span>
      </span>
      {me && <span className="ds">{uzaklik(mesafe(me, y))}</span>}
    </button>
  )
}

/** Ok tuşlarıyla sonuçlar arasında gezinme; ilk sonuçtan yukarı arama kutusuna döner. */
function tus(e: KeyboardEvent<HTMLButtonElement>) {
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return
  const l = [...(e.currentTarget.closest("#mqr")?.querySelectorAll<HTMLElement>(".mqi") ?? [])]
  const i = l.indexOf(e.currentTarget)
  if (i < 0) return
  e.preventDefault()
  const hedef = e.key === "ArrowDown" ? l[i + 1] : l[i - 1] || E.mq
  hedef?.focus()
}

/** Kutu boşken: kayıtlı yerler ve son gidilenler. */
function SonYerler({ l, me }: { l: Yer[]; me: { lat: number; lon: number } | null }) {
  const sira = l.map((y, i) => ({ y, i, key: `${y.ad}|${y.lat}|${y.lon}` }))
  const kay = sira.filter(x => x.y.kay)
  const son = sira.filter(x => !x.y.kay)
  return (
    <>
      {kay.length > 0 && <div className="mqs">Kayıtlı yerlerim</div>}
      {kay.map(x => (
        <YerSatir key={x.key} y={x.y} i={x.i} w={[]} simge="c-pin" me={me} />
      ))}
      {son.length > 0 && <div className="mqs">Son gidilenler</div>}
      {son.map(x => (
        <YerSatir key={x.key} y={x.y} i={x.i} w={[]} simge="s-yol" me={me} />
      ))}
    </>
  )
}

/** Açıkken her durum değişikliğinde yeniden hesaplanır (uzak arama sonucu gelince de). */
function Sonuclar() {
  useSyncExternalStore(abone, surumAl)
  const r = aramaHesap()
  if (r.tur === "son") return <SonYerler l={r.l} me={M.me} />
  const durum = r.araniyor ? "Aranıyor…" : r.durum
  return (
    <>
      {r.l.map((y, i) => (
        <YerSatir key={`${y.ad}|${y.lat}|${y.lon}`} y={y} i={i} w={r.w} simge="c-pin" me={M.me} />
      ))}
      {durum && (
        <div className="mqe" role="status">
          {durum}
        </div>
      )}
    </>
  )
}

const aramaAcik = () => M.mqr && (qWords(M.mq).length > 0 || sonYerVar())

export function AramaSonuclari() {
  const acik = useHarita(aramaAcik)
  return (
    <div className="ov mqr" id="mqr" role="region" aria-label="Arama sonuçları" hidden={!acik}>
      {acik && <Sonuclar />}
    </div>
  )
}

function odaklandi() {
  M.srch = true
  M.mqr = true
  degisti()
  void yerYukle()?.then(degisti, () => undefined)
}
function odakGitti() {
  setTimeout(() => {
    if (M.mqr || document.activeElement === E.mq) return
    M.srch = false
    degisti()
  }, 0)
}
function kutuTus(e: KeyboardEvent<HTMLInputElement>) {
  if (e.key === "Enter") {
    e.preventDefault()
    aramaUygula()
    return
  }
  const ilk = e.key === "ArrowDown" ? document.querySelector<HTMLElement>("#mqr .mqi") : null
  if (!ilk) return
  e.preventDefault()
  ilk.focus()
}

/** Söylenen yer kutuya yazılır, sonuçlar yazarak aramadaki gibi açılır. */
function sesleYaz(metin: string) {
  odaklandi()
  aramaYaz(metin)
}

export function AramaKutusu() {
  const ses = useSes(sesleYaz)
  const { mq, q, acik } = useHarita(() => ({
    mq: M.mq,
    q: !!M.f.q,
    acik: aramaAcik(),
  }))
  return (
    <div className={"msearch" + (q ? " on" : "")} id="msearch" role="search">
      <Simsek />
      <input
        id="mq"
        ref={el => {
          E.mq = el
        }}
        type="search"
        placeholder={ses.ileti || "Nereye? Adres, yer, il, ilçe"}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
        aria-label="Yer ara: adres, işyeri, okul, hastane, il ya da ilçe"
        role="combobox"
        aria-autocomplete="list"
        aria-controls="mqr"
        aria-expanded={acik}
        value={mq}
        onChange={e => aramaYaz(e.target.value)}
        onFocus={odaklandi}
        onBlur={odakGitti}
        onKeyDown={kutuTus}
      />
      <button
        type="button"
        className="mqx"
        id="mqx"
        aria-label="Aramayı temizle"
        title="Aramayı temizle"
        hidden={!mq}
        onClick={aramaTemizle}
      >
        {IC.x}
      </button>
      {ses.var && !mq && (
        <button
          type="button"
          className="mqx mik"
          aria-label="Sesle ara"
          title="Sesle ara"
          aria-pressed={ses.dinliyor}
          onClick={ses.bas}
        >
          <U id="s-mik" />
        </button>
      )}
    </div>
  )
}
