// Yer arama (Photon, tarayıcıdan): harita aramasının yedeği ve rota sayfasının yol boyu araması
import { fold } from "@/motor/kampanya"

export type YerSonuc = { ad: string; alt?: string; tur?: string; lat: number; lon: number }
type Nk = { lat: number; lon: number }

const PHOTON = "https://photon.komoot.io/api/", TR = [25.5, 35.5, 45, 42.5]
export const YER_KAT: [RegExp, string, ...string[]][] = [[/havaliman|havaalan|airport/, "aeroway:aerodrome", "havalimanı"], [/otogar|terminal/, "amenity:bus_station", "otogar", "terminal"],
  [/hastane/, "amenity:hospital", "hastane"], [/universite/, "amenity:university", "üniversite"], [/\bavm\b|alisveris merkez/, "shop:mall", "avm"],
  [/\bgar\b|tren istasyon/, "railway:station", "gar"], [/iskele|feribot/, "amenity:ferry_terminal", "iskele"], [/\botel\b|hotel/, "tourism:hotel", "otel"],
  [/stadyum|stadi\b/, "leisure:stadium", "stadyum"]]
const YER_TUR: Record<string, string> = { hospital: "Hastane", clinic: "Klinik", pharmacy: "Eczane", school: "Okul", university: "Üniversite", fuel: "Akaryakıt", restaurant: "Restoran",
  cafe: "Kafe", mall: "AVM", supermarket: "Market", hotel: "Otel", mosque: "Cami", place_of_worship: "İbadet yeri", park: "Park", stadium: "Stadyum",
  aerodrome: "Havalimanı", bus_station: "Otogar", bus_stop: "Durak", station: "İstasyon", ferry_terminal: "İskele", city: "Şehir", town: "İlçe",
  village: "Köy", suburb: "Mahalle", quarter: "Mahalle", neighbourhood: "Mahalle" }

export function uzaklik(a: Nk, b: Nk) {
  const R = 6371000, t = (x: number) => x * Math.PI / 180, dLa = t(b.lat - a.lat), dLo = t(b.lon - a.lon)
  return 2 * R * Math.asin(Math.sqrt(Math.sin(dLa / 2) ** 2 + Math.cos(t(a.lat)) * Math.cos(t(b.lat)) * Math.sin(dLo / 2) ** 2))
}
// Noktanın çizgiye (lat, lon dizisi) en kısa uzaklığı, metre
export function cizgiyeUzaklik(p: Nk, c: [number, number][]) {
  if (c.length === 1) return uzaklik(p, { lat: c[0][0], lon: c[0][1] })
  const R = 111320, kx = Math.cos(p.lat * Math.PI / 180) * R; let en = Infinity
  for (let i = 0; i < c.length - 1; i++) {
    const [a1, o1] = c[i], [a2, o2] = c[i + 1], x1 = (o1 - p.lon) * kx, y1 = (a1 - p.lat) * R, dx = (o2 - o1) * kx, dy = (a2 - a1) * R, L = dx * dx + dy * dy
    let t = L ? -(x1 * dx + y1 * dy) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t
    en = Math.min(en, Math.hypot(x1 + t * dx, y1 + t * dy))
  }
  return en
}
// Uzun çizgiyi seyreltir (aramada her sonuç için yüzlerce parça ölçülmesin)
export function seyrelt(c: [number, number][], en = 120): [number, number][] {
  if (c.length <= en) return c
  const adim = (c.length - 1) / (en - 1); return Array.from({ length: en }, (_, i) => c[Math.round(i * adim)])
}

function photonYer(f: any): YerSonuc | null {
  const p = f.properties || {}, c = f.geometry && f.geometry.coordinates
  if (!Array.isArray(c) || (p.countrycode && p.countrycode !== "TR")) return null
  const sokak = p.street ? p.street + (p.housenumber ? " No:" + p.housenumber : "") : "", ad = p.name || sokak || p.district || p.city
  if (!ad) return null
  const alt: string[] = []; for (const x of [p.name ? sokak : "", p.locality, p.district, p.city, p.state]) if (x && x !== ad && !alt.includes(x)) alt.push(x)
  const tur = YER_TUR[p.osm_value] || (p.type === "street" || p.osm_key === "highway" ? "Yol" : "Yer")
  return { ad: String(ad).slice(0, 90), alt: alt.slice(-3).join(", "), tur, lat: c[1], lon: c[0] }
}

