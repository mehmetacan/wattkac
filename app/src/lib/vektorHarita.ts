// Vektör harita motoru (MapLibre GL + OpenFreeMap Liberty): hem harita hem rota planı ekranının ortak harita katmanı.
import * as maplibregl from "maplibre-gl"
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url"
import {
  Piksel,
  Sinir,
  guvenliBosluk,
  kesikli,
  konum,
  merProj,
  merUnproj,
  turkceAd,
  type CizgiAyar,
  type DaireAyar,
  type EnBoy,
  type HaritaAyar,
  type HaritaOge,
  type IkonAyar,
  type IsaretAyar,
  type KonumGirdi,
  type SigdirAyar,
  type SinirGirdi,
} from "./haritaMat"

export { KatmanGrubu, Piksel, Sinir, parcaMesafesi, sinirKutusu } from "./haritaMat"
export type { CizgiAyar, EnBoy, IkonAyar, IsaretAyar, SigdirAyar, SinirGirdi } from "./haritaMat"

const LIBERTY_STIL = "https://tiles.openfreemap.org/styles/liberty"
maplibregl.setWorkerUrl(workerUrl)
const YUKLEME_EN_COK_MS = 3500
let cizgiSayac = 0

type HaritaOlay = { latlng: EnBoy; originalEvent: Event }
type Dinleyici = (e: HaritaOlay) => void

function isaretElemani(a: IsaretAyar) {
  const el = document.createElement("div")
  el.className = a.icon.className ? `wk-m ${a.icon.className}` : "wk-m"
  el.innerHTML = a.icon.html
  if (a.title) el.title = a.title
  if (a.icon.iconSize && (a.icon.iconSize[0] || a.icon.iconSize[1])) {
    el.style.width = `${a.icon.iconSize[0]}px`
    el.style.height = `${a.icon.iconSize[1]}px`
  }
  if (a.zIndexOffset) el.style.zIndex = String(100 + a.zIndexOffset)
  if (a.interactive === false) el.style.pointerEvents = "none"
  if (a.onClick) {
    const f = a.onClick
    el.addEventListener("click", e => {
      e.stopPropagation()
      f(e)
    })
  }
  return el
}

function isaretKayma(i: IkonAyar): [number, number] | undefined {
  if (!i.iconAnchor || !i.iconSize) return undefined
  return [i.iconSize[0] / 2 - i.iconAnchor[0], i.iconSize[1] / 2 - i.iconAnchor[1]]
}

function sinirOku(b: SinirGirdi) {
  return b instanceof Sinir ? b : new Sinir(b[0][0], b[0][1], b[1][0], b[1][1])
}

/** MapLibre GL harita örneği: ilk açılış animasyonu, vektör çizgiler, HTML işaretler, kesinti yönetimi ve temiz koordinat dönüşümleri. */
export class GlHarita {
  private readonly map: maplibregl.Map
  private katmanlar = new Set<() => void>()
  private stilHazir = false
  private klavye: (e: KeyboardEvent) => void
  private hataKutu: HTMLDivElement | null = null
  private temizle: (() => void)[] = []

  constructor(el: HTMLElement, a: HaritaAyar) {
    el.classList.add("wk-harita-yukleniyor")
    this.map = new maplibregl.Map({
      container: el,
      center: [a.merkez[1], a.merkez[0]],
      zoom: a.zoom - 1,
      minZoom: (a.minZoom ?? 3) - 1,
      maxZoom: (a.maxZoom ?? 19) - 1,
      attributionControl: a.atif ? { compact: true } : false,
      ...(a.atif ? { canvasContextAttributes: { preserveDrawingBuffer: true } } : {}),
      locale: { "NavigationControl.ZoomIn": "Yaklaştır", "NavigationControl.ZoomOut": "Uzaklaştır" },
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
    })
    this.map.touchZoomRotate.disableRotation()
    this.map.scrollZoom.setWheelZoomRate(1 / 120)
    if (a.zoomDugmesi) this.map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-left")
    this.olaylariKur(el)
    this.stilYukle()
    this.klavye = (e: KeyboardEvent) => {
      const yon: Record<string, [number, number]> = {
        ArrowRight: [80, 0],
        ArrowLeft: [-80, 0],
        ArrowDown: [0, 80],
        ArrowUp: [0, -80],
      }
      const d = yon[e.key]
      if (!d || document.activeElement !== el) return
      e.preventDefault()
      this.map.panBy(d, { duration: 150 })
    }
    el.tabIndex = 0
    el.addEventListener("keydown", this.klavye)
  }

