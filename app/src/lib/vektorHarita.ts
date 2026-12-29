// Vektör harita motoru (MapLibre GL + OpenFreeMap Liberty): hem harita hem rota planı ekranının ortak harita katmanı.
import * as maplibregl from "maplibre-gl"
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url"
import {
  Piksel,
  Sinir,
  konum,
  merProj,
  merUnproj,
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

function padHesap(o: SigdirAyar) {
  const [px, py] = o.padding ?? [20, 20]
  const [left = px, top = py] = o.paddingTopLeft ?? []
  const [right = px, bottom = py] = o.paddingBottomRight ?? []
  return { top, left, bottom, right }
}

function sinirOku(b: SinirGirdi) {
  return b instanceof Sinir ? b : new Sinir(b[0][0], b[0][1], b[1][0], b[1][1])
}

/** MapLibre GL harita örneği: ilk açılış animasyonu, vektör çizgiler, HTML işaretler ve temiz koordinat dönüşümleri. */
export class VektorHarita {
  readonly map: maplibregl.Map
  private bekleyen: (() => void)[] = []
  private stilHazir = false
  private klavye: (e: KeyboardEvent) => void

  constructor(el: HTMLElement, a: HaritaAyar) {
    el.classList.add("wk-harita-yukleniyor")
    this.map = new maplibregl.Map({
      container: el,
      style: LIBERTY_STIL,
      center: [a.merkez[1], a.merkez[0]],
      zoom: a.zoom - 1,
      minZoom: (a.minZoom ?? 6) - 1,
      maxZoom: (a.maxZoom ?? 19) - 1,
      attributionControl: a.atif ? { compact: true } : false,
      ...(a.atif ? { canvasContextAttributes: { preserveDrawingBuffer: true } } : {}),
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
    })
    this.map.touchZoomRotate.disableRotation()
    this.map.scrollZoom.setWheelZoomRate(1 / 120)
    if (a.zoomDugmesi) this.map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-left")
    const yuklemeBitir = () => el.classList.remove("wk-harita-yukleniyor")
    const sure = window.setTimeout(yuklemeBitir, YUKLEME_EN_COK_MS)
    this.map.once("load", () => {
      clearTimeout(sure)
      yuklemeBitir()
    })
    this.map.on("error", () => {
      clearTimeout(sure)
      yuklemeBitir()
    })
    this.map.on("style.load", () => {
      this.stilHazir = true
      for (const f of this.bekleyen.splice(0)) f()
    })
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
    this.map.fitBounds(
      [
        [s.w, s.s],
        [s.e, s.n],
      ],
      { padding: padHesap(o), maxZoom: (o.maxZoom ?? 16) - 1, duration: o.animate ? 350 : 0 },
    )
  }
  on(olaylar: string, f: Dinleyici) {
    const sarmal = (e: { lngLat?: maplibregl.LngLat; originalEvent?: Event }) =>
      f({
        latlng: e.lngLat ? { lat: e.lngLat.lat, lng: e.lngLat.lng } : this.getCenter(),
        originalEvent: e.originalEvent ?? new Event("map"),
      })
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
    const mk = new maplibregl.Marker({ element: el, offset: isaretKayma(a.icon) }).setLngLat([lng, lat]).addTo(this.map)
    return {
      el,
      setLatLng: (y: KonumGirdi) => {
        const c = konum(y)
        mk.setLngLat([c.lng, c.lat])
      },
      getElement: () => el,
      remove: () => mk.remove(),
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
          geometry: { type: "LineString", coordinates: pts.map(([la, lo]) => [lo, la]) },
        },
      })
      const dash = a.dashArray ? a.dashArray.split(/\s+/).map(Number) : undefined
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
    if (this.stilHazir || this.map.isStyleLoaded()) kur()
    else this.bekleyen.push(kur)
    return {
      remove: () => {
        kaldirildi = true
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
        e.originalEvent.stopPropagation()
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
      this.map.on("click", id, tik)
    }
    if (this.stilHazir || this.map.isStyleLoaded()) kur()
    else this.bekleyen.push(kur)
    return {
      remove: () => {
        kaldirildi = true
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
    this.map.getContainer().removeEventListener("keydown", this.klavye)
    this.map.remove()
  }
}

export type HaritaIsareti = ReturnType<VektorHarita["isaretEkle"]>
