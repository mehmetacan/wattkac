// Konuşmanın devamı: kısa bir cümle ("peki AC olsun", "daha yakını yok mu", "ya İzmir'e") önceki cümlelerle tamamlanır.
// En çok son beş cümleye bakılır; daha eskisi okunmaz. Cümleler saklanmaz ve günlüğe yazılmaz.
import { temiz } from "../ortak.js"
import { hazirla } from "./metin.js"
import { bosKomut } from "./sema.js"
import { yanitiBirlestir, yerelAnla } from "./yerel.js"

const ONCE_EN_COK = 5
const CUMLE_EN_COK = 400

/** Sitenin gönderdiği önceki cümleler, eskiden yeniye. */
export const oncekiler = l =>
  Array.isArray(l)
    ? l
        .slice(-ONCE_EN_COK)
        .map(m => temiz(m, CUMLE_EN_COK))
        .filter(m => m.length > 1)
    : []

const GIRIS = /^\s*(?:peki|tamam|olmadı|olmaz|o zaman|bir de|ya)(?:\s*[,.]\s*|\s+)/i
/** "Peki ya Konya'da" → "Konya'da": bağlayan söz komut değildir. devam: cümle öncekine bağlanıyor. */
export function devamSozu(metin, once) {
  if (!once.length) return { metin, devam: false }
  const m = metin.replace(GIRIS, "").replace(GIRIS, "")
  return m.length < 2 ? { metin, devam: false } : { metin: m, devam: m !== metin }
}

const SIRA = { ilk: 1, birinci: 1, ikinci: 2, ucuncu: 3 }
/** Yanıttaki seçeneklerden biri: "ikinci seçeneği göster", "diğerini göster", "öneriyi göster". */
const SECENEK =
  /^ (?:bana )?(?:(?:ilk|birinci|ikinci|ucuncu|diger|obur|oteki|onerilen|onerdigin)\w* )?(?:(?:secene[gk]|oneri|yer|istasyon)\w* )?(?:goster|detayac|ac|ekle|sec|git|gidelim|gotur)\w* $/
/** Planda "ikincisini göster" ikinci duraktır: seçenek olduğu ayrıca söylenmelidir. */
const SOZLU = / (?:diger|obur|oteki|onerilen|onerdigin|secene[gk]|oneri(?:yi|ni|ye|ne))\w* /
const ADLI = / (?:ilk|birinci|ikinci|ucuncu|diger|obur|oteki|onerilen|onerdigin|secene[gk]|oneri(?:yi|ni|ye|ne))\w* /
const SIRALI = / (ilk|birinci|ikinci|ucuncu)\w* /
const ORAYA = /^ (?:ona|oraya|buraya|o istasyona|bu istasyona) (?:git\w*|gidelim|gotur\w*|yol tarifi\w*) $/
const GIT = / (?:git|gidelim|gotur)\w* $/

/** Son yanıta dair söz, yapay zekâya gidilmeden; değilse null. siraNo 0: ekranda açık olmayan seçenek. */
export function secenekSozu(metin, once, plan) {
  if (!once.length) return null
  const { s } = hazirla(metin)
  if (ORAYA.test(s) && !plan) return { ...bosKomut(), niyet: "STATION_DETAILS", git: true }
  if (!SECENEK.test(s) || !(plan ? SOZLU : ADLI).test(s)) return null
  return {
    ...bosKomut(),
    niyet: "STATION_DETAILS",
    siraNo: SIRA[SIRALI.exec(s)?.[1]] ?? 0,
    secenek: true,
    git: GIT.test(s),
  }
}

const LISTELER = ["ag", "agHaric", "agTercih", "uygulama", "cevre", "banka"]
const TEKLER = ["akim", "guc", "yakinKm", "sira"]
const ISARETLER = ["profil", "musait", "kampanya", "tek"]
/** Yeni söylenen koşul öncekinin yerine geçer; söylenmeyen öncekinden gelir. */
function ustune(once, k) {
  const y = { ...k }
  for (const a of LISTELER) y[a] = k[a].length ? k[a] : once[a]
  for (const a of TEKLER) y[a] = k[a] ?? once[a]
  for (const a of ISARETLER) y[a] = k[a] || once[a]
  if (k.agHaric.length) y.ag = y.ag.filter(a => !k.agHaric.includes(a))
  if (k.ag.length) y.agHaric = y.agHaric.filter(a => !k.ag.includes(a))
  return y
}

const ARAMA = new Set(["SEARCH_NEARBY", "SEARCH_LOCATION"])
const KOSUL = new Set(["FILTER_STATIONS", "SORT_STATIONS", "FIND_NEARBY_POI"])
const YOLCULUK = new Set(["PLAN_ROUTE", "SEARCH_ALONG_ROUTE"])
/** Koşulları bırakan sözler: öncesi okunmaz. */
const KESEN = new Set(["RESET_FILTERS", "CLEAR_ROUTE", "FOLLOW_UP"])

const YAKIN = / (?:daha yakin\w*|hangisi (?:en )?yakin\w*) /
const KOSULSUZ = k => !k.yer && !k.yeter && !k.akim && !k.guc && !k.ag.length && !k.yakinKm

/** Süren aramaya eklenen söz: "daha yakını yok mu", "peki 5 km içinde", "peki ya Konya'da". */
function aramaya(k, arama, { s, devam }) {
  if (k.niyet === "SEARCH_NEARBY" && KOSULSUZ(k) && YAKIN.test(s))
    return { ...ustune(arama, k), niyet: "SORT_STATIONS", sira: "yakin" }
  if (devam && k.niyet === "SEARCH_LOCATION") return ustune(arama, k)
  // Tek istasyon isteniyordu: yeni koşulla yine en uygun olanı istenir
  return KOSUL.has(k.niyet) && arama.tek ? ustune(arama, k) : k
}

/** Bir önceki sözün konuşmaya kattığı: süren arama ve son yolculuk. */
function ekle({ arama, yolculuk }, k, soz) {
  if (KESEN.has(k.niyet)) return { arama: null, yolculuk }
  if (YOLCULUK.has(k.niyet) && k.varis) return { arama, yolculuk: k }
  if (KOSUL.has(k.niyet)) return { arama: arama ? ustune(arama, k) : k, yolculuk }
  if (ARAMA.has(k.niyet)) return { arama: arama ? aramaya(k, arama, soz) : k, yolculuk }
  return { arama, yolculuk }
}
/** Önceki sözler sırayla okunur; çoğu anlaşılmayan söz atlanır. */
function suren(once) {
  let son = { arama: null, yolculuk: null }
  for (const m of once) {
    const { metin, devam } = devamSozu(yanitiBirlestir(m, {}), once)
    const { komut, guven } = yerelAnla(metin)
    if (guven >= 0.5) son = ekle(son, komut, { s: hazirla(metin).s, devam })
  }
  return son
}

const yeniVaris = k => (k.niyet === "PLAN_ROUTE" ? k.varis : k.niyet === "SEARCH_LOCATION" && k.yer)
/** Cümlenin komutu, konuşmanın öncesiyle tamamlanmış; plan açıkken koşullar plandadır. */
export function devamEt(k, metin, { once, devam, plan }) {
  if (!once.length || plan) return k
  const { arama, yolculuk } = suren(once)
  const varis = devam && yolculuk && !arama && yeniVaris(k)
  if (varis) return { ...yolculuk, varis, sarj: k.sarj ?? yolculuk.sarj, eksik: [] }
  return arama ? aramaya(k, arama, { s: hazirla(metin).s, devam }) : k
}
