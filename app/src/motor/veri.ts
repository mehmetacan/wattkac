// Rota sayfasının verisi: istasyonlar, araçlar, il/ilçe merkezleri ve kampanya motoru.
import { jsonAl } from "@/lib/veri"
import type { Istasyon } from "./istasyon"
import { istasyonlariAl } from "./istasyonAl"
import {
  motorKur,
  profilOku,
  type Kamp,
  type KampanyaDosyasi,
  type Motor,
  type TarifeDosyasi,
  type UygulamaDosyasi,
} from "./kampanya"

export type { Istasyon } from "./istasyon"
export { fold } from "@/lib/metin"

/** Rota planlamada istasyonun DC fiyatı: indirimli fiyat, liste fiyatı ve indirimi sağlayan kampanya. */
export type Fiyat = { v: number; liste: number; c: Kamp | null }
export type Arac = {
  id: string
  marka: string
  model: string
  surum: string
  kwh: number
  wh: number
  ac?: number | null
  dc?: number | null
  dk?: number
  dka?: string
  brut?: boolean
  k?: string
  menzil?: number
  ad?: string
  tk?: number
}
export type Yer = {
  ad: string
  alt?: string
  tur?: string
  lat: number
  lon: number
}
export type Veri = {
  st: Istasyon[]
  /** İstasyonun, verilen andaki (varış, ms) fiyatı. */
  fiyat: (s: Istasyon, ms: number) => Fiyat | null
  araclar: Arac[]
  yerler: Yer[]
  motor: Motor
}

type YerDosyasi = {
  iller?: [string, number, number][]
  ilceler?: [string, number, number, number][]
}

/** İl ve ilçe merkezleri (yer aramada metin eşleşmesi için). */
function yerleriOku(yer: YerDosyasi | null): Yer[] {
  if (!yer) return []
  const iller = yer.iller || []
  return [
    ...iller.map(([ad, lat, lon]) => ({ ad, tur: "İl", lat, lon })),
    ...(yer.ilceler || []).map(([ad, il, lat, lon]) => ({
      ad,
      alt: iller[il]?.[0] || "",
      tur: "İlçe",
      lat,
      lon,
    })),
  ]
}

const DOSYALAR = ["tarifeler", "kampanyalar", "araclar", "yerler", "uygulamalar"] as const

/** İstasyonlar ayrı iş parçacığında okunur; harita bölümü önce açıldıysa hazır sonuç kullanılır. */
export async function veriYukle(): Promise<Veri> {
  const [{ st }, [tar, kamp, ara, yer, uyg]] = await Promise.all([
    istasyonlariAl(),
    Promise.all(DOSYALAR.map(ad => jsonAl(`/${ad}.json`))),
  ])
  if (!ara) throw new Error("veri yok")
  const motor = motorKur(kamp as KampanyaDosyasi, tar as TarifeDosyasi, uyg as UygulamaDosyasi, profilOku())
  for (const s of st) motor.enrich(s)
  const araclar = (ara as { araclar?: Arac[] }).araclar || []
  return {
    st,
    fiyat: motor.rotaFiyat,
    araclar,
    yerler: yerleriOku(yer as YerDosyasi | null),
    motor,
  }
}
