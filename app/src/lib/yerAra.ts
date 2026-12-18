// Yer arama (Photon, tarayıcıdan): harita aramasının yedeği ve rota sayfasının yol boyu araması.
import { fold } from "@/motor/kampanya"
import { mesafe, type Cizgi, type Nokta } from "./konum"

export type YerSonuc = {
  ad: string
  alt?: string
  tur?: string
  lat: number
  lon: number
}

type PhotonOzellik = Partial<
  Record<
    | "name"
    | "street"
    | "housenumber"
    | "locality"
    | "district"
    | "county"
    | "city"
    | "state"
    | "countrycode"
    | "osm_key"
    | "osm_value"
    | "type",
    string
  >
>
type PhotonKayit = { properties?: PhotonOzellik; geometry?: { coordinates?: [number, number] } }
type Kayitlar = PhotonKayit[] | null

const PHOTON = "https://photon.komoot.io/api/"
/** Türkiye kutusu: batı, güney, doğu, kuzey. */
const TR = [25.5, 35.5, 45, 42.5]
const KORIDOR_PAYI = 0.4
const SONUC_EN_COK = 8
const KORIDOR_EN_UZAK_M = 75_000

/**
 * Tür sözcükleri: [eşleşme, OSM etiketi, ad içinde aranacak sözcükler…]. Photon yalnızca adda geçen sözcükle bulur
 * ("otogar" yazılınca "Antalya Şehirlerarası Terminali" ancak "terminal" ile çıkar); eş anlamlılar ayrı ayrı sorulur.
 */
type Kategori = [RegExp, string, ...string[]]
const YER_KAT: Kategori[] = [
  [/havaliman|havaalan|airport/, "aeroway:aerodrome", "havalimanı", "havaalanı", "airport"],
  [/otogar|terminal/, "amenity:bus_station", "terminal", "otogar", "terminali", "otogarı"],
  [/hastane/, "amenity:hospital", "hastane", "hastanesi"],
  [/universite/, "amenity:university", "üniversite", "üniversitesi", "university"],
  [/\bavm\b|alisveris merkez/, "shop:mall", "avm", "alışveriş merkezi", "mall", "outlet"],
  [/\bgari?\b|tren istasyon/, "railway:station", "gar", "garı", "tren istasyonu"],
  [/iskele|feribot/, "amenity:ferry_terminal", "iskele", "iskelesi", "feribot"],
  [/\botel\b|hotel/, "tourism:hotel", "otel", "hotel"],
  [/stadyum|stadi\b|stadium/, "leisure:stadium", "stadyum", "stadı", "stadyumu", "arena"],
]
const esAnlamlilar = (k: Kategori) => k.slice(2) as string[]

/** Türün asıl yeri: aynı yerde birden çok kayıt varsa adı buna uyan önce gelir ("Şehirlerarası Terminali" > "Otogar Depolama"). */
const ANA: Record<string, RegExp> = {
  "amenity:bus_station": /sehirlerarasi|otobus terminali|otogari?$/,
  "amenity:hospital": /devlet|sehir hastanesi|egitim ve arastirma|universitesi/,
  "railway:station": /\bgari?\b/,
}
/** Tür sözcüğünün yanında yer adı sayılmayan sözcükler. */
const DOLGU =
  /^(en|yakin|yakindaki|otobus|sehirlerarasi|uluslararasi|devlet|ozel|tren|merkezi?|istasyonu?|alisveris|ve|de|da)$/
const YER_TUR: Record<string, string> = {
  hospital: "Hastane",
  clinic: "Klinik",
  pharmacy: "Eczane",
  school: "Okul",
  university: "Üniversite",
  fuel: "Akaryakıt",
  restaurant: "Restoran",
  cafe: "Kafe",
  mall: "AVM",
  supermarket: "Market",
  hotel: "Otel",
  mosque: "Cami",
  place_of_worship: "İbadet yeri",
  park: "Park",
  stadium: "Stadyum",
  aerodrome: "Havalimanı",
  bus_station: "Otogar",
  bus_stop: "Durak",
  station: "İstasyon",
  ferry_terminal: "İskele",
  city: "Şehir",
  town: "İlçe",
  village: "Köy",
  suburb: "Mahalle",
  quarter: "Mahalle",
  neighbourhood: "Mahalle",
}
/** Yerleşim türleri ve çevresinde arama yapılan yarı genişlik (derece), büyükten küçüğe. */
const YERLESIM: Record<string, number> = { city: 0.3, town: 0.12, village: 0.05 }
const YERLESIM_SIRA = Object.keys(YERLESIM)

