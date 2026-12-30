// Araç marka ve modeline göre şeffaf 2D çizim yolu (/arac-gorsel/<slug>.webp); özel çizimi olmayanlar kasa tipine düşer.
import { fold } from "./metin"

type AracKimlik = { marka: string; model: string }

/** Özel çizimi bulunan 40 popüler elektrikli araç modeli: "fold(marka)|fold(model)" → dosya adı. */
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

const TICARI = /\b(berlingo|combo|doblo|kangoo|transit|tourneo|sprinter|jumpy|spacetourer|eqv|van|courier|musso)\b/
const SEDAN = /\b(model s|han|king|taycan|cla|eqe|eqs|c-serisi|i5|i7|a6|e-tron gt|su7|sedan)\b/
const HATCH = /\b(born|raval|a290|500|panda|spring|cooper|corsa|208|308|astra|dolphin|inster|id\.3|leaf|zoe|mini)\b/

const norm = (s: string) =>
  fold(s)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")

/** Özel çizimi olmayan modeller için kasa tipi yedeği. */
export function kasaTipi(a: AracKimlik): "genel-ticari" | "genel-sedan" | "genel-hatchback" | "genel-suv" {
  const m = norm(`${a.marka} ${a.model}`)
  if (TICARI.test(m)) return "genel-ticari"
  if (SEDAN.test(m) && !/\bsuv\b/.test(m)) return "genel-sedan"
  if (HATCH.test(m) && !/\b(suv|aircross|countryman)\b/.test(m)) return "genel-hatchback"
  return "genel-suv"
}

/** Verilen aracın şeffaf 2D çizim URL'i. */
export function aracGorselYolu(a: AracKimlik): string {
  const k = `${norm(a.marka)}|${norm(a.model)}`
  const ad = OZEL_ARACLAR[k] ?? kasaTipi(a)
  return `/arac-gorsel/${ad}.webp`
}
