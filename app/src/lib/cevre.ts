// İstasyon çevresi (istasyonlar.json → "y": yakındaki tesislerin bit maskesi, "z": yakındaki zincirler).

/** [bit, simge, ad]; üç harfli simge zincirin logosudur (CSS sınıfı). */
export const CEVRE: [number, string, string][] = [
  [1, "🛒", "Market"],
  [4, "🍲", "Restoran"],
  [8, "☕", "Kafe"],
  [128, "sbk", "Starbucks"],
  [256, "kyb", "Köfteci Yusuf"],
  [16, "⛽", "Akaryakıt istasyonu"],
  [32, "🏬", "AVM"],
  [64, "🕌", "Mescit"],
]
/** Asistanın yer adları (worker/asistan.js → YERLER) ve bitleri. */
const CEVRE_AD: Record<string, number> = {
  market: 1,
  restoran: 4,
  kafe: 8,
  starbucks: 128,
  kofteciyusuf: 256,
  akaryakit: 16,
  avm: 32,
  mescit: 64,
}
export const cevreBit = (ad: string): number | undefined => CEVRE_AD[ad]

export const logoMu = (simge: string) => simge.length === 3

/** İstasyonun yakınındakiler. */
export const cevre = (y: number) => CEVRE.filter(([bit]) => y & bit)
/** Yakındakilerin yalnızca emoji ile gösterilenleri (zincir logoları hariç). */
export const cevreEmoji = (y: number) => cevre(y).filter(([, simge]) => !logoMu(simge))
/** Bit maskesindeki seçim sayısı. */
export const cevreSay = (y: number) => cevre(y).length

/** Yakındaki zincir restoran ve kafeler: anahtar → [simge, ad]. */
export const ZINCIR: Record<string, [string, string]> = {
  starbucks: ["sbk", "Starbucks"],
  kofteciyusuf: ["kyb", "Köfteci Yusuf"],
  burgerking: ["🍔", "Burger King"],
  mcdonalds: ["🍔", "McDonald's"],
  kahvedunyasi: ["☕", "Kahve Dünyası"],
  kfc: ["🍗", "KFC"],
  popeyes: ["🍗", "Popeyes"],
  simitsarayi: ["🥯", "Simit Sarayı"],
  tavukdunyasi: ["🍗", "Tavuk Dünyası"],
  espressolab: ["☕", "Espressolab"],
  gloriajeans: ["☕", "Gloria Jean's"],
  caribou: ["☕", "Caribou"],
  mado: ["🍨", "Mado"],
  bigchefs: ["🍲", "Big Chefs"],
  dominos: ["🍕", "Domino's"],
  pizzahut: ["🍕", "Pizza Hut"],
  littlecaesars: ["🍕", "Little Caesars"],
  subway: ["🥪", "Subway"],
  arbys: ["🥪", "Arby's"],
  sbarro: ["🍕", "Sbarro"],
  komagene: ["🌯", "Komagene"],
  baydoner: ["🌯", "BayDöner"],
  ustadonerci: ["🌯", "Usta Dönerci"],
  hdiskender: ["🍲", "HD İskender"],
  dunkin: ["🍩", "Dunkin'"],
  coffy: ["☕", "Coffy"],
  bereketdoner: ["🌯", "Bereket Döner"],
  tchibo: ["☕", "Tchibo"],
  midpoint: ["🍲", "Midpoint"],
}
/** Kafe zincirleri; öbürleri restoran (tools/istasyon_birlestir.py → ZINCIR_KAFE ile aynı). */
export const ZINCIR_KAFE = new Set([
  "kahvedunyasi",
  "espressolab",
  "gloriajeans",
  "caribou",
  "dunkin",
  "coffy",
  "tchibo",
  "simitsarayi",
])
/** Ayrı bitle (logoyla) gösterilen zincirler; listede tekrar edilmez. */
export const ZINCIR_UST = new Set(["starbucks", "kofteciyusuf"])
/** ZINCIR_UST'teki zincirlerin bitleri (Starbucks, Köfteci Yusuf). */
const ZINCIR_BIT = 128 | 256

/**
 * Rota planında istenen öbür zincirler ("Domino's"): Kosul.zincir'deki sırasıyla bu bitten başlar, tesis bitleriyle aynı
 * maskede durur. Hepsine kalıcı bit verilmez: 32 bite sığmazlar.
 */
const ZINCIR_BAS = 512
export const ZINCIR_EN_COK = 12
export const zincirBiti = (i: number) => ZINCIR_BAS << i
/** İstasyonun yakınındakiler ve istenen zincirler tek maskede. */
export const yerMaskesi = (s: Cevre, zincir: readonly string[] = []) =>
  zincir.reduce((m, ad, i) => (s.z?.some(([k]) => k === ad) ? m | zincirBiti(i) : m), s.y)
/** Maskedeki yerler: [bit, ad]. */
export const yerAdlari = (maske: number, zincir: readonly string[] = []): [number, string][] => [
  ...cevre(maske).map(([bit, , ad]): [number, string] => [bit, ad]),
  ...zincir.map((k, i): [number, string] => [zincirBiti(i), ZINCIR[k][1]]).filter(([bit]) => maske & bit),
]

type Cevre = { y: number; z: [string, number][] | null }
type CevreSecimi = { cevre: number; zincir: ReadonlySet<string> }

/** Seçili tesislerin (market, AVM…) hepsi istasyonun yakınında mı. */
export const tesisUygun = (s: Cevre, { cevre: c }: CevreSecimi) => {
  const tesis = c & ~ZINCIR_BIT
  return (s.y & tesis) === tesis
}
/** Tesislerin hepsi ve (zincir seçiliyse) zincirlerden en az biri istasyonun yakınında mı. */
export function cevreUygun(s: Cevre, f: CevreSecimi) {
  if (!tesisUygun(s, f)) return false
  const bit = f.cevre & ZINCIR_BIT
  if (!bit && !f.zincir.size) return true
  return (s.y & bit) > 0 || !!s.z?.some(([k]) => f.zincir.has(k))
}
