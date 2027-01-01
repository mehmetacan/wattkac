// Harita motoru başlayamayınca (WebGL2 yok ya da kapalı) sayfa boş kalmaz: aynı arayüzün çizim yapmayan hâli kullanılır;
// istasyon listesi, filtreler, asistan ve rota planı çalışmaya devam eder.
import {
  Piksel,
  Sinir,
  guvenliBosluk,
  konum,
  merProj,
  merUnproj,
  sinirKutusu,
  sinirZoom,
  type EnBoy,
  type HaritaAyar,
  type HaritaOge,
  type KonumGirdi,
  type SigdirAyar,
  type SinirGirdi,
} from "./haritaMat"
import { GlHarita, type VektorHarita } from "./vektorHarita"

const ILETI = "Bu cihazda harita çizilemiyor. İstasyon listesi, filtreler ve rota planı çalışmaya devam ediyor."
const bosOge = (): HaritaOge => ({ remove: () => undefined })

function bosIsaret() {
  const el = document.createElement("div")
  return { el, setLatLng: () => undefined, getElement: () => el, remove: () => undefined }
}

function iletiYaz(el: HTMLElement) {
  const d = document.createElement("div")
  d.className = "wk-harita-hata"
  d.setAttribute("role", "status")
  d.textContent = ILETI
  el.replaceChildren(d)
}

/** Görünümü (merkez, yakınlık) tutar ve hareket olaylarını verir; hiçbir şey çizmez. */
class Haritasiz implements VektorHarita {
  private olay = new EventTarget()
  private el: HTMLElement
  private merkez: EnBoy
  private z: number

  constructor(el: HTMLElement, a: HaritaAyar) {
    this.el = el
    this.merkez = konum(a.merkez)
    this.z = a.zoom
    el.classList.remove("wk-harita-yukleniyor")
    iletiYaz(el)
  }

  getCenter() {
    return this.merkez
  }
  getZoom() {
    return this.z
  }
  getSize() {
    return new Piksel(this.el.clientWidth, this.el.clientHeight)
  }
  getBounds() {
    const { x, y } = this.getSize()
    const a = this.containerPointToLatLng([0, y])
    const b = this.containerPointToLatLng([x, 0])
    return new Sinir(a.lat, a.lng, b.lat, b.lng)
  }
  getContainer() {
    return this.el
  }
  invalidateSize() {
    return undefined
  }
  project(k: KonumGirdi, z = this.z) {
    return merProj(k, z)
  }
  unproject(p: Piksel, z = this.z) {
    return merUnproj(p, z)
  }
  latLngToContainerPoint(k: KonumGirdi) {
    const { x, y } = this.getSize()
    const m = this.project(this.merkez)
    return this.project(k).add([x / 2 - m.x, y / 2 - m.y])
  }
  latLngToLayerPoint(k: KonumGirdi) {
    return this.latLngToContainerPoint(k)
  }
  containerPointToLatLng([px, py]: [number, number]) {
    const { x, y } = this.getSize()
    return this.unproject(this.project(this.merkez).add([px - x / 2, py - y / 2]))
  }
  setView(k: KonumGirdi, z: number, o?: { animate?: boolean }) {
    this.merkez = { ...konum(k) }
    this.z = z
    const bitti = () => {
      for (const ad of ["zoomend", "moveend"]) this.olay.dispatchEvent(new Event(ad))
    }
    // Motordaki gibi: canlandırmalı geçiş sonra, canlandırmasız geçiş hemen biter
    if (o?.animate) setTimeout(bitti, 0)
    else bitti()
  }
  fitBounds(b: SinirGirdi, o: SigdirAyar = {}) {
    const s = b instanceof Sinir ? b : sinirKutusu(b)
    const { x, y } = this.getSize()
    const z = sinirZoom(s, [x, y], guvenliBosluk(o, x, y), o.maxZoom)
    this.setView([(s.s + s.n) / 2, (s.w + s.e) / 2], z, o)
  }
  on(olaylar: string, f: (e: { latlng: EnBoy; originalEvent: Event }) => void) {
    const c = new AbortController()
    const sarmal = (e: Event) => f({ latlng: this.merkez, originalEvent: e })
    for (const ad of olaylar.split(" ")) this.olay.addEventListener(ad, sarmal, { signal: c.signal })
    return () => c.abort()
  }
  once(ad: string, f: () => void) {
    this.olay.addEventListener(ad, f, { once: true })
  }
  isaretEkle() {
    return bosIsaret()
  }
  daireEkle() {
    return bosIsaret()
  }
  cizgiEkle() {
    return bosOge()
  }
  noktalarEkle() {
    return bosOge()
  }
  acilirAc() {
    return bosOge()
  }
  remove() {
    this.olay = new EventTarget()
    this.el.replaceChildren()
  }
}

/** Haritayı açar; motor bu cihazda başlayamıyorsa çizimsiz hâline düşer. */
export function haritaOlustur(el: HTMLElement, a: HaritaAyar): VektorHarita {
  try {
    return new GlHarita(el, a)
  } catch {
    return new Haritasiz(el, a)
  }
}
