// Kayıtlı yerler (Ev, İşyeri, Okul, adı verilen diğer yerler). Ev adresi kişisel bilgidir: yalnızca bu cihazda
// (localStorage) tutulur; hesaba, profil koduna ya da sunucuya gitmez.
import { useEffect, useState } from "react"

export type KTur = "ev" | "is" | "okul" | "diger"
export type KYer = {
  id: string
  tur: KTur
  ad: string
  alt: string
  lat: number
  lon: number
}
export const KTUR: { tur: KTur; ad: string }[] = [
  { tur: "ev", ad: "Ev" },
  { tur: "is", ad: "İşyeri" },
  { tur: "okul", ad: "Okul" },
  { tur: "diger", ad: "Diğer" },
]
const ANAH = "wk.yerlerim",
  OLAY = "wk-yerlerim",
  EN_COK = 12

type Ham = Partial<Record<keyof KYer, unknown>> | null

const gecerli = (x: Ham): x is KYer =>
  !!x &&
  typeof x.id === "string" &&
  typeof x.ad === "string" &&
  KTUR.some(t => t.tur === x.tur) &&
  typeof x.lat === "number" &&
  typeof x.lon === "number" &&
  Math.abs(x.lat) <= 90 &&
  Math.abs(x.lon) <= 180 &&
  Number.isFinite(x.lat) &&
  Number.isFinite(x.lon)
export function kayitliOku(): KYer[] {
  try {
    const l: unknown = JSON.parse(localStorage.getItem(ANAH) || "[]")
    if (!Array.isArray(l)) return []
    return (l as Ham[]).filter(gecerli).map(x => Object.assign(x, { alt: typeof x.alt === "string" ? x.alt : "" }))
  } catch {
    return []
  }
}
function yaz(l: KYer[]) {
  // Ev, İşyeri, Okul önce (bu sırayla), sonra diğerleri
  const s = (y: KYer) => KTUR.findIndex(t => t.tur === y.tur)
  try {
    localStorage.setItem(ANAH, JSON.stringify(l.toSorted((a, b) => s(a) - s(b)).slice(0, EN_COK)))
  } catch {
    /* yok */
  }
  window.dispatchEvent(new Event(OLAY))
}
const turAdi = (tur: KTur) => KTUR.find(t => t.tur === tur)?.ad ?? ""

// Ev / İşyeri / Okul tektir (yeniden kaydedilince yeri değişir); "Diğer" verilen adla eklenir, aynı ad varsa değişir
export function kayitliKaydet(tur: KTur, yer: { lat: number; lon: number; alt?: string }, ad?: string): KYer {
  const a = tur === "diger" ? (ad || "").trim().slice(0, 40) || "Kayıtlı yer" : turAdi(tur)
  const k: KYer = {
    id: tur === "diger" ? "d" + Date.now().toString(36) : tur,
    tur,
    ad: a,
    alt: (yer.alt || "").slice(0, 120),
    lat: +yer.lat.toFixed(6),
    lon: +yer.lon.toFixed(6),
  }
  yaz([
    ...kayitliOku().filter(x =>
      tur === "diger"
        ? !(x.tur === "diger" && x.ad.toLocaleLowerCase("tr") === a.toLocaleLowerCase("tr"))
        : x.tur !== tur,
    ),
    k,
  ])
  return k
}
// Adres sonradan bulunur (ters arama): kayıt yalnızca hâlâ aynı yerdeyse güncellenir
export function kayitliAdres(k: KYer, alt: string) {
  if (!alt) return
  yaz(kayitliOku().map(x => (x.id === k.id && x.lat === k.lat && x.lon === k.lon ? Object.assign(x, { alt }) : x)))
}
export function kayitliSil(id: string) {
  yaz(kayitliOku().filter(x => x.id !== id))
}

export function useKayitli(): KYer[] {
  const [l, setL] = useState(kayitliOku)
  useEffect(() => {
    const f = () => setL(kayitliOku())
    window.addEventListener(OLAY, f)
    window.addEventListener("storage", f)
    return () => {
      window.removeEventListener(OLAY, f)
      window.removeEventListener("storage", f)
    }
  }, [])
  return l
}
export const kayitliAbone = (f: () => void) => {
  window.addEventListener(OLAY, f)
  window.addEventListener("storage", f)
  return () => {
    window.removeEventListener(OLAY, f)
    window.removeEventListener("storage", f)
  }
}