  private stilYukle() {
    this.map.setStyle(LIBERTY_STIL, {
      transformStyle: (_, s) => ({ ...s, layers: s.layers.map(turkceAd) }),
    })
  }

  private olaylariKur(el: HTMLElement) {
    const bitir = () => el.classList.remove("wk-harita-yukleniyor")
    const sure = window.setTimeout(bitir, YUKLEME_EN_COK_MS)
    const tekrarDene = () => {
      this.hataGizle()
      el.classList.add("wk-harita-yukleniyor")
      this.stilHazir = false
      this.stilYukle()
    }
    const hataGoster = (yazi: string) => this.hataYaz(el, yazi, tekrarDene)
    this.map.on("load", () => {
      clearTimeout(sure)
      bitir()
      this.hataGizle()
    })
    this.map.on("error", e => {
      clearTimeout(sure)
      bitir()
      const kod = "status" in (e.error ?? {}) ? Number((e.error as { status?: number }).status) : undefined
      if (!navigator.onLine)
        hataGoster("İnternet bağlantısı yok. Harita altlığı yüklenemedi; istasyon listesi çalışmaya devam ediyor.")
      else if (!this.stilHazir || kod === 429 || (typeof kod === "number" && kod >= 500))
        hataGoster("Harita altlığı şu an yüklenemiyor. İstasyon listesi ve filtreler çalışmaya devam ediyor.")
    })
    this.map.on("style.load", () => {
      this.stilHazir = true
      this.hataGizle()
      for (const f of this.katmanlar) f()
    })
    const tuval = this.map.getCanvas()
    const koptu = (ev: Event) => {
      ev.preventDefault()
      hataGoster("Harita grafiği geçici olarak kesildi. Yeniden bağlanmayı deneyebilirsin.")
    }
    const dondu = () => {
      this.hataGizle()
      this.map.resize()
    }
    const baglandi = () => {
      if (this.hataKutu && !this.hataKutu.hidden) tekrarDene()
    }
    tuval.addEventListener("webglcontextlost", koptu)
    tuval.addEventListener("webglcontextrestored", dondu)
    window.addEventListener("online", baglandi)
    this.temizle.push(
      () => tuval.removeEventListener("webglcontextlost", koptu),
      () => tuval.removeEventListener("webglcontextrestored", dondu),
      () => window.removeEventListener("online", baglandi),
    )
  }

  private hataYaz(el: HTMLElement, yazi: string, tekrarDene: () => void) {
    if (!this.hataKutu) {
      const d = document.createElement("div")
      d.className = "wk-harita-hata"
      d.setAttribute("role", "status")
      const p = document.createElement("span")
      const b = document.createElement("button")
      b.type = "button"
      b.textContent = "Tekrar dene"
      b.addEventListener("click", tekrarDene)
      d.append(p, b)
      el.appendChild(d)
      this.hataKutu = d
    }
    const p = this.hataKutu.querySelector("span")
    if (p) p.textContent = yazi
    this.hataKutu.hidden = false
  }

  private hataGizle() {
    if (this.hataKutu) this.hataKutu.hidden = true
  }

