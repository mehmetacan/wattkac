// İstasyonun yolun hangi yanında ve neyin içinde olduğu: "sağda, Shell istasyonunda". Yalnızca konumdan ve istasyonun
// kendi adından çıkarılır; belli değilse söylenmez.
import { cizgiNoktasi, type Cizgi, type Nokta } from "./konum"

type Ist = Nokta & { name: string }

const AKARYAKIT: [RegExp, string][] = [
  [/\bshell\b/, "Shell istasyonunda"],
  [/\bopet\b/, "Opet istasyonunda"],
  [/petrol ofisi|\bpo\b/, "Petrol Ofisi istasyonunda"],
  [/\bbp\b/, "BP istasyonunda"],
  [/\btotal/, "TotalEnergies istasyonunda"],
  [/türkiye petrolleri|\btp\b/, "TP istasyonunda"],
  [/\baytemiz\b/, "Aytemiz istasyonunda"],
  [/\blukoil\b/, "Lukoil istasyonunda"],
  [/\balpet\b/, "Alpet istasyonunda"],
  [/\bsunpet\b/, "Sunpet istasyonunda"],
]
/** Sıra önemlidir: "Shell dinlenme tesisi" akaryakıt istasyonunun adıyla söylenir. */
const YERLER: [RegExp, string][] = [
  [/\bavm\b|al[ıi][şs]veri[şs] merkez|\bmall\b|outlet/, "AVM'de"],
  ...AKARYAKIT,
  [/dinlenme|\boht\b/, "dinlenme tesisinde"],
  [/petrol|akaryak/, "akaryakıt istasyonunda"],
  [/hastane/, "hastanede"],
  [/\bhotel\b|\botel/, "otelde"],
]

/** İstasyonun içinde bulunduğu yer, adından; belli değilse boş. */
export function icindeki({ name }: Pick<Ist, "name">) {
  const ad = name.toLocaleLowerCase("tr")
  return YERLER.find(([r]) => r.test(ad))?.[1] ?? ""
}

/** Yol çizgisi 40 m'ye sadeleştirilmiştir: bundan yakın istasyonun yanı kesin bilinmez. */
const BELIRSIZ_M = 45
/** Gidiş yönü istasyondan bu kadar öncesine göre alınır, metre. */
const ONCE_M = 60
const DERECE_M = 111_320
const radyan = (d: number) => (d * Math.PI) / 180

/** Gidiş yönüne göre istasyon yolun hangi yanında; pos: yoldaki karşılığı, metre. */
export function yani(y: { p: Cizgi; kum: number[] }, s: Nokta, pos: number): "sağda" | "solda" | "" {
  const [lat, lon, yon] = cizgiNoktasi(y.p, y.kum, pos - ONCE_M)
  const dogu = (s.lon - lon) * DERECE_M * Math.cos(radyan(lat))
  const kuzey = (s.lat - lat) * DERECE_M
  const sag = dogu * Math.cos(radyan(yon)) - kuzey * Math.sin(radyan(yon))
  if (Math.abs(sag) < BELIRSIZ_M) return ""
  return sag > 0 ? "sağda" : "solda"
}

/** "sağda, Shell istasyonunda"; ikisi de bilinmiyorsa boş. */
export const yeri = (y: { p: Cizgi; kum: number[] }, s: Ist, pos: number) =>
  [yani(y, s, pos), icindeki(s)].filter(Boolean).join(", ")

/** Sürüşte söylenen: soldaki istasyona bu yönden girilemeyebilir. */
export function yanYer(y: { p: Cizgi; kum: number[] }, s: Ist, pos: number) {
  const t = yeri(y, s, pos).replace("solda", "solda, karşı yönde olabilir")
  return t && t[0].toLocaleUpperCase("tr") + t.slice(1)
}
