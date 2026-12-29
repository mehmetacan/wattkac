// Harita matematiği ve ortak türler: Web Mercator izdüşümü, piksel, sınır kutusu ve katman grubu.

export type EnBoy = { lat: number; lng: number }
export type KonumGirdi = [number, number] | EnBoy
export type SinirGirdi = [[number, number], [number, number]] | Sinir

/** İki boyutlu piksel noktası (kümeleme, kamera kaydırması ve çizgi mesafesi). */
export class Piksel {
  x: number
  y: number
  constructor(x: number, y: number) {
    this.x = x
    this.y = y
  }
  add([dx, dy]: [number, number]) {
    return new Piksel(this.x + dx, this.y + dy)
  }
}

/** İki nokta arasındaki doğru parçasına olan en kısa piksel uzaklığı. */
export function parcaMesafesi(p: Piksel, a: Piksel, b: Piksel) {
  let dx = b.x - a.x
  let dy = b.y - a.y
  const kare = dx * dx + dy * dy
  let t = kare ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / kare : 0
  t = Math.max(0, Math.min(1, t))
  dx = p.x - (a.x + t * dx)
  dy = p.y - (a.y + t * dy)
  return Math.hypot(dx, dy)
}

/** Coğrafi sınır kutusu (güney, batı, kuzey, doğu). */
export class Sinir {
  s: number
  w: number
  n: number
  e: number
  constructor(s: number, w: number, n: number, e: number) {
    this.s = s
    this.w = w
    this.n = n
    this.e = e
  }
  contains(k: KonumGirdi) {
    const { lat, lng } = konum(k)
    return lat >= this.s && lat <= this.n && lng >= this.w && lng <= this.e
  }
  pad(oran: number) {
    const dLa = (this.n - this.s) * oran
    const dLo = (this.e - this.w) * oran
    return new Sinir(this.s - dLa, this.w - dLo, this.n + dLa, this.e + dLo)
  }
  equals(b: Sinir) {
    return (
      Math.abs(this.s - b.s) < 1e-6 &&
      Math.abs(this.w - b.w) < 1e-6 &&
      Math.abs(this.n - b.n) < 1e-6 &&
      Math.abs(this.e - b.e) < 1e-6
    )
  }
}

/** Nokta listesinden sınır kutusu. */
export function sinirKutusu(noktalar: [number, number][]): Sinir {
  let s = Infinity
  let w = Infinity
  let n = -Infinity
  let e = -Infinity
  for (const [la, lo] of noktalar) {
    if (la < s) s = la
    if (la > n) n = la
    if (lo < w) w = lo
    if (lo > e) e = lo
  }
  return new Sinir(s, w, n, e)
}

export function konum(k: KonumGirdi): EnBoy {
  return Array.isArray(k) ? { lat: k[0], lng: k[1] } : k
}

const ENLEM_SINIR = 85.05112878
/** Web Mercator (EPSG:3857) dünya pikseli: 256 * 2^z ölçeği (kümeleme ve kamera hesabı). */
export function merProj(k: KonumGirdi, z: number) {
  const { lat, lng } = konum(k)
  const olcek = 256 * 2 ** z
  const x = ((lng + 180) / 360) * olcek
  const rad = (Math.max(-ENLEM_SINIR, Math.min(ENLEM_SINIR, lat)) * Math.PI) / 180
  const y = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * olcek
  return new Piksel(x, y)
}

export function merUnproj(p: Piksel, z: number): EnBoy {
  const olcek = 256 * 2 ** z
  const lng = (p.x / olcek) * 360 - 180
  const n = Math.PI - (2 * Math.PI * p.y) / olcek
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)))
  return { lat, lng }
}

export type IkonAyar = {
  className?: string
  html: string
  iconSize?: [number, number]
  iconAnchor?: [number, number]
}

export type IsaretAyar = {
  icon: IkonAyar
  title?: string
  zIndexOffset?: number
  interactive?: boolean
  onClick?: (e: MouseEvent) => void
}

