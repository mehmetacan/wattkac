// İstasyon detayında anlık soket durumu: soket satırında boş/toplam (ör. 3/4), boş soket varsa simge yeşil.
import { useEffect, useRef, useState } from "react"
import {
  DURUM_AG,
  SAKLA_MS,
  YENILE_MS,
  durumDetay,
  listesiIniyor,
  type Detay as DurumSonuc,
  type Ham,
} from "@/motor/durum"
import type { HIst } from "../cekirdek/tipler"
import { useGorunurken } from "./gorunurken"

type Sayac = { bos: number; dolu: number; ar: number; bil: number }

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

/** EPDK istasyon başına tek durum verir: sayı yerine "Boş" / "Dolu". */
const tekDurum = (bos: number) => (bos ? "Boş" : "Dolu")

export type SoketOzet = { bos: number; oran: string; cumle: string }

/** Soket satırı için anlık durum: "3/4" (boş/toplam; EPDK'da tek durum) ve ekran okuyucu cümlesi; bilinmiyorsa null. */
export function soketOzeti(ag: string, d: DurumSonuc | undefined): SoketOzet | null {
  const n = d ? sayac(ag, d) : null
  if (!n) return null
  const oran = ag === "epdk" ? tekDurum(n.bos) : `${n.bos}/${n.bos + n.dolu + n.ar + n.bil}`
  return { bos: n.bos, oran, cumle: "Şimdi: " + durumCumlesi(n, doluSozu(ag), DURUM_AG[ag].birim) }
}

type Kayit = { d: DurumSonuc | undefined; t: number }
const BOS: Kayit = { d: undefined, t: 0 }

/**
 * Seçili istasyonun anlık durumu: detay açılınca istenir, açık ve görünür kaldıkça yenilenir; kapanınca iptal edilir.
 * Yenilenemeyen bilgi süresi dolunca kalkar. (Detay istasyon başına yeniden kurulur, eski istasyonun bilgisi kalmaz.)
 */
export function useDurum(s: HIst, ag: string | null) {
  const [k, setK] = useState(BOS)
  const istek = useRef<{ ac: AbortController; t: number } | null>(null)
  const iste = () => {
    istek.current?.ac.abort()
    const ac = new AbortController()
    istek.current = { ac, t: Date.now() }
    void durumDetay(s, ac.signal).then(d => {
      if (!ac.signal.aborted) setK({ d, t: Date.now() })
    })
  }
  useGorunurken(!!ag, () => {
    const simdi = Date.now()
    if (k.d && simdi - k.t >= SAKLA_MS) setK({ d: null, t: k.t })
    const son = istek.current?.t
    if (son === undefined || (simdi - son >= YENILE_MS && !listesiIniyor(ag))) iste()
  })
  useEffect(
    () => () => {
      istek.current?.ac.abort()
      istek.current = null
    },
    [],
  )
  return k.d
}
