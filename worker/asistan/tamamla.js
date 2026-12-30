// Yapay zekânın atladığı koşullar: yerel motorun aynı cümlede bulduğu, yanıtta boş kalan alanlar eklenir. Dolu alana dokunulmaz.
// Olumsuz cümlede ("Trugo istemiyorum") yerel motor yönü ters anlayabilir: koşul uygulanmaz, hesaba katılmadığı söylenir.
import { hazirla } from "./metin.js"
import { sinifla } from "./varlik.js"

const OLUMSUZ =
  / (?:degil|yok|haric\w*|disinda\w*|sakin|istemem\w*|gosterme\w*|\w+m[iu]yor\w*|\w+masin\w*|\w+mesin\w*)(?= )/

/** Birlikte değerlendirilen alanlar ve uygulanamadığında kişiye yazılan adı: gruptan biri doluysa grup yanıttaki gibi kalır. */
const GRUPLAR = [
  [["ag", "agHaric", "agTercih", "uygulama"], "şarj ağı"],
  [["akim", "guc"], "şarj türü ya da gücü"],
  [["cevre", "birDurakta", "herDurakta"], "yakında istediğin yer"],
  [["banka"], "banka kartın"],
  [["musait"], "müsaitlik"],
]
const SAYILAR = [
  "sarj",
  "hedefSarj",
  "varisSarj",
  "istasyonSarj",
  "hiz",
  "menzilKm",
  "kwh",
  "yakinKm",
  "sapmaKm",
  "sapmaDk",
]
/** Yakınlığı bilinmeyen yerler: istasyon verisinde bu bilgi yok. */
const VERISI_YOK = [
  [/ otel/, "otele yakınlık"],
  [/ pansiyon/, "pansiyona yakınlık"],
  [/ hastane/, "hastaneye yakınlık"],
  [/ eczane/, "eczaneye yakınlık"],
  [/ okul/, "okula yakınlık"],
  [/ plaj/, "plaja yakınlık"],
]

const dolu = v => (Array.isArray(v) ? v.length > 0 : Boolean(v) || v === 0)

/** Boş gruplar; olumsuz cümlede yalnızca adları döner. */
function gruplar(k, yerel, olumsuz) {
  const atlanan = GRUPLAR.filter(([l]) => !l.some(a => dolu(k[a])) && l.some(a => dolu(yerel[a])))
  if (olumsuz) return { alan: {}, not: atlanan.map(([, ad]) => ad) }
  return { alan: Object.fromEntries(atlanan.flatMap(([l]) => l.map(a => [a, yerel[a]]))), not: [] }
}

/** Boş kalan sayılar; aynı sayı yanıtta başka bir alana yazıldıysa eklenmez. Olumsuz cümlede yalnızca söylenir. */
function sayilar(k, yerel, olumsuz) {
  const var_ = new Set([...SAYILAR.map(a => k[a]), k.guc?.enAz, k.guc?.enCok])
  const bos = SAYILAR.filter(a => k[a] === null && !var_.has(yerel[a]))
  if (olumsuz) return { alan: {}, not: bos.map(a => `${yerel[a]} değeri`) }
  return { alan: Object.fromEntries(bos.map(a => [a, yerel[a]])), not: [] }
}

/** Karşılanamayanlar: yanıtta hiç yoksa yerel motorun buldukları ve verisi olmayan yerler. */
function yapilamayan(k, yerel, s) {
  if (k.yapilamayan.length) return k.yapilamayan
  return [...yerel.yapilamayan, ...VERISI_YOK.filter(([r]) => r.test(s)).map(([, ad]) => ad)]
}

/** Sayıyla söylenen güç sınırı yerel motorda kesindir; DC sınıfı da ona göre seçilir. */
function gucVeSinif(t, yerel) {
  if (yerel.guc) return { guc: yerel.guc, akim: yerel.akim ?? sinifla(t.akim, yerel.guc) }
  return { akim: sinifla(t.akim, t.guc) }
}

/** Uğranacak yerler yerel motorda cümledeki eklerden okunur; model onları atlayabilir ya da varış sanabilir. */
function araAlanlari(k, { ara, molaYeri, niyet, varis, baslangic, birDurakta, herDurakta }) {
  if (!ara.length) return {}
  const uc = (y, z) => y ?? (ara.includes(z) ? null : z)
  const mola = molaYeri ? { birDurakta, herDurakta } : {}
  return { ara, molaYeri, niyet, varis: uc(varis, k.varis), baslangic: uc(baslangic, k.baslangic), ...mola }
}

/** Cümlenin sözlerinden kesin okunanlar; mola saati yalnızca planda anlamlıdır. */
const kesinler = ({ sapmaKm, sarj, cikis, varisSarj, git, tek, yeter, molaSaat, profil, eksik }) => ({
  profil,
  // Söylenen sapma sınırı yapay zekânınkiyle ya da varsayılanla değişmez
  ...(sapmaKm !== null && { sapmaKm }),
  ...(eksik.includes("anlasma") && { eksik }),
  git,
  tek,
  yeter,
  molaSaat,
  // Model çıkış şarjını varış şarjı sanabilir
  ...(cikis && { cikis, sarj, varisSarj, eksik, niyet: "PLAN_ROUTE" }),
  ...(molaSaat !== null && { niyet: "PLAN_ROUTE" }),
})

/** Modelin karıştırdıkları: sapma sınırı çevre uzaklığı, yolu kapatmak süzgeçleri sıfırlamak sanılabilir. */
function karisan(k, yerel) {
  const sapma = yerel.sapmaKm !== null && yerel.yakinKm === null && k.yakinKm === yerel.sapmaKm
  const kapat = yerel.niyet === "CLEAR_ROUTE" && k.niyet === "RESET_FILTERS"
  return { ...(sapma && { yakinKm: null }), ...(kapat && { niyet: "CLEAR_ROUTE" }) }
}

/** k: yapay zekânın denetlenmiş komutu, yerel: yerel motorun aynı cümledeki komutu. */
export function tamamla(k, yerel, metin) {
  if (k.niyet === "UNKNOWN") return k
  const { s } = hazirla(metin)
  const olumsuz = OLUMSUZ.test(s)
  const g = gruplar(k, yerel, olumsuz)
  const n = sayilar(k, yerel, olumsuz)
  const t = { ...k, ...n.alan, ...g.alan, ...kesinler(yerel), ...karisan(k, yerel) }
  // Yapılacak iş cümlenin kendisinden okunur: istasyona gidişte model rota planı demiş olabilir
  if (yerel.git && !k.varis) t.niyet = k.yer && yerel.niyet === "SEARCH_NEARBY" ? "SEARCH_LOCATION" : yerel.niyet
  Object.assign(t, araAlanlari(k, yerel), gucVeSinif(t, olumsuz ? {} : yerel))
  if (yerel.sira === "kamp") t.sira = "kamp"
  t.yapilamayan = [...yapilamayan(k, yerel, s), ...g.not, ...n.not].slice(0, 4)
  // "En çok kazandıran yer": banka söylenmediyse bütün kampanyalar
  if (k.niyet === "FIND_CAMPAIGN" && !t.banka.length) t.kampanya = true
  return t
}
