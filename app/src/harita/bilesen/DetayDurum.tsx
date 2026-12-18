// İstasyon detayında anlık soket durumu: her soket bir kutu (yeşil boş, turuncu dolu, kırmızı arızalı, gri bilinmiyor).
import { useEffect, useState } from "react"
import { DURUM_AG, durumDetay, type Detay as DurumSonuc, type Ham } from "@/motor/durum"
import type { HIst } from "../cekirdek/tipler"

type Sayac = { bos: number; dolu: number; ar: number; bil: number }
const SK_EN_COK = 12

const nesneMi = (x: Ham): x is { bos?: number; dolu?: number; ariza?: number } =>
  typeof x === "object" && Number.isInteger(x.bos) && Number.isInteger(x.dolu)

function topla(n: Sayac, x: Ham) {
  if (nesneMi(x)) {
    n.bos += x.bos ?? 0
    n.dolu += x.dolu ?? 0
    n.ar += x.ariza ?? 0
  } else if (x === "bos") n.bos++
  else if (x === "sarj") n.dolu++
  else n.bil++
}

/** Ham durumdan soket sayıları; bilinen soket yoksa null. */
function sayac(ag: string, d: NonNullable<DurumSonuc>): Sayac | null {
  const l = Object.values(d.cihazlar)
  if (ag === "epdk") {
    if (l[0] === "bos") return { bos: 1, dolu: 0, ar: 0, bil: 0 }
    return l[0] === "sarj" ? { bos: 0, dolu: 1, ar: 0, bil: 0 } : null
  }
  const n: Sayac = { bos: 0, dolu: 0, ar: 0, bil: 0 }
  for (const x of l) topla(n, x)
  return n.bos || n.dolu || n.ar ? n : null
}

/** Ağın listesi "pasif" dese de anlık durum çalıştığını gösteriyor mu. */
export const canliCalisiyor = (d: DurumSonuc | undefined) =>
  !!d &&
  Object.values(d.cihazlar).some(
    x => x === "bos" || x === "sarj" || (typeof x === "object" && ((x.bos || 0) > 0 || (x.dolu || 0) > 0)),
  )

function Kutular({ n }: { n: Sayac }) {
  const l = [
    ...Array<string>(n.bos).fill("b"),
    ...Array<string>(n.dolu).fill("d"),
    ...Array<string>(n.ar).fill("a"),
    ...Array<string>(n.bil).fill("u"),
  ].map((k, i) => ({ k, id: k + i }))
  const fazla = l.length - SK_EN_COK
  return (
    <span className="sk-k" aria-hidden="true">
      {l.slice(0, SK_EN_COK).map(x => (
        <i key={x.id} className={x.k} />
      ))}
      {fazla > 0 && <small>+{fazla}</small>}
    </span>
  )
}

function Bekliyor({ adet }: { adet: number }) {
  const kutular = Array.from({ length: Math.min(Math.max(adet, 1), SK_EN_COK) }, (_, i) => "u" + i)
  return (
    <div className="sk bekle" id="durum" aria-live="polite" aria-busy="true">
      <span className="sk-k" aria-hidden="true">
        {kutular.map(id => (
          <i key={id} className="u" />
        ))}
      </span>
      <span className="sk-t sn">Durum alınıyor…</span>
    </div>
  )
}

/** Ekran okuyucu ve ipucu için durumun tam cümlesi. */
const durumCumlesi = (n: Sayac, dolu: string, birim: string) =>
  [
    n.bos ? `${n.bos} boş` : "",
    n.dolu ? `${n.dolu} ${dolu}` : "",
    n.ar ? `${n.ar} arızalı` : "",
    n.bil ? `${n.bil} ${birim} durumu bilinmiyor` : "",
  ]
    .filter(Boolean)
    .join(", ")

/** Ağın dolu soket için kullandığı söz; EPDK verisinde yalnızca "dolu". */
const doluSozu = (ag: string) => (ag === "epdk" ? "dolu" : DURUM_AG[ag].dolu || "şarj ediyor")

export function DurumSatir({ ag, d, adet }: { ag: string; d: DurumSonuc | undefined; adet: number }) {
  if (d === undefined) return <Bekliyor adet={adet} />
  const n = d ? sayac(ag, d) : null
  if (!n)
    return (
      <div className="sk" id="durum" aria-live="polite">
        <span className="sk-t sn">{d ? "Anlık durum bilinmiyor" : "Anlık durum alınamadı"}</span>
      </div>
    )
  const dolu = doluSozu(ag)
  const ad = durumCumlesi(n, dolu, DURUM_AG[ag].birim)
  return (
    <div className="sk" id="durum" aria-live="polite" role="status" aria-label={"Şimdi: " + ad} title={"Şimdi: " + ad}>
      <Kutular n={n} />
      <span className="sk-t" aria-hidden="true">
        {n.bos > 0 && (
          <span className="b">
            <b>{n.bos}</b> boş
          </span>
        )}
        {n.dolu > 0 && (
          <span className="d">
            <b>{n.dolu}</b> {dolu === "şarj ediyor" ? "dolu" : dolu}
          </span>
        )}
        {n.ar > 0 && (
          <span className="a">
            <b>{n.ar}</b> arızalı
          </span>
        )}
      </span>
    </div>
  )
}

/** Seçili istasyonun anlık durumu: detay açılınca bir istek; kapanınca ya da başka istasyon seçilince iptal. */
export function useDurum(s: HIst, ag: string | null) {
  const [d, setD] = useState<{ id: string; d: DurumSonuc | undefined }>({
    id: s.id,
    d: undefined,
  })
  useEffect(() => {
    if (!ag) return
    const ac = new AbortController()
    void durumDetay(s, ac.signal).then(x => {
      if (!ac.signal.aborted) setD({ id: s.id, d: x })
    })
    return () => ac.abort()
  }, [s, ag])
  return d.id === s.id ? d.d : undefined
}