const kirp = (t: number) => Math.min(1, Math.max(0, t))

/** Noktanın çizgiye (lat, lon dizisi) en kısa uzaklığı, metre (yerel düzlem yaklaşımı). */
export function cizgiyeUzaklik(p: Nokta, c: Cizgi) {
  if (c.length === 1) return mesafe(p, { lat: c[0][0], lon: c[0][1] })
  const R = 111_320
  const kx = Math.cos((p.lat * Math.PI) / 180) * R
  let en = Infinity
  for (let i = 0; i < c.length - 1; i++) {
    const [a1, o1] = c[i]
    const [a2, o2] = c[i + 1]
    const x1 = (o1 - p.lon) * kx
    const y1 = (a1 - p.lat) * R
    const dx = (o2 - o1) * kx
    const dy = (a2 - a1) * R
    const L = dx * dx + dy * dy
    const t = L ? kirp(-(x1 * dx + y1 * dy) / L) : 0
    en = Math.min(en, Math.hypot(x1 + t * dx, y1 + t * dy))
  }
  return en
}

/** Uzun çizgiyi en çok `en` noktaya seyreltir (aramada her sonuç için yüzlerce parça ölçülmesin). */
export function seyrelt(c: Cizgi, en = 120): Cizgi {
  if (c.length <= en) return c
  const adim = (c.length - 1) / (en - 1)
  return Array.from({ length: en }, (_, i) => c[Math.round(i * adim)])
}

const sokakAdi = (p: PhotonOzellik) => (p.street ? p.street + (p.housenumber ? " No:" + p.housenumber : "") : "")

/** İl / bölge alanı: nokta sınırın ortasıdır, şehrin kendisi değil (şehir ayrıca place=city olarak gelir). */
const alanMi = (p: PhotonOzellik) =>
  (p.osm_key === "place" && /^(province|state|region|country|county)$/.test(p.osm_value || "")) ||
  p.osm_key === "boundary"

function turAdi(p: PhotonOzellik) {
  const t = YER_TUR[p.osm_value || ""]
  if (t) return t
  return p.type === "street" || p.osm_key === "highway" ? "Yol" : "Yer"
}

/** Adın altındaki satır: sokak, semt, ilçe, il (adla aynı olan ve tekrarlar atlanır, en çok son üçü). */
function altSatir(p: PhotonOzellik, ad: string) {
  const l: string[] = []
  for (const x of [p.name ? sokakAdi(p) : "", p.locality, p.district, p.city, p.state])
    if (x && x !== ad && !l.includes(x)) l.push(x)
  return l.slice(-3).join(", ")
}

const yabanci = (p: PhotonOzellik) => !!p.countrycode && p.countrycode !== "TR"

function photonYer(f: PhotonKayit): YerSonuc | null {
  const p = f.properties || {}
  const c = f.geometry?.coordinates
  if (!Array.isArray(c) || yabanci(p) || alanMi(p)) return null
  const ad = p.name || sokakAdi(p) || p.district || p.city
  if (!ad) return null
  return { ad: String(ad).slice(0, 90), alt: altSatir(p, ad), tur: turAdi(p), lat: c[1], lon: c[0] }
}
const yerler = (l: Kayitlar) => (l || []).map(photonYer).filter((y): y is YerSonuc => !!y)

/** Yazılırken yarım kalan son sözcük ("Antalyaspor stad", "Konya hast") tür sözcüğüyle tamamlanır. */
function tamamla(w: string[]) {
  const s = w[w.length - 1]
  if (!s || s.length < 3 || YER_KAT.some(k => k[0].test(w.join(" ")))) return w
  for (const k of YER_KAT) {
    const t = esAnlamlilar(k)
      .map(fold)
      .find(x => !x.includes(" ") && x.startsWith(s))
    if (t) return [...w.slice(0, -1), t]
  }
  return w
}

/** Batı, güney, doğu, kuzey. */
type Kutu = [number, number, number, number]
const kutuYaz = (k: number[]) => k.map(v => v.toFixed(2)).join(",")
const cevre = (p: Nokta, dLa: number, dLo = dLa * 1.25): Kutu => [p.lon - dLo, p.lat - dLa, p.lon + dLo, p.lat + dLa]
const icinde = (y: Nokta, k: Kutu) => y.lon >= k[0] && y.lon <= k[2] && y.lat >= k[1] && y.lat <= k[3]
const turkiyede = (y: Nokta) => y.lat >= TR[1] && y.lat <= TR[3] && y.lon >= TR[0] && y.lon <= TR[2]