export type CizgiAyar = {
  color: string
  weight: number
  opacity?: number
  dashArray?: string
}

export type DaireAyar = {
  radius: number
  color: string
  weight: number
  fillColor: string
  fillOpacity?: number
  interactive?: boolean
  onClick?: (e: MouseEvent) => void
}

export type HaritaOge = { remove: () => void }

/** Bir grup harita öğesini (işaret, çizgi, daire) tek seferde temizlemek için. */
export class KatmanGrubu implements HaritaOge {
  private ogeler = new Set<HaritaOge>()
  add<T extends HaritaOge>(o: T) {
    this.ogeler.add(o)
    return o
  }
  removeItem(o: HaritaOge) {
    o.remove()
    this.ogeler.delete(o)
  }
  clear() {
    for (const o of this.ogeler) o.remove()
    this.ogeler.clear()
  }
  remove() {
    this.clear()
  }
}

export type SigdirAyar = {
  padding?: [number, number]
  paddingTopLeft?: [number, number]
  paddingBottomRight?: [number, number]
  maxZoom?: number
  animate?: boolean
}

export type HaritaAyar = {
  merkez: [number, number]
  zoom: number
  minZoom?: number
  maxZoom?: number
  zoomDugmesi?: boolean
  atif?: boolean
}

export type KenarBosluk = {
  top: number
  left: number
  bottom: number
  right: number
}

/** Kesikli çizgi: ekran pikseliyle verilen desen, MapLibre'nin beklediği çizgi kalınlığı birimine çevrilir. */
export const kesikli = (desen: string, kalinlik: number) => desen.split(/\s+/).map(n => Number(n) / kalinlik)

type Katman = { id: string; layout?: object }
/** Hazır stil yer adlarını önce İngilizce yazar: Türkçe adı, yoksa Latin harfli ve yerel adı yazılır. Yol numaraları değişmez. */
export function turkceAd<T extends Katman>(k: T): T {
  if (!k.layout || !("text-field" in k.layout) || !JSON.stringify(k.layout["text-field"]).includes("name")) return k
  const ad = ["coalesce", ["get", "name:tr"], ["get", "name:latin"], ["get", "name"]]
  return { ...k, layout: { ...k.layout, "text-field": ad } }
}

const kirp = (a: number, b: number, boy: number): [number, number] => {
  if (boy <= 0 || a + b <= boy * 0.8) return [a, b]
  const k = (boy * 0.8) / (a + b)
  return [Math.floor(a * k), Math.floor(b * k)]
}

/** Sığdırma boşluklarını kapsayıcı boyutuna göre güvenli aralıkta tutar (küçük/yatay ekranlarda taşmayı önler). */
export function guvenliBosluk(o: SigdirAyar, w: number, h: number): KenarBosluk {
  const [px, py] = o.padding ?? [20, 20]
  const [l0 = px, t0 = py] = o.paddingTopLeft ?? []
  const [r0 = px, b0 = py] = o.paddingBottomRight ?? []
  const [left, right] = kirp(l0, r0, w)
  const [top, bottom] = kirp(t0, b0, h)
  return { top, left, bottom, right }
}

/** Sınır kutusunu verilen ekran ve kenar boşluklarına sığdıran en büyük 256-px Web Mercator zoom düzeyi. */
export function sinirZoom(s: Sinir, [w, h]: [number, number], pad: KenarBosluk, maxZoom = 16): number {
  const gw = Math.max(1, w - pad.left - pad.right)
  const gh = Math.max(1, h - pad.top - pad.bottom)
  const sw = merProj([s.s, s.w], 0)
  const ne = merProj([s.n, s.e], 0)
  const dx = Math.abs(ne.x - sw.x)
  const dy = Math.abs(sw.y - ne.y)
  const zx = dx > 0 ? Math.log2(gw / dx) : maxZoom
  const zy = dy > 0 ? Math.log2(gh / dy) : maxZoom
  return Math.min(maxZoom, zx, zy)
}
