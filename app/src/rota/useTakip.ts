// Yolu takip: plan açıkken konum izlenir, yoldaki ilerleme bulunur. Uygulama arka plandayken izlenmez; konum saklanmaz ve
// hiçbir yere gönderilmez.
import { useCallback, useEffect, useState } from "react"
import { ilerlemeOnayla, ilerlemeYaz, type Ilerleyen } from "@/lib/ilerleme"
import { cizgiNoktasi } from "@/lib/konum"
import type { Yol } from "@/motor/plan"

export type TakipKonum = {
  lat: number
  lon: number
  /** Hata payı, metre. */
  dog: number
  /** Gidiş yönü, derece. */
  yon: number
  /** Baştan ilerlenen, metre. */
  ilk: number
  /** Ölçüldüğü an, ms. */
  t: number
  /** Yoldan 3 km'den uzakta. */
  disari: boolean
}

const SICRAMA_BEKLE_MS = 2000
/** Tarayıcı eski konumu yenisinden sonra verebilir. */
const ESKI_MS = 120_000
const IZIN_YOK = "Konum izni kapalı. Takip için telefonun ayarlarından konuma izin ver."
const ALINAMADI = "Konumun alınamıyor. Açık havada birkaç saniye bekle."
const SECENEK = { enableHighAccuracy: true, maximumAge: 2000, timeout: 30_000 }

/** Konumları yol üstündeki ilerlemeye çevirir. */
function izleyici(yol: Yol, yaz: (k: TakipKonum) => void) {
  const y: Ilerleyen = { p: yol.p, kum: yol.kum }
  let olcum = 0
  let onay = 0
  const bildir = ({ latitude: lat, longitude: lon, accuracy: dog, heading, speed }: GeolocationCoordinates) => {
    const ilk = y.ilk ?? 0
    const gidiyor = heading !== null && !Number.isNaN(heading) && (speed === null || speed > 1)
    const yon = gidiyor ? heading : cizgiNoktasi(yol.p, yol.kum, ilk)[2]
    yaz({ lat, lon, dog, yon, ilk, t: Date.now(), disari: !!y.disari })
  }
  return {
    olc({ coords, timestamp }: GeolocationPosition) {
      if (!Number.isFinite(coords.latitude) || (timestamp < olcum && olcum - timestamp < ESKI_MS)) return
      olcum = timestamp
      const bekliyor = ilerlemeYaz(y, { lat: coords.latitude, lon: coords.longitude, dog: coords.accuracy })
      bildir(coords)
      if (!bekliyor || onay) return
      onay = window.setTimeout(() => {
        onay = 0
        ilerlemeOnayla(y)
        bildir(coords)
      }, SICRAMA_BEKLE_MS)
    },
    birak: () => clearTimeout(onay),
  }
}

/** Ekran açık tutulur (desteklenen tarayıcıda); döner: bırakma işlevi. */
function ekraniAcikTut() {
  let kilit: WakeLockSentinel | null = null
  let bitti = false
  navigator.wakeLock
    ?.request("screen")
    .then(k => {
      if (bitti) return k.release()
      kilit = k
      return undefined
    })
    .catch(() => undefined)
  return () => {
    bitti = true
    void kilit?.release()
  }
}

/** Sayfa görünürken konum izlenir; döner: durdurma işlevi. */
function izle(olc: PositionCallback, hata: PositionErrorCallback) {
  let birak: (() => void) | null = null
  const degisti = () => {
    birak?.()
    birak = null
    if (document.hidden) return
    const id = navigator.geolocation.watchPosition(olc, hata, SECENEK)
    const ekran = ekraniAcikTut()
    birak = () => {
      navigator.geolocation.clearWatch(id)
      ekran()
    }
  }
  degisti()
  document.addEventListener("visibilitychange", degisti)
  return () => {
    document.removeEventListener("visibilitychange", degisti)
    birak?.()
  }
}

/** gorunur: plan ekranı açık. */
export function useTakip(yol: Yol | null, gorunur: boolean) {
  const [acik, setAcik] = useState(false)
  const [konum, setKonum] = useState<TakipKonum | null>(null)
  const [hata, setHata] = useState("")
  const calisir = acik && gorunur
  useEffect(() => {
    if (!calisir || !yol || !("geolocation" in navigator)) return
    const z = izleyici(yol, k => {
      setHata("")
      setKonum(k)
    })
    const dur = izle(z.olc, e => setHata(e.code === 1 ? IZIN_YOK : ALINAMADI))
    return () => {
      z.birak()
      dur()
    }
  }, [calisir, yol])
  const sec = useCallback((a: boolean) => {
    setAcik(a)
    setKonum(null)
    setHata("")
  }, [])
  return { acik, sec, konum: calisir ? konum : null, hata }
}
