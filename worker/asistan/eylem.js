// Cümlenin sonunda ne yapılacağı: tek istasyon mu açılsın, Google Haritalar'a mı geçilsin.
// "en yakın Trugo'ya git" → {niyet: SEARCH_NEARBY, git}; "Ankara'ya rota planla ve Google Haritalar'da aç" → {PLAN_ROUTE, git}.

/** Google Haritalar'da açma isteği. Metin sadeleşirken "aç" → "detayac" olur; "haritada aç" sitenin kendi haritasıdır. */
export const HARITALAR =
  / (?:ve |sonra |bana |bunu |onu |direk |direkt |dogrudan )*(?:(?:google|gogle|gugil|gugul|googl) ?(?:harita|map)\w*|google(?:da|dan|a)|haritalar\w*|(?:google )?maps\w*|navigasyon(?:da|dan|a|u|umu)?(?= (?:detayac|ac|baslat|gonder|aktar)))(?: (?:uygulama\w*|uzerinden|ile|konum\w*|yol tarifi\w*|direk\w*|dogrudan))*(?: (?:detayac|ac\w*|gonder\w*|baslat\w*|aktar\w*|goster\w*|yolla\w*|at|git\w*|gecir\w*|gec))*(?= )/

/** Yola çıkma fiilleri; "rota", "planla" yalnızca gidilecek istasyon anlatıldıysa sayılır (niyet: PLAN_ROUTE). */
const GIT =
  / (?:git|sur|nasil (?:gid|ulas|var)\w*|gidelim|gidecegim|gitmek|gitmem|gitmeli\w*|gidebil\w*|gotur\w*|surelim|yonlendir\w*|yol tarifi\w*|yol (?:goster|ciz)\w*|tarif et\w*)(?= )/
/** "gitme", "Google Haritalar'ı açma": kimse siteden çıkarılmaz. */
const VAZGEC = / (?:gitmek istemi\w*|(?:gitme|acma|gonderme|goturme|baslatma)(?: |$))/
/** Yönelme eki ("istasyona", "istasyonlarına"); "istasyonlarında şarj" gidilecek yer değil, durakların koşuludur. */
const ISTASYONA = / (?:istasyon|sarj|unite|cihaz)\w*(?<!d)[ae](?= (?!gore))/
const EN =
  / en (?:yakin|ucuz|guclu|hizli|uygun|hesapli|ekonomik|yuksek|karli|avantajli|indirimli|cok indirim|cok kazan)\w*(?= )| (?:bana uygun|oner|onerir|onerin)\w*(?= )/
const COGUL =
  / (?:istasyonlar\w*|olanlar\w*|yerler\w*|cihazlar\w*|noktalar\w*|sirala\w*|listele\w*|hepsi\w*|once)(?= )| en (?:yakin|ucuz)\w* \d/
/** Tek istasyon isteniyor: haritada o istasyon açılır. */
export const tekMi = s => EN.test(s) && !COGUL.test(s)

const LISTELEYEN = ["SEARCH_NEARBY", "SEARCH_LOCATION", "FILTER_STATIONS", "SORT_STATIONS", "FIND_NEARBY_POI"]
const ACILAN = new Set([...LISTELEYEN, "FIND_CAMPAIGN", "STATION_DETAILS", "LOW_BATTERY_ASSISTANCE"])

/** Gidilecek istasyonun anlatıldığı sözler; yanında istenen yer (restoran) tek başına yetmez, plan koşulu da olabilir. */
const anlatilan = (k, b) => Boolean(b.yakin || k.ag.length || k.akim || k.guc || k.sira || k.musait || k.siraNo)

/** Yola çıkma isteğinde istasyonun aranacağı yer: söylenen sıra, söylenen yer ya da yakın çevre. */
function aramaNiyeti(k) {
  if (k.siraNo) return "STATION_DETAILS"
  return k.yer ? "SEARCH_LOCATION" : "SEARCH_NEARBY"
}

/** Açık ya da seçili istasyon: "bu istasyona git", "oraya götür". */
const BU = / (?:(?:bu|su|o|secili|sectigim|actigim) istasyon\w*|buraya|oraya)(?= )/

/** Rota planı gibi okunan ama gidilecek istasyonu anlatan cümle: "en yakın DC istasyona rota oluştur". */
const istasyonHedefli = (k, b, s, gidis) => ISTASYONA.test(s) || (anlatilan(k, b) && (gidis || b.yakin))

/** Yola çıkma fiiliyle söylenen: yol üstündeki, açık olan ya da listedeki istasyon. */
function gidilen(k, b, s) {
  if (b.yolUstu) return { niyet: "SEARCH_ALONG_ROUTE" }
  if (BU.test(s) && !EN.test(s)) return { niyet: "STATION_DETAILS" }
  if (!ACILAN.has(k.niyet)) return null
  return k.niyet === "STATION_DETAILS" && anlatilan(k, b) ? { niyet: aramaNiyeti(k) } : {}
}

/** Varış söylenmemiş gidiş: hangi istasyona. İstasyona gidiş değilse null. */
function varissiz(k, b, s, gidis) {
  // "120 km hızla git": istasyona gidiş değil, plan
  if (k.cikis || k.hiz !== null || k.istasyonSarj !== null) return null
  const g = gidis ? gidilen(k, b, s) : null
  if (g || k.niyet !== "PLAN_ROUTE") return g
  return istasyonHedefli(k, b, s, gidis) ? { niyet: aramaNiyeti(k) } : null
}

function istasyona(k, b, s, gidis) {
  if (!k.varis) return varissiz(k, b, s, gidis)
  // "Isparta'ya en yakın istasyona git": varış Isparta değil, oradaki istasyondur
  if (gidis && b.yolUstu && ISTASYONA.test(s)) return { niyet: "SEARCH_ALONG_ROUTE", git: false }
  const orada = gidis && b.yakin && !b.yolUstu && ISTASYONA.test(s)
  return orada ? { niyet: "SEARCH_LOCATION", yer: k.varis, varis: null } : null
}

/** Fiil istasyona götürmüyor: Google Haritalar istendiyse yol ya da açık istasyon, yoksa yalnızca tek mi liste mi. */
function digerEylem(k, b, s, dis) {
  if (dis && k.varis) return { niyet: "PLAN_ROUTE", git: true }
  // "rotayı Google Haritalar'da aç": haritada açık olan yol
  if (dis && (k.niyet === "UNKNOWN" || b.yolAcik)) return { niyet: "STATION_DETAILS", git: true }
  const tek = tekMi(s)
  // "en yakın istasyonun konumunu aç": açık olan değil, aranan istasyon
  const aranan = k.niyet === "STATION_DETAILS" && !k.siraNo && b.yakin && tek
  return { niyet: aranan ? aramaNiyeti(k) : k.niyet, git: dis, tek }
}

/** Komuta yapılacak iş eklenir. s: hazırlanmış cümle, dis: Google Haritalar istendi. */
export function eylemEkle(k, b, s, dis) {
  if (VAZGEC.test(s)) return { ...k, tek: tekMi(s) }
  const h = istasyona(k, b, s, dis || GIT.test(s))
  return h ? { ...k, git: true, ...h } : { ...k, ...digerEylem(k, b, s, dis) }
}
