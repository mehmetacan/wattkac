// Yol üstünde uyan istasyon kalmayınca: aynı yolda, aynı menzil ve sapma sınırıyla tek koşul bırakılsa ne bulunacağı.
// Yalnızca önerilir; süzgeçler kişi düğmeye basınca değişir (eylem.ts → oneriUygula).
import { pretty } from "@/lib/metin"
import { bosFiltre, motor } from "./depo"
import { ekAd } from "./ek"
import type { Filtre, HIst, Oneri, Yol } from "./tipler"
import { menzilKalan, yolYonTxt } from "./yolHesap"

/** Seçili uygulama ve ağların adları. */
export const seciliAdlar = (f: Filtre) => [
  ...[...f.uyg].map(id => motor.K.uygBul(id)?.ad || id),
  ...[...f.brands].map(b => pretty(b)),
]

type Aday = [birakilan: Partial<Filtre>, yok: string, nerede: string, dugme: string]
const AG = ["Diğer ağlarda", "Diğer ağları göster"] as const

const agAday = (f: Filtre): Aday | false =>
  f.uyg.size + f.brands.size > 0 && [
    { uyg: new Set(), brands: new Set() },
    seciliAdlar(f).join(", ") + (f.uyg.size ? " ile şarj seçeneği" : " istasyonu"),
    ...AG,
  ]
const benimAday = (f: Filtre): Aday | false => f.bana && [{ bana: false }, "profilindeki ağlardan istasyon", ...AG]
const yerAday = (f: Filtre): Aday | false =>
  (f.cevre > 0 || f.zincir.size > 0) && [
    { cevre: 0, zincir: new Set() },
    "yanında istediğin yer olan istasyon",
    "Bu koşul olmadan",
    "Yer koşulunu kaldır",
  ]
/** Akım türü araca bağlı: AC eklenmez, yalnızca DC+ isteyene DC de gösterilir. */
function gucAday(f: Filtre): Aday | false {
  const hizli = f.akim.has("hpc") && f.akim.size < 2
  const kw = !!f.ek && (f.ek.enAz !== null || f.ek.enCok !== null)
  if (!hizli && !kw) return false
  const ek = f.ek && { ...f.ek, enAz: null, enCok: null }
  return [
    { ek: ek && ekAd(ek) ? ek : null, akim: hizli ? new Set(["dc", "hpc"]) : f.akim },
    "istediğin güçte istasyon",
    "Güç koşulu olmadan",
    "Güç koşulunu kaldır",
  ]
}
const hepsiAday = (f: Filtre): Aday => [
  { ...bosFiltre(), akim: f.akim },
  "süzgeçlerine uyan istasyon",
  "Filtreler olmadan",
  "Filtreleri temizle",
]
/** Bırakılabilecek koşullar, denenme sırasıyla. */
const ADAYLAR = [agAday, benimAday, yerAday, gucAday, hepsiAday]

/** Koşul bırakılınca yoldaki ilk istasyonun uzaklığı (m). */
function ilkMetre(y: Yol, l: HIst[]) {
  const once = y.ilk ?? 0
  return Math.min(...l.map(s => (y.m.get(s.id)?.[0] ?? 0) - once))
}
const yaklasik = (y: Yol) =>
  y.duz || [...y.sap.values()].includes(false) ? " Yol hizmeti yanıt vermedi; sapmalar yaklaşık." : ""

/** dene: süzgece uyan istasyonlar (uzaklık şu anki konumdan, kalan menzil içinde). */
export function oneriBul(y: Yol, f: Filtre, dene: (f: Filtre) => HIst[]): Oneri {
  const km = menzilKalan(y)
  const nerede = km === null ? "" : `${Math.floor(km + 0.01)} km içinde `
  const not = yaklasik(y)
  for (const aday of ADAYLAR) {
    const a = aday(f)
    if (!a) continue
    const [d, yok, diger, dugme] = a
    const yeni = { ...f, ...d }
    const l = dene(yeni)
    if (!l.length) continue
    const ilk = `${diger} ilk seçenek ${yolYonTxt(ilkMetre(y, l)).toLowerCase()}.`
    return { metin: `${nerede || "Bu yolda "}${yok} yok. ${ilk}${not}`, dugme, f: yeni }
  }
  const sinir = nerede ? "" : " Sapma sınırını üstteki yol etiketinden artırabilirsin."
  return { metin: `Bu yolda ${nerede}uygun istasyon bulunamadı.${sinir}${not}` }
}
