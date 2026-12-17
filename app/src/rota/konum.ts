// Rota sayfasında konum: başlangıç noktası ve "Yoldayım".
import type { Yer } from "@/motor/veri"

export type Nokta = { lat: number; lon: number }

const KONUM_YOK = "Tarayıcın konum desteklemiyor. Başlangıç noktası seç."
const IZIN_YOK = "Konum izni verilmedi. Başlangıç noktası seç ya da tarayıcı ayarlarından izin ver."
const ALINAMADI = "Konumun alınamadı. Başlangıç noktası seç."

/** Konum ya da kullanıcıya gösterilecek hata. taze: yolda yeniden planlarken en çok 15 sn eski, yüksek doğruluklu konum. */
export function konumAl(taze = false): Promise<Nokta | string> {
  if (!("geolocation" in navigator)) return Promise.resolve(KONUM_YOK)
  const secenek = taze
    ? { enableHighAccuracy: true, maximumAge: 15_000, timeout: 10_000 }
    : { timeout: 10_000, maximumAge: 300_000 }
  return new Promise(ok =>
    navigator.geolocation.getCurrentPosition(
      p => ok({ lat: p.coords.latitude, lon: p.coords.longitude }),
      e => ok(e.code === 1 ? IZIN_YOK : ALINAMADI),
      secenek,
    ),
  )
}

/** İzin önceden verildiyse konum (izin sorulmaz); değilse hiçbir şey. */
export function izinliKonum(sonuc: (y: Yer) => void) {
  navigator.permissions
    ?.query({ name: "geolocation" })
    .then(p => {
      if (p.state !== "granted") return
      navigator.geolocation.getCurrentPosition(
        g => sonuc({ ad: "Konumum", lat: g.coords.latitude, lon: g.coords.longitude }),
        () => undefined,
        { maximumAge: 600_000, timeout: 10_000 },
      )
    })
    .catch(() => undefined)
}

/** Haritadan "Rota planla" bağlantısındaki varış noktası (#b=enlem,boylam&bad=Ad&btur=Tür); okununca adresten silinir. */
export function baglantidakiVaris(): Yer | null {
  const h = new URLSearchParams(location.hash.slice(1))
  const k = (h.get("b") || "").split(",").map(Number)
  if (k.length !== 2 || !k.every(Number.isFinite) || Math.abs(k[0]) > 90 || Math.abs(k[1]) > 180) return null
  history.replaceState(history.state, "", location.pathname + location.search)
  const tur = h.get("btur")
  return {
    ad: (h.get("bad") || "Seçilen yer").slice(0, 90),
    lat: k[0],
    lon: k[1],
    ...(tur ? { tur: tur.slice(0, 30) } : {}),
  }
}
