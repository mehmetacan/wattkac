// Yer arama (Photon, tarayıcıdan): harita aramasının yedeği ve rota sayfasının yol boyu araması
import { fold } from "@/motor/kampanya"

export type YerSonuc = {
  ad: string
  alt?: string
  tur?: string
  lat: number
  lon: number
}
type Nk = { lat: number; lon: number }

const PHOTON = "https://photon.komoot.io/api/",
  TR = [25.5, 35.5, 45, 42.5]
// Tür sözcükleri: [eşleşme, OSM etiketi, ad içinde aranacak sözcükler…] — Photon yalnızca adda geçen sözcükle bulur
// ("otogar" yazılınca "Antalya Şehirlerarası Terminali" ancak "terminal" ile çıkar), bu yüzden eş anlamlılar ayrı ayrı sorulur
export const YER_KAT: [RegExp, string, ...string[]][] = [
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
// Türün asıl yeri: aynı yerde birden çok kayıt varsa adı buna uyan önce gelir ("Şehirlerarası Terminali" > "İlçeler Terminali" > "Otogar Depolama")
const ANA: Record<string, RegExp> = {
  "amenity:bus_station": /sehirlerarasi|otobus terminali|otogari?$/,
  "amenity:hospital": /devlet|sehir hastanesi|egitim ve arastirma|universitesi/,
  "railway:station": /\bgari?\b/,
}
// Tür sözcüğünün yanında yer adı sayılmayan sözcükler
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

export function uzaklik(a: Nk, b: Nk) {
  const R = 6371000,
    t = (x: number) => (x * Math.PI) / 180,
    dLa = t(b.lat - a.lat),
    dLo = t(b.lon - a.lon)
  return (
    2 *
    R *
    Math.asin(Math.sqrt(Math.sin(dLa / 2) ** 2 + Math.cos(t(a.lat)) * Math.cos(t(b.lat)) * Math.sin(dLo / 2) ** 2))
  )
}
// Noktanın çizgiye (lat, lon dizisi) en kısa uzaklığı, metre
export function cizgiyeUzaklik(p: Nk, c: [number, number][]) {
  if (c.length === 1) return uzaklik(p, { lat: c[0][0], lon: c[0][1] })
  const R = 111320,
    kx = Math.cos((p.lat * Math.PI) / 180) * R
  let en = Infinity
  for (let i = 0; i < c.length - 1; i++) {
    const [a1, o1] = c[i],
      [a2, o2] = c[i + 1],
      x1 = (o1 - p.lon) * kx,
      y1 = (a1 - p.lat) * R,
      dx = (o2 - o1) * kx,
      dy = (a2 - a1) * R,
      L = dx * dx + dy * dy
    let t = L ? -(x1 * dx + y1 * dy) / L : 0
    t = t < 0 ? 0 : t > 1 ? 1 : t
    en = Math.min(en, Math.hypot(x1 + t * dx, y1 + t * dy))
  }
  return en
}
// Uzun çizgiyi seyreltir (aramada her sonuç için yüzlerce parça ölçülmesin)
export function seyrelt(c: [number, number][], en = 120): [number, number][] {
  if (c.length <= en) return c
  const adim = (c.length - 1) / (en - 1)
  return Array.from({ length: en }, (_, i) => c[Math.round(i * adim)])
}

function photonYer(f: any): YerSonuc | null {
  const p = f.properties || {},
    c = f.geometry && f.geometry.coordinates
  if (!Array.isArray(c) || (p.countrycode && p.countrycode !== "TR")) return null
  // İl / bölge alanı: nokta sınırın ortasıdır, şehrin kendisi değil (Isparta → Eğirdir Gölü kıyısı); şehir ayrıca place=city olarak gelir
  if (
    (p.osm_key === "place" && /^(province|state|region|country|county)$/.test(p.osm_value)) ||
    p.osm_key === "boundary"
  )
    return null
  const sokak = p.street ? p.street + (p.housenumber ? " No:" + p.housenumber : "") : "",
    ad = p.name || sokak || p.district || p.city
  if (!ad) return null
  const alt: string[] = []
  for (const x of [p.name ? sokak : "", p.locality, p.district, p.city, p.state])
    if (x && x !== ad && !alt.includes(x)) alt.push(x)
  const tur = YER_TUR[p.osm_value] || (p.type === "street" || p.osm_key === "highway" ? "Yol" : "Yer")
  return {
    ad: String(ad).slice(0, 90),
    alt: alt.slice(-3).join(", "),
    tur,
    lat: c[1],
    lon: c[0],
  }
}

// Yazılırken son sözcük yarımsa ("Antalyaspor stad", "Konya hast") tür sözcüğüyle tamamlanır; tam yazılmasını beklemeden aranır
function tamamla(w: string[]) {
  const s = w[w.length - 1]
  if (!s || s.length < 3 || YER_KAT.some(k => k[0].test(w.join(" ")))) return w
  for (const k of YER_KAT) {
    const t = (k.slice(2) as string[]).map(fold).find(x => !x.includes(" ") && x.startsWith(s))
    if (t) return [...w.slice(0, -1), t]
  }
  return w
}
type Kutu = [number, number, number, number] // batı, güney, doğu, kuzey
const kutuYaz = (k: number[]) => k.map(v => v.toFixed(2)).join(",")
const cevre = (p: Nk, dLa: number, dLo = dLa * 1.25): Kutu => [p.lon - dLo, p.lat - dLa, p.lon + dLo, p.lat + dLa]
const icinde = (y: Nk, k: Kutu) => y.lon >= k[0] && y.lon <= k[2] && y.lat >= k[1] && y.lat <= k[3]
const PLACE: Record<string, number> = { city: 0.3, town: 0.12, village: 0.05 }

/* Photon araması.
   ref: yakındaki sonuçlar öne gelir. koridor: rota çizgisi (ara durak araması) — sonuçlar bu çizginin çevresinden alınır,
   "havalimanı" gibi yalnızca tür yazılan aramada çizgiye uzak olanlar hiç gösterilmez.
   "Antalya otogar": tür (otogar) + yer (Antalya). Önce yer bulunur (OSM şehir/ilçe/köy noktası), sonra o yerin çevresinde
   türün tüm eş anlamlılarıyla aranır (otogar → terminal, otogar, terminali); yer adı geçen ve merkeze yakın olan önce gelir.
   "Antalyaspor stadyum": yer bulunamazsa tür, kullanıcının/haritanın çevresinde aranır. */
export async function photonAra(
  q: string,
  o: { ref?: Nk | null; koridor?: [number, number][] | null },
  signal: AbortSignal,
): Promise<YerSonuc[] | null> {
  const kor = o.koridor && o.koridor.length ? seyrelt(o.koridor) : null
  const ref = o.ref || (kor ? { lat: kor[kor.length >> 1][0], lon: kor[kor.length >> 1][1] } : null)
  // Photon aynı anda çok istek gelince 503/429 verebiliyor: bir kez kısa aralıkla yeniden denenir
  const cek = (u: string): Promise<any[] | null> => {
    const bir = () => fetch(PHOTON + "?lang=default&" + u, { signal })
    return bir()
      .then(r =>
        r.status === 503 || r.status === 429
          ? new Promise<Response>(ok => setTimeout(ok, 500)).then(() => (signal.aborted ? r : bir()))
          : r,
      )
      .then(r => (r.ok ? r.json() : null))
      .then(j => (j && Array.isArray(j.features) ? j.features : null))
      .catch(() => null)
  }
  const w = tamamla(fold(q).split(/\s+/).filter(Boolean)),
    kat = YER_KAT.find(k => k[0].test(w.join(" ")))
  const kalan = kat ? w.filter(x => !kat[0].test(x) && !DOLGU.test(x)) : [],
    yalin = !!kat && !kalan.length
  // Arama kutusu: koridorun çevresi (0,4° pay), yoksa Türkiye
  let kutu: number[] = TR
  if (kor) {
    const la = kor.map(p => p[0]),
      lo = kor.map(p => p[1])
    kutu = [
      Math.max(TR[0], Math.min(...lo) - 0.4),
      Math.max(TR[1], Math.min(...la) - 0.4),
      Math.min(TR[2], Math.max(...lo) + 0.4),
      Math.min(TR[3], Math.max(...la) + 0.4),
    ]
  }
  const bb = kutuYaz(kutu),
    bias = ref ? `&lat=${ref.lat.toFixed(1)}&lon=${ref.lon.toFixed(1)}&location_bias_scale=0.3` : ""
  // "Antalyaspor", "Konyalı", "İzmir'deki" → yer adı ekinden ayrılarak da aranır
  const yerAdi = kalan.join(" "),
    kok = yerAdi.replace(/'.*$/, "").replace(/(spor|lilar|liler|lular|luler|li|lu|daki|deki|taki|teki)$/, "")
  const yerSor = (a: string) =>
    cek(
      `q=${encodeURIComponent(a)}&limit=6&osm_tag=place:city&osm_tag=place:town&osm_tag=place:village&bbox=${bb}${bias}`,
    )
  // 1. dalga: genel arama, türlü tam arama ("Antalya Havalimanı" gibi adın kendisi) ve tür yanındaki yer adı
  const yok = Promise.resolve(null),
    ekli = kok !== yerAdi && kok.length >= 3
  const [genel, yerl, yerk] = await Promise.all([
    cek(`q=${encodeURIComponent(q)}&limit=${kor ? 20 : 12}&bbox=${bb}${bias}`),
    kat && !yalin ? yerSor(yerAdi) : yok,
    kat && !yalin && ekli ? yerSor(kok) : yok,
  ])
  if (signal.aborted) return null
  // Yer: adı tam eşleşen en büyük yerleşim (şehir > ilçe > köy; eşitse yakındaki)
  let yer: { p: Nk; k: Kutu } | null = null
  if (yerl || yerk) {
    const ad = (f: any) => fold(f.properties?.name || ""),
      tip = (f: any) => Object.keys(PLACE).indexOf(f.properties?.osm_value)
    const l = [...(yerl || []), ...(yerk || [])]
      .filter(
        f => (ad(f) === yerAdi || (ekli && ad(f) === kok)) && tip(f) >= 0 && Array.isArray(f.geometry?.coordinates),
      )
      .map(f => ({
        t: tip(f),
        p: { lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0] },
        v: f.properties.osm_value,
      }))
      .toSorted((a, b) => a.t - b.t || (ref ? uzaklik(ref, a.p) - uzaklik(ref, b.p) : 0))
    if (l.length) yer = { p: l[0].p, k: cevre(l[0].p, PLACE[l[0].v]) }
  }
  // 2. dalga: türün eş anlamlıları (en çok 3), yerin / koridorun / kullanıcının çevresinde; yer bulunamadıysa
  // yazılanın kendisi de türle aranır ("Antalyaspor stadyum", "Sabiha Gökçen havalimanı")
  let tur: (any[] | null)[] = []
  if (kat) {
    const alan = yer ? kutuYaz(yer.k) : kor ? bb : ref ? kutuYaz(cevre(ref, 0.6, 0.8)) : bb
    const sor = (k: string, n: number, a: string, b = "") =>
      cek(`q=${encodeURIComponent(k)}&limit=${n}&osm_tag=${kat[1]}&bbox=${a}${b}`)
    const es = yalin || yer || ref ? (kat.slice(2, 5) as string[]).map(k => sor(k, kor && !yer ? 30 : 10, alan)) : []
    tur = await Promise.all([...(!yalin && !yer ? [sor(q, 8, bb, bias)] : []), ...es])
  }
  if (signal.aborted || (!genel && !tur.some(l => l && l.length))) return null
  const yap = (l: any[] | null) => (l || []).map(photonYer).filter((y): y is YerSonuc => !!y)
  // Türle sorulanlardan yalnızca o türden olanlar (Photon etiket süzgecine uymayan kayıt dönebiliyor)
  const etiketli = (l: any[] | null) =>
    (l || []).filter(f => kat && f.properties && `${f.properties.osm_key}:${f.properties.osm_value}` === kat[1])
  let turlu = tur.flatMap(l => yap(etiketli(l)))
  if (yer) {
    // Yer verildiyse o yerin dışında kalan türlüler (başka şehrin terminali) atılır; adında yer adı geçen önce, sonra merkeze yakın
    const k = yer.k,
      ana = kat && ANA[kat[1]],
      adda = (y: YerSonuc) => (fold(y.ad).includes(ekli ? kok : yerAdi) ? 0 : 2) + (ana && ana.test(fold(y.ad)) ? 0 : 1)
    turlu = turlu.filter(y => icinde(y, k)).toSorted((a, b) => adda(a) - adda(b) || uzaklik(yer!.p, a) - uzaklik(yer!.p, b))
  } else if (ref && !kor && kat) turlu.sort((a, b) => uzaklik(ref, a) - uzaklik(ref, b))
  let l: YerSonuc[] = []
  for (const y of [...turlu, ...yap(genel)]) {
    if (y.lat < 35.5 || y.lat > 42.5 || y.lon < 25.5 || y.lon > 45) continue
    if (l.some(z => z.ad === y.ad && uzaklik(z, y) < (y.tur === "Yol" ? 2000 : 300))) continue
    l.push(y)
  }
  // Ara durak araması: çizgiye göre sıralanır; tür yazıldıysa o türden yerler önce (metro hattı, cadde vb. sonra)
  if (kor && !yer) {
    const t = new Set(turlu.map(y => y.ad + y.lat)),
      o = (y: YerSonuc) => (kat && t.has(y.ad + y.lat) ? 0 : 1)
    l = koridoraGore(l, kor, yalin).toSorted((a, b) => o(a) - o(b))
  }
  return l.slice(0, 8)
}

// Koridor süzgeci: yalnızca tür yazıldıysa çizgiye 75 km'den uzak olanlar çıkar (çizgi çoğu zaman duraklar arası düz hat, yolun kendisi değil); tümü yola yakınlığa göre sıralanır
export function koridoraGore<T extends Nk>(l: T[], kor: [number, number][], siki: boolean): T[] {
  const k = seyrelt(kor),
    u = new Map(l.map(y => [y, cizgiyeUzaklik(y, k)]))
  return l.filter(y => !siki || u.get(y)! <= 75000).toSorted((a, b) => u.get(a)! - u.get(b)!)
}
export const turYalin = (q: string) => {
  const w = fold(q).split(/\s+/).filter(Boolean),
    kat = YER_KAT.find(k => k[0].test(w.join(" ")))
  return !!kat && w.every(x => kat[0].test(x))
}

// Ters arama: noktanın adresi ("Yeni Doğan, Kepez, Antalya"); kayıtlı yerin altına yazılır
export async function adresBul(p: Nk, signal?: AbortSignal): Promise<string> {
  try {
    const r = await fetch(
      `https://photon.komoot.io/reverse?lang=default&limit=1&lat=${p.lat.toFixed(6)}&lon=${p.lon.toFixed(6)}`,
      { signal },
    )
    const j = r.ok ? await r.json() : null,
      f = j && Array.isArray(j.features) ? j.features[0] : null,
      q = f && f.properties
    if (!q || (q.countrycode && q.countrycode !== "TR")) return ""
    const sokak = q.street ? q.street + (q.housenumber ? " No:" + q.housenumber : "") : ""
    const l: string[] = []
    for (const x of [sokak || q.name, q.locality || q.district, q.county || q.city, q.state])
      if (x && !l.includes(x)) l.push(x)
    return l.slice(0, 3).join(", ").slice(0, 120)
  } catch {
    return ""
  }
}