/** Arama kutusu: koridorun çevresi (0,4° pay, Türkiye içinde), koridor yoksa Türkiye. */
function aramaKutusu(kor: Cizgi | null) {
  if (!kor) return TR
  const la = kor.map(p => p[0])
  const lo = kor.map(p => p[1])
  return [
    Math.max(TR[0], Math.min(...lo) - KORIDOR_PAYI),
    Math.max(TR[1], Math.min(...la) - KORIDOR_PAYI),
    Math.min(TR[2], Math.max(...lo) + KORIDOR_PAYI),
    Math.min(TR[3], Math.max(...la) + KORIDOR_PAYI),
  ]
}

/** "Antalyaspor", "Konyalı", "İzmir'deki" → yer adının eksiz kökü. */
const kokAl = (ad: string) =>
  ad.replace(/'.*$/, "").replace(/(spor|lilar|liler|lular|luler|li|lu|daki|deki|taki|teki)$/, "")

type Secenek = { ref?: Nokta | null; koridor?: Cizgi | null }

/** Aramanın çözümlenmiş hâli: tür, türün yanındaki yer adı, arama kutusu ve konum eğilimi. */
/** Yakınlığın ölçüldüğü nokta: verilen konum, yoksa koridorun ortası. */
function referans(o: Secenek, kor: Cizgi | null): Nokta | null {
  if (o.ref) return o.ref
  const orta = kor?.[kor.length >> 1]
  return orta ? { lat: orta[0], lon: orta[1] } : null
}

function sorguCoz(q: string, o: Secenek) {
  const kor = o.koridor?.length ? seyrelt(o.koridor) : null
  const ref = referans(o, kor)
  const w = tamamla(fold(q).split(/\s+/).filter(Boolean))
  const kat = YER_KAT.find(k => k[0].test(w.join(" "))) ?? null
  const yerAdi = kat ? w.filter(x => !kat[0].test(x) && !DOLGU.test(x)).join(" ") : ""
  const kok = kokAl(yerAdi)
  return {
    q,
    kor,
    ref,
    kat,
    yerAdi,
    kok,
    ekli: kok !== yerAdi && kok.length >= 3,
    yalin: !!kat && !yerAdi,
    bb: kutuYaz(aramaKutusu(kor)),
    bias: ref ? `&lat=${ref.lat.toFixed(1)}&lon=${ref.lon.toFixed(1)}&location_bias_scale=0.3` : "",
  }
}
type Sorgu = ReturnType<typeof sorguCoz>

const yogun = (r: Response) => r.status === 503 || r.status === 429

/** Photon isteği; aynı anda çok istekte gelen 503/429 bir kez yarım saniye sonra yeniden denenir. */
async function photonCek(u: string, signal: AbortSignal): Promise<Kayitlar> {
  const bir = () => fetch(PHOTON + "?lang=default&" + u, { signal })
  try {
    let r = await bir()
    if (yogun(r)) {
      await new Promise(ok => setTimeout(ok, 500))
      if (!signal.aborted) r = await bir()
    }
    const j = (r.ok ? await r.json() : null) as { features?: unknown } | null
    return j && Array.isArray(j.features) ? (j.features as PhotonKayit[]) : null
  } catch {
    return null
  }
}

const YERLESIM_ETIKET = "&osm_tag=place:city&osm_tag=place:town&osm_tag=place:village"
const yerSor = (c: Sorgu, ad: string, signal: AbortSignal) =>
  photonCek(`q=${encodeURIComponent(ad)}&limit=6${YERLESIM_ETIKET}&bbox=${c.bb}${c.bias}`, signal)

/** 1. dalga: genel arama, ayrıca tür yanındaki yer adı (ve eksiz kökü) yerleşim olarak. */
function ilkDalga(c: Sorgu, signal: AbortSignal) {
  const yerVar = !!c.kat && !c.yalin
  return Promise.all([
    photonCek(`q=${encodeURIComponent(c.q)}&limit=${c.kor ? 20 : 12}&bbox=${c.bb}${c.bias}`, signal),
    yerVar ? yerSor(c, c.yerAdi, signal) : null,
    yerVar && c.ekli ? yerSor(c, c.kok, signal) : null,
  ])
}

type BulunanYer = { p: Nokta; k: Kutu }
const kayitAdi = (f: PhotonKayit) => fold(f.properties?.name || "")
const yerlesimSirasi = (f: PhotonKayit) => YERLESIM_SIRA.indexOf(f.properties?.osm_value || "")

/** Yer: adı tam eşleşen en büyük yerleşim (şehir > ilçe > köy; eşitse yakındaki) ve çevresindeki kutu. */
function yerSec(c: Sorgu, l: PhotonKayit[]): BulunanYer | null {
  const adUyar = (f: PhotonKayit) => kayitAdi(f) === c.yerAdi || (c.ekli && kayitAdi(f) === c.kok)
  const aday = l.flatMap(f => {
    const k = f.geometry?.coordinates
    const t = yerlesimSirasi(f)
    if (!adUyar(f) || t < 0 || !Array.isArray(k)) return []
    return [{ t, p: { lat: k[1], lon: k[0] }, v: f.properties?.osm_value || "" }]
  })
  const ref = c.ref
  const ilk = aday.toSorted((a, b) => a.t - b.t || (ref ? mesafe(ref, a.p) - mesafe(ref, b.p) : 0))[0]
  return ilk ? { p: ilk.p, k: cevre(ilk.p, YERLESIM[ilk.v]) } : null
}

/** Türle aramanın kutusu: bulunan yerin, koridorun ya da kullanıcının çevresi; hiçbiri yoksa Türkiye. */
function turAlani(c: Sorgu, yer: BulunanYer | null) {
  if (yer) return kutuYaz(yer.k)
  if (c.kor || !c.ref) return c.bb
  return kutuYaz(cevre(c.ref, 0.6, 0.8))
}

/**
 * 2. dalga: türün eş anlamlıları (en çok 3) yerin / koridorun / kullanıcının çevresinde; yer bulunamadıysa
 * yazılanın kendisi de türle aranır ("Antalyaspor stadyum", "Sabiha Gökçen havalimanı").
 */
function ikinciDalga(c: Sorgu, kat: Kategori, yer: BulunanYer | null, signal: AbortSignal) {
  const sor = (k: string, n: number, alan: string, ek = "") =>
    photonCek(`q=${encodeURIComponent(k)}&limit=${n}&osm_tag=${kat[1]}&bbox=${alan}${ek}`, signal)
  const alan = turAlani(c, yer)
  const n = c.kor && !yer ? 30 : 10
  const es =
    c.yalin || yer || c.ref
      ? esAnlamlilar(kat)
          .slice(0, 3)
          .map(k => sor(k, n, alan))
      : []
  return Promise.all([...(!c.yalin && !yer ? [sor(c.q, 8, c.bb, c.bias)] : []), ...es])
}

/** Türle sorulanlardan yalnızca o türden olanlar (Photon etiket süzgecine uymayan kayıt dönebiliyor). */
const etiketli = (l: Kayitlar, kat: Kategori) =>
  (l || []).filter(f => f.properties && `${f.properties.osm_key}:${f.properties.osm_value}` === kat[1])

/**
 * Yer verildiyse o yerin dışında kalanlar (başka şehrin terminali) atılır; adında yer adı geçen, sonra asıl yer
 * (ANA), sonra merkeze yakın olan önce. Yer yoksa (koridor da yoksa) kullanıcıya yakın olan önce.
 */
function turluSirala(c: Sorgu, kat: Kategori, l: YerSonuc[], yer: BulunanYer | null) {
  if (yer) {
    const ana = ANA[kat[1]]
    const anahtar = c.ekli ? c.kok : c.yerAdi
    const puan = (y: YerSonuc) => (fold(y.ad).includes(anahtar) ? 0 : 2) + (ana?.test(fold(y.ad)) ? 0 : 1)
    return l.filter(y => icinde(y, yer.k)).toSorted((a, b) => puan(a) - puan(b) || mesafe(yer.p, a) - mesafe(yer.p, b))
  }
  const ref = c.ref
  return ref && !c.kor ? l.toSorted((a, b) => mesafe(ref, a) - mesafe(ref, b)) : l
}

/** Türkiye dışı ve aynı adla çok yakında (yolda 2 km, yerde 300 m) tekrar eden sonuçlar atılır. */
function tekillestir(l: YerSonuc[]) {
  const out: YerSonuc[] = []
  for (const y of l)
    if (turkiyede(y) && !out.some(z => z.ad === y.ad && mesafe(z, y) < (y.tur === "Yol" ? 2000 : 300))) out.push(y)
  return out
}

/** Koridor süzgeci: sıkıysa çizgiye 75 km'den uzak olanlar çıkar; tümü yola yakınlığa göre sıralanır. */
function koridoraGore<T extends Nokta>(l: T[], kor: Cizgi, siki: boolean): T[] {
  const k = seyrelt(kor)
  const u = new Map(l.map(y => [y, cizgiyeUzaklik(y, k)]))
  const uz = (y: T) => u.get(y) ?? Infinity
  return l.filter(y => !siki || uz(y) <= KORIDOR_EN_UZAK_M).toSorted((a, b) => uz(a) - uz(b))
}

/** Ara durak araması: çizgiye göre sıralanır; tür yazıldıysa o türden yerler önce (metro hattı, cadde vb. sonra). */
function koridorSirasi(c: Sorgu, l: YerSonuc[], turlu: YerSonuc[], kor: Cizgi) {
  const t = new Set(turlu.map(y => y.ad + y.lat))
  const once = (y: YerSonuc) => (c.kat && t.has(y.ad + y.lat) ? 0 : 1)
  return koridoraGore(l, kor, c.yalin).toSorted((a, b) => once(a) - once(b))
}

/**
 * Photon araması. ref: yakındaki sonuçlar öne gelir. koridor: rota çizgisi (ara durak araması); sonuçlar bu çizginin
 * çevresinden alınır, yalnızca tür yazılan aramada ("havalimanı") çizgiye uzak olanlar hiç gösterilmez.
 * "Antalya otogar": önce yer (OSM şehir/ilçe/köy noktası) bulunur, sonra o yerin çevresinde türün bütün eş
 * anlamlılarıyla aranır. Yer bulunamazsa ("Antalyaspor stadyum") tür, kullanıcının ya da haritanın çevresinde aranır.
 * İstek iptal edildiyse ya da hiç yanıt yoksa null.
 */
export async function photonAra(q: string, o: Secenek, signal: AbortSignal): Promise<YerSonuc[] | null> {
  const c = sorguCoz(q, o)
  const [genel, yerl, yerk] = await ilkDalga(c, signal)
  if (signal.aborted) return null
  const yer = yerl || yerk ? yerSec(c, [...(yerl || []), ...(yerk || [])]) : null
  const tur = c.kat ? await ikinciDalga(c, c.kat, yer, signal) : []
  if (signal.aborted || (!genel && !tur.some(l => l?.length))) return null
  return sonuclar(c, { genel, tur, yer })
}

/** Türlü sonuçlar önce, sonra genel arama; tekrarsız, koridorda çizgiye göre, en çok 8. */
function sonuclar(c: Sorgu, x: { genel: Kayitlar; tur: Kayitlar[]; yer: BulunanYer | null }) {
  const kat = c.kat
  const turlu = kat
    ? turluSirala(
        c,
        kat,
        x.tur.flatMap(l => yerler(etiketli(l, kat))),
        x.yer,
      )
    : []
  const l = tekillestir([...turlu, ...yerler(x.genel)])
  return (c.kor && !x.yer ? koridorSirasi(c, l, turlu, c.kor) : l).slice(0, SONUC_EN_COK)
}

/** Ters aramanın adres satırı: sokak (ya da ad), semt, ilçe, il; tekrarsız, en çok üçü. */
function adresSatiri(p: PhotonOzellik) {
  const l: string[] = []
  for (const x of [sokakAdi(p) || p.name, p.locality || p.district, p.county || p.city, p.state])
    if (x && !l.includes(x)) l.push(x)
  return l.slice(0, 3).join(", ").slice(0, 120)
}

/** Ters arama: noktanın adresi ("Yeni Doğan, Kepez, Antalya"); bulunamazsa boş. */
export async function adresBul(p: Nokta, signal?: AbortSignal): Promise<string> {
  const u = `https://photon.komoot.io/reverse?lang=default&limit=1&lat=${p.lat.toFixed(6)}&lon=${p.lon.toFixed(6)}`
  try {
    const r = await fetch(u, { signal })
    const j = (r.ok ? await r.json() : null) as { features?: PhotonKayit[] } | null
    const q = Array.isArray(j?.features) ? j.features[0]?.properties : null
    if (!q || yabanci(q)) return ""
    return adresSatiri(q)
  } catch {
    return ""
  }
}
