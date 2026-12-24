// Komutun tek biçimi ve denetimi. Yerel motorun da yapay zekânın da çıktısı buradan geçer: bilinen alanlar, izin verilen
// değerler, aralıklar. Sığmayan değer kırpılmaz, atılır. Koordinat, istasyon, fiyat ve kampanya bu biçimde yer almaz.
import { temiz } from "../ortak.js"
import { AGLAR, BANKALAR, CEVRE, YERLER, anahtar } from "./sozluk.js"

export const NIYETLER = [
  "SEARCH_NEARBY",
  "SEARCH_LOCATION",
  "FILTER_STATIONS",
  "SORT_STATIONS",
  "COMPARE_STATIONS",
  "STATION_DETAILS",
  "PLAN_ROUTE",
  "SEARCH_ALONG_ROUTE",
  "ADD_STOP",
  "REMOVE_STOP",
  "FIND_CAMPAIGN",
  "CALCULATE_COST",
  "CALCULATE_RANGE",
  "LOW_BATTERY_ASSISTANCE",
  "FIND_NEARBY_POI",
  "RESET_FILTERS",
  "CLEAR_ROUTE",
  "SHOW_LOCATION",
  "FOLLOW_UP",
  "HELP",
  "UNKNOWN",
]
const AKIM = ["ac", "dc", "hpc"]
const SIRA = ["yakin", "ucuz", "pahali", "guc", "kamp"]
const TERCIH = ["ucuz", "hizli"]

/** Hiçbir şey söylenmemiş komut. */
export const bosKomut = () => ({
  niyet: "UNKNOWN",
  baslangic: null,
  varis: null,
  /** Çevresinde istasyon aranan yer. */
  yer: null,
  /** Şu anki, doldurulacak ve varışta istenen şarj, %. */
  sarj: null,
  hedefSarj: null,
  varisSarj: null,
  menzilKm: null,
  kwh: null,
  /** Süzgeçler; null ya da boş liste: söylenmedi. */
  akim: null,
  guc: null,
  ag: [],
  agHaric: [],
  agTercih: [],
  agEkle: false,
  musait: false,
  yakinKm: null,
  sapmaKm: null,
  sapmaDk: null,
  cevre: [],
  birDurakta: [],
  herDurakta: [],
  banka: [],
  kampanya: false,
  sira: null,
  tercih: null,
  /** "ikinciyi" → 2: son listedeki sıra. */
  siraNo: null,
  /** git: Google Haritalar açılsın; tek: liste değil, en uygun tek istasyon. */
  git: false,
  tek: false,
  eksik: [],
  yapilamayan: [],
})

const liste = v => (Array.isArray(v) ? v : [])
const biri = (v, l) => (l.includes(v) ? v : null)
const secili = (v, l) => l.filter(x => liste(v).includes(x))
const ad = v => (typeof v === "string" ? temiz(v, 80) : "") || null
/** Aralıktaki sayı; değilse null (kırpılmaz: "%300" anlaşılmamış sayılır). */
const sayi = (v, az, cok) => (Number.isFinite(v) && v >= az && v <= cok ? Math.round(v) : null)
const agAdlari = v => [
  ...new Set(
    liste(v)
      .slice(0, 12)
      .flatMap(x => AGLAR.get(anahtar(x)) ?? []),
  ),
]

function gucTemizle(g) {
  if (!g || typeof g !== "object") return null
  const enAz = sayi(g.enAz, 3, 1000)
  const enCok = sayi(g.enCok, 3, 1000)
  if ((enAz === null && enCok === null) || (enCok !== null && enAz > enCok)) return null
  return { enAz, enCok, dahil: g.dahil !== false }
}

function akimTemizle(v) {
  const l = secili(v, AKIM)
  return l.length && l.length < AKIM.length ? l : null
}

/** Süzgeç alanları. */
function suzgecTemizle(o) {
  const agHaric = agAdlari(o.agHaric)
  const her = secili(o.herDurakta, YERLER)
  return {
    akim: akimTemizle(o.akim),
    guc: gucTemizle(o.guc),
    ag: agAdlari(o.ag).filter(a => !agHaric.includes(a)),
    agHaric,
    agTercih: agAdlari(o.agTercih).filter(a => !agHaric.includes(a)),
    agEkle: o.agEkle === true,
    musait: o.musait === true,
    yakinKm: sayi(o.yakinKm, 1, 300),
    sapmaKm: sayi(o.sapmaKm, 1, 50),
    sapmaDk: sayi(o.sapmaDk, 1, 120),
    cevre: secili(o.cevre, CEVRE),
    birDurakta: secili(o.birDurakta, YERLER).filter(y => !her.includes(y)),
    herDurakta: her,
  }
}

/** Yalnızca bilinen alanlar, izin verilen değerlerle. */
export const komutTemizle = o => ({
  niyet: biri(o.niyet, NIYETLER) ?? "UNKNOWN",
  baslangic: ad(o.baslangic),
  varis: ad(o.varis),
  yer: ad(o.yer),
  sarj: sayi(o.sarj, 0, 100),
  hedefSarj: sayi(o.hedefSarj, 1, 100),
  varisSarj: sayi(o.varisSarj, 0, 100),
  menzilKm: sayi(o.menzilKm, 1, 1500),
  kwh: sayi(o.kwh, 1, 250),
  ...suzgecTemizle(o),
  banka: secili(o.banka, BANKALAR),
  kampanya: o.kampanya === true,
  sira: biri(o.sira, SIRA),
  tercih: biri(o.tercih, TERCIH),
  siraNo: sayi(o.siraNo, 1, 40),
  git: o.git === true,
  tek: o.tek === true,
  eksik: secili(o.eksik, ["varis"]),
  yapilamayan: liste(o.yapilamayan).slice(0, 4).map(ad).filter(Boolean),
})

const ESKI_TUR = { PLAN_ROUTE: "rota", SEARCH_ALONG_ROUTE: "yolustu" }
/** Önceki sürüm istemcilerin beklediği biçim ({metin} ile soranlar); alan adları değişmez. */
export const eskiBicim = k => ({
  tur: ESKI_TUR[k.niyet] ?? "belirsiz",
  baslangic: k.baslangic,
  varis: k.varis,
  sarj: k.sarj,
  varisSarj: k.varisSarj,
  menzilKm: k.menzilKm,
  birDurakta: k.birDurakta,
  herDurakta: k.herDurakta,
  tercih: k.tercih,
  yapilamayan: k.yapilamayan,
})
