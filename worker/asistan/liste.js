// Yol üstündeki istasyonların listesi mi isteniyor, yolculuk planı mı; ve yanıtta neye göre arandığının yazısı.
import { hazirla } from "./metin.js"

const LISTE = / (?:istasyon\w*|listele\w*|goster\w*|yerler\w*)(?= )/
const YOL = / (?:yol\w*|guzergah\w*|rota\w*|kadar|istikamet\w*|yonunde\w*)(?= )/
/** Durak seçilmesi istenen sözler: bunlarda liste değil plan gerekir. */
const PLAN =
  / (?:planla\w*|olustur\w*|hesapla\w*|ciz\w*|(?:yemek|kahve|icmek|durmak) isti?yo\w*|mola\w*|bir (?:kez|kere|yerde)|dur\w*lim|durayim|yiyelim|yiyeyim|icelim)(?= )/

const yolculuk = k => k.niyet === "SEARCH_ALONG_ROUTE" || k.niyet === "PLAN_ROUTE"
/** Şarj, menzil, hız ya da uğranacak yer söylendiyse durak ona göre seçilir: plan kalır. */
const planGerek = k =>
  k.ara.length > 0 || [k.sarj, k.molaSaat, k.menzilKm, k.hiz, k.istasyonSarj, k.varisSarj].some(v => v !== null)

/** "Isparta yolunda yemek yiyebileceğim istasyonlar": rota planı değil, Yol üstü listesi; yemek yeri süzgeç olur. */
export function listeye(k, metin) {
  if (!yolculuk(k) || !k.varis || k.git || planGerek(k)) return k
  const { s } = hazirla(metin)
  if (!LISTE.test(s) || !YOL.test(s) || PLAN.test(s)) return k
  return {
    ...k,
    niyet: "SEARCH_ALONG_ROUTE",
    cevre: [...new Set([...k.cevre, ...k.birDurakta, ...k.herDurakta])],
    birDurakta: [],
    herDurakta: [],
  }
}

const CEVREMDE = / (?:yakinim|cevrem|etraf|civar|bulundugum|konumum)\w*(?= )/
const KOSUL = ["ag", "agHaric", "uygulama", "cevre"]
const kosullu = k => KOSUL.some(a => k[a].length > 0) || Boolean(k.akim || k.guc || k.profil)
/** "en yakın Trugo'yu göster": yol kapanmaz, öndeki ilki aranır; "yakınımdaki" ise çevre aramasıdır. */
const ondeki = (k, metin) => k.niyet === "SEARCH_NEARBY" && !k.yeter && !CEVREMDE.test(hazirla(metin).s)
/**
 * Haritada yol üstü açıkken "sadece Tesla'da şarj olacak şekilde planla": varış açık yolunkidir, koşul o yola uygulanır.
 * Şarj ya da hız söylendiyse plan gerekir ve varış sorulur.
 */
export function acikYola(k, { yol, plan }, metin) {
  if (!yol || plan) return k
  if (ondeki(k, metin)) return { ...k, niyet: "SEARCH_ALONG_ROUTE" }
  if (k.niyet !== "PLAN_ROUTE" || k.varis || planGerek(k) || !kosullu(k)) return k
  return { ...k, niyet: "SEARCH_ALONG_ROUTE", eksik: k.eksik.filter(e => e !== "varis"), git: false }
}

const NEREDE = {
  SEARCH_NEARBY: () => "Yakınında",
  SEARCH_LOCATION: k => `${k.yer} çevresinde`,
  FILTER_STATIONS: () => "",
  PLAN_ROUTE: () => "",
  SORT_STATIONS: () => "",
  FIND_NEARBY_POI: () => "",
  SEARCH_ALONG_ROUTE: () => "",
}
const YER_AD = {
  restoran: "restoran",
  kafe: "kafe",
  market: "market",
  avm: "AVM",
  mescit: "mescit",
  akaryakit: "akaryakıt istasyonu",
  kofteciyusuf: "Köfteci Yusuf",
  starbucks: "Starbucks",
  burgerking: "Burger King",
  mcdonalds: "McDonald's",
  kahvedunyasi: "Kahve Dünyası",
  kfc: "KFC",
  popeyes: "Popeyes",
  simitsarayi: "Simit Sarayı",
  tavukdunyasi: "Tavuk Dünyası",
  espressolab: "Espressolab",
  gloriajeans: "Gloria Jean's",
  caribou: "Caribou",
  mado: "Mado",
  bigchefs: "Big Chefs",
  dominos: "Domino's",
  pizzahut: "Pizza Hut",
  littlecaesars: "Little Caesars",
  subway: "Subway",
  arbys: "Arby's",
  sbarro: "Sbarro",
  komagene: "Komagene",
  baydoner: "BayDöner",
  ustadonerci: "Usta Dönerci",
  hdiskender: "HD İskender",
  dunkin: "Dunkin'",
  coffy: "Coffy",
  bereketdoner: "Bereket Döner",
  tchibo: "Tchibo",
  midpoint: "Midpoint",
}
const SIRA_AD = {
  ucuz: "en ucuz önce",
  pahali: "en pahalı önce",
  guc: "en güçlü önce",
  yakin: "en yakın önce",
  kamp: "kartınla en ucuz önce",
}
const ustSinir = g => (g.enAz || g.dahil ? `en fazla ${g.enCok} kW` : `${g.enCok} kW altı`)
const gucAd = g => [g?.enAz ? `${g.enAz} kW ${g.dahil ? "ve üzeri" : "üzeri"}` : "", g?.enCok ? ustSinir(g) : ""]
const yerAd = l => {
  const ad = l.map(x => YER_AD[x]).filter(Boolean)
  return ad.length ? `yanında ${ad.join(", ")} olan` : ""
}
const AKIM_AD = l => (l ? l.map(x => (x === "hpc" ? "DC+" : x.toUpperCase())).join("/") : "")

const kmAd = km => (km < 1 ? `${Math.round(km * 1000)} m` : `${String(km).replace(".", ",")} km`)

/** Yanıtın başına yazılan arama ölçütü: "Isparta çevresinde · DC/DC+ · yanında restoran olan". */
export function olcut(k) {
  const nerede = NEREDE[k.niyet]
  if (!nerede) return undefined
  const l = [
    nerede(k),
    AKIM_AD(k.akim),
    ...gucAd(k.guc),
    k.ag.join(", "),
    k.uygulama.length ? `${k.uygulama.join(", ")} ile şarj` : "",
    k.profil ? "profilindeki ağlar" : "",
    k.agHaric.length ? `${k.agHaric.join(", ")} hariç` : "",
    yerAd([...k.cevre, ...k.herDurakta]),
    k.yakinKm ? `${kmAd(k.yakinKm)} içinde` : "",
    k.musait ? "müsait" : "",
    SIRA_AD[k.sira],
  ].filter(Boolean)
  return l.join(" · ") || undefined
}
