// Coğrafi hesaplar: iki nokta arası mesafe ve bir noktanın çoklu çizgi (rota) üzerindeki izdüşümü.

export type Nokta = { lat: number; lon: number }
/** Rota çizgisi: [enlem, boylam] noktaları. */
export type Cizgi = [number, number][]

const DUNYA_YARICAP_M = 6_371_000
const ENLEM_DERECE_M = 111_320
const radyan = (derece: number) => (derece * Math.PI) / 180

/** İki nokta arasındaki büyük daire mesafesi (haversine), metre. */
export function mesafe(a: Nokta, b: Nokta): number {
  const dLat = radyan(b.lat - a.lat)
  const dLon = radyan(b.lon - a.lon)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(radyan(a.lat)) * Math.cos(radyan(b.lat)) * Math.sin(dLon / 2) ** 2
  return 2 * DUNYA_YARICAP_M * Math.asin(Math.sqrt(h))
}

/** Çizginin her noktasına kadar biriken uzunluk (metre); ilk eleman 0. */
export function birikimliUzunluk(p: Cizgi): number[] {
  const kum = [0]
  for (let i = 1; i < p.length; i++)
    kum.push(kum[i - 1] + mesafe({ lat: p[i - 1][0], lon: p[i - 1][1] }, { lat: p[i][0], lon: p[i][1] }))
  return kum
}

/** Bir izdüşüm sonucu: [çizgi boyunca baştan metre, çizgiye dik uzaklık metre]. */
export type Izdusum = [number, number]

/**
 * Noktanın verilen parçalar (i → i+1) üzerindeki en yakın izdüşümü. Yerel düzlem yaklaşımı kullanılır
 * (birkaç km içinde hata ihmal edilir). Parça verilmezse bütün çizgi taranır.
 */
export function izdusum(p: Cizgi, kum: number[], n: Nokta, parcalar?: Iterable<number>): Izdusum {
  const kx = Math.cos(radyan(n.lat)) * ENLEM_DERECE_M
  let enUzak = Infinity
  let enBoy = 0
  for (const i of parcalar ?? p.keys()) {
    if (i >= p.length - 1) continue
    const [a1, o1] = p[i]
    const [a2, o2] = p[i + 1]
    const x1 = (o1 - n.lon) * kx
    const y1 = (a1 - n.lat) * ENLEM_DERECE_M
    const dx = (o2 - o1) * kx
    const dy = (a2 - a1) * ENLEM_DERECE_M
    const uzunluk2 = dx * dx + dy * dy
    const t = uzunluk2 ? Math.min(1, Math.max(0, -(x1 * dx + y1 * dy) / uzunluk2)) : 0
    const uzak = Math.hypot(x1 + t * dx, y1 + t * dy)
    if (uzak < enUzak) {
      enUzak = uzak
      enBoy = kum[i] + t * (kum[i + 1] - kum[i])
    }
  }
  return [enBoy, enUzak]
}

const HUCRE_DERECE = 0.1
const HUCRE_PAY_DERECE = 0.13
const hucreAnahtar = (lat: number, lon: number) => `${Math.floor(lat / HUCRE_DERECE)}:${Math.floor(lon / HUCRE_DERECE)}`

/**
 * Çizginin geçtiği 0,1° ızgara hücrelerinden parça listesine dizin. Bir noktanın yalnızca kendi hücresindeki
 * parçalarla ölçülmesini sağlar; hücreler yaklaşık 14 km pay ile işaretlenir.
 */
export function hucreDizini(p: Cizgi): Map<string, number[]> {
  const dizin = new Map<string, number[]>()
  for (let i = 0; i < p.length - 1; i++) {
    const [a1, o1] = p[i]
    const [a2, o2] = p[i + 1]
    const iBas = Math.floor((Math.min(a1, a2) - HUCRE_PAY_DERECE) / HUCRE_DERECE)
    const iSon = Math.floor((Math.max(a1, a2) + HUCRE_PAY_DERECE) / HUCRE_DERECE)
    const jBas = Math.floor((Math.min(o1, o2) - HUCRE_PAY_DERECE) / HUCRE_DERECE)
    const jSon = Math.floor((Math.max(o1, o2) + HUCRE_PAY_DERECE) / HUCRE_DERECE)
    for (let ci = iBas; ci <= iSon; ci++)
      for (let cj = jBas; cj <= jSon; cj++) {
        const k = `${ci}:${cj}`
        const l = dizin.get(k)
        if (l) l.push(i)
        else dizin.set(k, [i])
      }
  }
  return dizin
}

/** Noktalardan, çizgiye en çok `sinir` metre uzaktakilerin izdüşümleri (kimlik → izdüşüm). */
export function cizgiyeYakinlar<T extends Nokta & { id: string }>(
  p: Cizgi,
  kum: number[],
  noktalar: Iterable<T>,
  sinir: number,
) {
  const dizin = hucreDizini(p)
  const sonuc = new Map<string, Izdusum>()
  for (const n of noktalar) {
    const parcalar = dizin.get(hucreAnahtar(n.lat, n.lon))
    if (!parcalar) continue
    const iz = izdusum(p, kum, n, parcalar)
    if (iz[1] <= sinir) sonuc.set(n.id, iz)
  }
  return sonuc
}

/** Pusula yönü (derece, kuzeyden saat yönünde) a → b. */
export const yon = (a1: number, o1: number, a2: number, o2: number) =>
  ((Math.atan2((o2 - o1) * Math.cos(radyan(a1)), a2 - a1) * 180) / Math.PI + 360) % 360

/** Çizgi boyunca `m` metredeki nokta ve o noktadaki gidiş yönü: [enlem, boylam, yön]. */
export function cizgiNoktasi(p: Cizgi, kum: number[], m: number): [number, number, number] {
  const boy = Math.max(0, Math.min(m, kum[kum.length - 1]))
  let lo = 0
  let hi = kum.length - 1
  while (hi - lo > 1) {
    const orta = (lo + hi) >> 1
    if (kum[orta] <= boy) lo = orta
    else hi = orta
  }
  const [a1, o1] = p[lo]
  const [a2, o2] = p[hi]
  const t = kum[hi] > kum[lo] ? (boy - kum[lo]) / (kum[hi] - kum[lo]) : 0
  return [a1 + t * (a2 - a1), o1 + t * (o2 - o1), Math.round(yon(a1, o1, a2, o2))]
}
