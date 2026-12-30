// Araç marka ve modeline göre şeffaf 2D çizim yolu (/arac-gorsel/<slug>.webp); özel çizimi olmayanlar kasa tipine düşer, o da yoksa resim gösterilmez.
import { fold } from "./metin"

type AracKimlik = { marka: string; model: string }

/** Kendi çizimi olan ya da çizilecek popüler modeller: "fold(marka)|fold(model)" → dosya adı. */
export const OZEL_ARACLAR: Record<string, string> = {
  "togg|t10x": "togg-t10x",
  "togg|t10f": "togg-t10f",
  "tesla|model y": "tesla-model-y",
  "tesla|model 3": "tesla-model-3",
  "byd|atto 2": "byd-atto-2",
  "byd|atto 3": "byd-atto-3",
  "byd|dolphin": "byd-dolphin",
  "byd|seal": "byd-seal",
  "byd|seal u": "byd-seal-u",
  "byd|sealion 7": "byd-sealion-7",
  "kgm|torres evx": "kgm-torres-evx",
  "hyundai|ioniq 3": "hyundai-ioniq-3",
  "hyundai|ioniq 5": "hyundai-ioniq-5",
  "hyundai|ioniq 6": "hyundai-ioniq-6",
  "hyundai|kona electric": "hyundai-kona-electric",
  "hyundai|inster": "hyundai-inster",
  "kia|ev3": "kia-ev3",
  "kia|ev6": "kia-ev6",
  "kia|niro ev": "kia-niro-ev",
  "mg motor|mg4": "mg-mg4",
  "peugeot|e-208": "peugeot-e-208",
  "peugeot|e-2008": "peugeot-e-2008",
  "peugeot|e-308": "peugeot-e-308",
  "peugeot|e-3008": "peugeot-e-3008",
  "peugeot|e-408": "peugeot-e-408",
  "peugeot|e-5008": "peugeot-e-5008",
  "opel|corsa elektrik": "opel-corsa",
  "opel|mokka elektrik": "opel-mokka",
  "opel|frontera elektrik": "opel-frontera",
  "opel|grandland elektrik": "opel-grandland",
  "opel|astra elektrik": "opel-astra",
  "citroen|e-c3": "citroen-e-c3",
  "citroen|e-c3 aircross": "citroen-e-c3-aircross",
  "citroen|e-c4": "citroen-e-c4",
  "citroen|e-c4 x": "citroen-e-c4-x",
  "fiat|grande panda": "fiat-grande-panda",
  "fiat|500e": "fiat-500e",
  "fiat|600e": "fiat-600e",
  "mini|countryman": "mini-countryman",
  "mini|cooper se": "mini-cooper-se",
  "renault|megane e-tech electric": "renault-megane",
  "renault|5 e-tech": "renault-5",
  "volvo|ex30": "volvo-ex30",
  "volvo|ex40": "volvo-ex40",
  "bmw|ix1": "bmw-ix1",
  "bmw|i4": "bmw-i4",
  "mercedes-benz|eqa": "mercedes-eqa",
  "mercedes-benz|eqb": "mercedes-eqb",
  "dacia|spring": "dacia-spring",
}

/**
 * /arac-gorsel klasöründe duran çizimler. Yeni çizim eklenince adı buraya da yazılır; burada olmayan dosya istenmez.
 * (Klasörle birebir aynı olduğunu birim testi denetler.)
 */
export const CIZIMLER = new Set([
  "citroen-e-c3",
  "citroen-e-c3-aircross",
  "citroen-e-c4",
  "fiat-grande-panda",
  "hyundai-ioniq-3",
  "kgm-torres-evx",
  "peugeot-e-3008",
  "peugeot-e-308",
  "tesla-model-y",
  "togg-t10f",
  "togg-t10x",
])

type Kasa = "genel-pikap" | "genel-ticari" | "genel-spor" | "genel-suv" | "genel-sedan" | "genel-hatchback"

/** Kasa tipini adından tanıyan kalıplar; sırayla bakılır, hiçbiri tutmazsa SUV sayılır. */
const KASALAR: [Kasa, RegExp][] = [
  ["genel-pikap", /\bmusso\b/],
  [
    "genel-ticari",
    /\b(berlingo|combo|doblo|kangoo|transit|tourneo|e?sprinter|jumpy|spacetourer|eqv|van|townstar|buzz|dream|zeekr 009)\b/,
  ],
  ["genel-spor", /\b(ferrari|artura|nevera|battista|718|cyberster|mc20|granturismo|grancabrio)\b/],
  ["genel-suv", /\b(suv|aircross|countryman|cross|seal u)\b/],
  [
    "genel-sedan",
    /\b(model [s3]|t10f|han|king|seal|taycan|cla|eqe|eqs|c-serisi|amg gt|i4|i5|i7|a6|e-tron gt|su7|sedan|ioniq 6|e-408|e-c4 x|lucid air|id\.7|g80|es \d+e|emeya|polestar [25]|im motors l7|zeekr 00[17]|aion es|celestiq|revero|gs-6|spectre|n°8)\b/,
  ],
  [
    "genel-hatchback",
    /\b(born|raval|a290|500e?|panda|spring|cooper|corsa|e-208|e-308|astra|dolphin|inster|ioniq 3|id\.3|leaf|zoe|mg4|megane|5 e-tech|micra|bolt ev|e30x|ds 4|e-c3|e-c4)\b/,
  ],
]

const norm = (s: string) =>
  fold(s)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")

/** Özel çizimi olmayan modeller için kasa tipi yedeği. */
export function kasaTipi(a: AracKimlik): Kasa {
  const m = norm(`${a.marka} ${a.model}`)
  return KASALAR.find(([, kalip]) => kalip.test(m))?.[0] ?? "genel-suv"
}

/** Verilen aracın çizimi: kendi çizimi, yoksa kasa tipinin genel çizimi; ikisi de hazır değilse null. */
export function aracGorselYolu(a: AracKimlik): string | null {
  const k = `${norm(a.marka)}|${norm(a.model)}`
  const ad = [OZEL_ARACLAR[k], kasaTipi(a)].find(x => x && CIZIMLER.has(x))
  return ad ? `/arac-gorsel/${ad}.webp` : null
}