  getCenter(): EnBoy {
    const c = this.map.getCenter()
    return { lat: c.lat, lng: c.lng }
  }
  getZoom() {
    return this.map.getZoom() + 1
  }
  getBounds() {
    const b = this.map.getBounds()
    return new Sinir(b.getSouth(), b.getWest(), b.getNorth(), b.getEast())
  }
  getSize() {
    const el = this.map.getContainer()
    return new Piksel(el.clientWidth, el.clientHeight)
  }
  getContainer(): HTMLElement {
    return this.map.getContainer()
  }
  invalidateSize() {
    this.map.resize()
  }
  latLngToContainerPoint(k: KonumGirdi) {
    const { lat, lng } = konum(k)
    const p = this.map.project([lng, lat])
    return new Piksel(p.x, p.y)
  }
  latLngToLayerPoint(k: KonumGirdi) {
    return this.latLngToContainerPoint(k)
  }
  containerPointToLatLng([x, y]: [number, number]): EnBoy {
    const ll = this.map.unproject([x, y])
    return { lat: ll.lat, lng: ll.lng }
  }
  project(k: KonumGirdi, z = this.getZoom()) {
    return merProj(k, z)
  }
  unproject(p: Piksel, z = this.getZoom()) {
    return merUnproj(p, z)
  }
  setView(k: KonumGirdi, z: number, o?: { animate?: boolean }) {
    const { lat, lng } = konum(k)
    if (o?.animate) this.map.easeTo({ center: [lng, lat], zoom: z - 1, duration: 350 })
    else this.map.jumpTo({ center: [lng, lat], zoom: z - 1 })
  }
  fitBounds(b: SinirGirdi, o: SigdirAyar = {}) {
    const s = sinirOku(b)
    const el = this.map.getContainer()
    this.map.fitBounds(
      [
        [s.w, s.s],
        [s.e, s.n],
      ],
      {
        padding: guvenliBosluk(o, el.clientWidth, el.clientHeight),
        maxZoom: (o.maxZoom ?? 16) - 1,
        duration: o.animate ? 350 : 0,
      },
    )
  }
  on(olaylar: string, f: Dinleyici) {
    const sarmal = (e: { lngLat?: maplibregl.LngLat; originalEvent?: Event; defaultPrevented?: boolean }) => {
      // Dokunulan nokta işini gördü: aynı dokunuş "boş yere dokunuldu" sayılmaz (dinleyicilerin sırası değişebilir)
      if (e.defaultPrevented) return
      f({
        latlng: e.lngLat ? { lat: e.lngLat.lat, lng: e.lngLat.lng } : this.getCenter(),
        originalEvent: e.originalEvent ?? new Event("map"),
      })
    }
    for (const ad of olaylar.split(" ")) this.map.on(ad as "click", sarmal)
    return () => {
      for (const ad of olaylar.split(" ")) this.map.off(ad as "click", sarmal)
    }
  }
  once(olay: string, f: () => void) {
    this.map.once(olay as "zoomend", f)
  }
  isaretEkle(k: KonumGirdi, a: IsaretAyar) {
    const { lat, lng } = konum(k)
    const el = isaretElemani(a)
    const mk = new maplibregl.Marker({
      element: el,
      offset: isaretKayma(a.icon),
    })
      .setLngLat([lng, lat])
      .addTo(this.map)
    return {
      el,
      setLatLng: (y: KonumGirdi) => {
        const c = konum(y)
        mk.setLngLat([c.lng, c.lat])
      },
      getElement: () => el,
      remove: () => void mk.remove(),
    }
  }
  daireEkle(k: KonumGirdi, a: DaireAyar) {
    const boy = (a.radius + a.weight) * 2
    const stil = `width:${boy}px;height:${boy}px;border-radius:50%;background:${a.fillColor};opacity:${a.fillOpacity ?? 1};border:${a.weight}px solid ${a.color};box-sizing:border-box`
    return this.isaretEkle(k, {
      icon: {
        html: `<span class="wk-daire" style="${stil}"></span>`,
        iconSize: [boy, boy],
        iconAnchor: [boy / 2, boy / 2],
      },
      interactive: a.interactive,
      onClick: a.onClick,
    })
  }
  cizgiEkle(pts: [number, number][], a: CizgiAyar): HaritaOge {
    const id = `wk-yol-${++cizgiSayac}`
    let kaldirildi = false
    const kur = () => {
      if (kaldirildi || this.map.getSource(id)) return
      this.map.addSource(id, {
        type: "geojson",
        data: {
          type: "Feature",
          properties: {},
          geometry: {
            type: "LineString",
            coordinates: pts.map(([la, lo]) => [lo, la]),
          },
        },
      })
      const dash = a.dashArray ? kesikli(a.dashArray, a.weight) : undefined
      this.map.addLayer({
        id,
        type: "line",
        source: id,
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": a.color,
          "line-width": a.weight,
          "line-opacity": a.opacity ?? 1,
          ...(dash ? { "line-dasharray": dash } : {}),
        },
      })
    }
    this.katmanlar.add(kur)
    if (this.stilHazir || this.map.isStyleLoaded()) kur()
    return {
      remove: () => {
        kaldirildi = true
        this.katmanlar.delete(kur)
        if (this.map.getLayer(id)) this.map.removeLayer(id)
        if (this.map.getSource(id)) this.map.removeSource(id)
      },
    }
  }
  noktalarEkle(liste: { id: string; lat: number; lon: number }[], sec: (id: string) => void): HaritaOge {
    const id = `wk-nok-${++cizgiSayac}`
    let kaldirildi = false
    const tik = (e: maplibregl.MapLayerMouseEvent) => {
      const kimlik = e.features?.[0]?.properties?.id
      if (typeof kimlik === "string") {
        e.preventDefault()
        sec(kimlik)
      }
    }
    const kur = () => {
      if (kaldirildi || this.map.getSource(id)) return
      this.map.addSource(id, {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: liste.map(s => ({
            type: "Feature",
            properties: { id: s.id },
            geometry: { type: "Point", coordinates: [s.lon, s.lat] },
          })),
        },
      })
      this.map.addLayer({
        id,
        type: "circle",
        source: id,
        paint: {
          "circle-radius": 4,
          "circle-color": "#16A34A",
          "circle-stroke-color": "#fff",
          "circle-stroke-width": 1.2,
        },
      })
    }
    // Stil yeniden yüklenince katman yeniden kurulur, dinleyici bir kez kalır
    this.map.on("click", id, tik)
    this.katmanlar.add(kur)
    if (this.stilHazir || this.map.isStyleLoaded()) kur()
    return {
      remove: () => {
        kaldirildi = true
        this.katmanlar.delete(kur)
        this.map.off("click", id, tik)
        if (this.map.getLayer(id)) this.map.removeLayer(id)
        if (this.map.getSource(id)) this.map.removeSource(id)
      },
    }
  }
  acilirAc(k: KonumGirdi, el: HTMLElement, kapat: () => void): HaritaOge {
    const { lat, lng } = konum(k)
    const p = new maplibregl.Popup({ closeOnClick: false, maxWidth: "none" })
      .setLngLat([lng, lat])
      .setDOMContent(el)
      .addTo(this.map)
    p.on("close", kapat)
    return { remove: () => p.remove() }
  }
  remove() {
    for (const f of this.temizle.splice(0)) f()
    this.katmanlar.clear()
    this.hataKutu?.remove()
    this.hataKutu = null
    this.map.getContainer().removeEventListener("keydown", this.klavye)
    this.map.remove()
  }
}

/** Haritanın sayfalara açık yüzü: motorlu hâli GlHarita, motor başlamayınca Haritasiz (haritasiz.ts). */
export type VektorHarita = Pick<GlHarita, keyof GlHarita>
export type HaritaIsareti = ReturnType<VektorHarita["isaretEkle"]>