// ref: yakındaki sonuçlar öne gelir. koridor: rota çizgisi (ara durak araması) — sonuçlar bu çizginin çevresinden alınır,
// "havalimanı" gibi yalnızca tür yazılan aramada çizgiye uzak olanlar hiç gösterilmez
export async function photonAra(q: string, o: { ref?: Nk | null; koridor?: [number, number][] | null }, signal: AbortSignal): Promise<YerSonuc[] | null> {
  const kor = o.koridor && o.koridor.length ? seyrelt(o.koridor) : null
  const ref = o.ref || (kor ? { lat: kor[kor.length >> 1][0], lon: kor[kor.length >> 1][1] } : null)
  const cek = (u: string) => fetch(PHOTON + "?lang=default&" + u, { signal }).then(r => r.ok ? r.json() : null).then(j => j && Array.isArray(j.features) ? j.features : null).catch(() => null)
  const w = fold(q).split(/\s+/).filter(Boolean), kat = YER_KAT.find(k => k[0].test(w.join(" ")))
  const yalin = !!kat && !w.filter(x => !kat[0].test(x) && !/^(en|yakin|yakindaki|otobus|sehirlerarasi|uluslararasi|devlet)$/.test(x)).length
  // Arama kutusu: koridorun çevresi (0,4° pay), yoksa Türkiye
  let kutu = TR
  if (kor) {
    const la = kor.map(p => p[0]), lo = kor.map(p => p[1])
    kutu = [Math.max(TR[0], Math.min(...lo) - .4), Math.max(TR[1], Math.min(...la) - .4), Math.min(TR[2], Math.max(...lo) + .4), Math.min(TR[3], Math.max(...la) + .4)]
  }
  const bb = kutu.map(v => v.toFixed(2)).join(","), bias = ref ? `&lat=${ref.lat.toFixed(1)}&lon=${ref.lon.toFixed(1)}&location_bias_scale=0.3` : ""
  const ist = [cek(`q=${encodeURIComponent(q)}&limit=${kor ? 20 : 12}&bbox=${bb}${bias}`)]
  if (kat && yalin && (ref || kor)) {
    const yer = kor ? bb : [ref!.lon - 0.8, ref!.lat - 0.6, ref!.lon + 0.8, ref!.lat + 0.6].map(v => v.toFixed(1)).join(",")
    for (const k of kat.slice(2) as string[]) ist.push(cek(`q=${encodeURIComponent(k)}&limit=${kor ? 30 : 8}&osm_tag=${kat[1]}&bbox=${yer}`))
  } else if (kat) ist.push(cek(`q=${encodeURIComponent(q)}&limit=8&osm_tag=${kat[1]}&bbox=${bb}${bias}`))
  const [genel, ...tur] = await Promise.all(ist)
  if (!genel && !tur.some(Boolean)) return null
  const turlu = tur.flatMap(l => (l || []).map(photonYer)).filter((y): y is YerSonuc => !!y)
  if (yalin && ref && !kor) turlu.sort((a, b) => uzaklik(ref, a) - uzaklik(ref, b))
  let l: YerSonuc[] = []
  for (const y of [...turlu, ...(genel || []).map(photonYer).filter((y: YerSonuc | null): y is YerSonuc => !!y)]) {
    if (y.lat < 35.5 || y.lat > 42.5 || y.lon < 25.5 || y.lon > 45) continue
    if (l.some(z => z.ad === y.ad && uzaklik(z, y) < (y.tur === "Yol" ? 2000 : 300))) continue
    l.push(y)
  }
  // Yalnızca tür yazıldıysa (ör. havalimanı) o türden yerler önce gelir (metro hattı, cadde vb. sonra)
  if (kor) { const t = new Set(turlu.map(y => y.ad + y.lat)), o = (y: YerSonuc) => yalin && t.has(y.ad + y.lat) ? 0 : 1; l = koridoraGore(l, kor, yalin).sort((a, b) => o(a) - o(b)) }
  return l.slice(0, 8)
}

// Koridor süzgeci: yalnızca tür yazıldıysa çizgiye 75 km'den uzak olanlar çıkar (çizgi çoğu zaman duraklar arası düz hat, yolun kendisi değil); tümü yola yakınlığa göre sıralanır
export function koridoraGore<T extends Nk>(l: T[], kor: [number, number][], siki: boolean): T[] {
  const k = seyrelt(kor), u = new Map(l.map(y => [y, cizgiyeUzaklik(y, k)]))
  return l.filter(y => !siki || u.get(y)! <= 75000).sort((a, b) => u.get(a)! - u.get(b)!)
}
export const turYalin = (q: string) => { const w = fold(q).split(/\s+/).filter(Boolean), kat = YER_KAT.find(k => k[0].test(w.join(" "))); return !!kat && w.every(x => kat[0].test(x)) }
