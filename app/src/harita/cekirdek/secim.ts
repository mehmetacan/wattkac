// İstasyon seçimi, işaret grubu ve listeye dönüş.
import type { EnBoy } from "@/lib/vektorHarita"
import { an } from "@/lib/olay"
import { mesafe } from "@/lib/konum"
import { pretty } from "@/lib/metin"
import { E, M, PAGE, altPanel, degisti, genis, listeBasi, panelSirasi, sheetDurum } from "./depo"
import { prep } from "./hesap"
import { isaretGruplari, isaretTiklamasi, renderMarkers, type Grup } from "./isaret"
import { listeHazirla } from "./liste"
import { YAN_PANEL } from "./suzme"
import type { Durum, HIst } from "./tipler"

/**
 * Listeye dönüş için istasyon açılmadan önceki harita görünümü, alt pencere konumu, liste kaydırması ve satır sayısı.
 * Geri dönünce harita oraya döner, böylece aynı liste gelir.
 */
type Onceki = { c: EnBoy; z: number; s: Durum; y: number; shown: number }
let ONCEKI: Onceki | null = null
/** Harita eski görünüme dönerken (hareket bitince) geri yüklenecek liste konumu. */
let GERI: { y: number; shown: number } | null = null
function geriAl() {
  const g = GERI
  GERI = null
  return g
}
/** Alt pencere kapatılınca ya da haritaya dokununca harita yerinde kalır. */
function onceKiUnut() {
  ONCEKI = null
}

const kaydir = (y: number) =>
  requestAnimationFrame(() => {
    if (E.shb && !M.sel) E.shb.scrollTop = y
  })

function oncekineDon() {
  const o = ONCEKI
  ONCEKI = null
  if (!o || !M.map) return
  sheetDurum(o.s)
  const c = M.map.getCenter()
  const ayni = M.map.getZoom() === o.z && Math.abs(c.lat - o.c.lat) < 1e-7 && Math.abs(c.lng - o.c.lng) < 1e-7
  if (ayni) {
    M.shown = Math.max(M.shown, o.shown)
    kaydir(o.y)
    return
  }
  GERI = { y: o.y, shown: o.shown }
  M.map.setView(o.c, o.z, { animate: true })
}

const ODAK_ILK_MS = 650
const ODAK_SONRA_MS = 350
/**
 * Seçilen istasyona yaklaşılır (adı tek başına görünene kadar, en çok 18. düzey) ve açık pencerenin
 * örtmediği alanın ortasına getirilir.
 */
function focusStation(s: HIst, z = Math.max(M.map?.getZoom() ?? 15, 15), deneme = 0) {
  const map = M.map
  if (!map) return
  const w = genis()
  const hedef = map.unproject(map.project([s.lat, s.lon], z).add([w ? -YAN_PANEL / 2 : 0, altPanel(1) / 2]), z)
  map.setView(hedef, z, { animate: deneme === 0 })
  setTimeout(
    () => {
      if (M.sel !== s.id) return
      const g = isaretGruplari().find(x => x.items.some(i => i.id === s.id))
      if (g && g.items.length > 1 && z < 18 && deneme < 4) focusStation(s, z + 1, deneme + 1)
    },
    deneme === 0 ? ODAK_ILK_MS : ODAK_SONRA_MS,
  )
}

/** Detay açılmadan önceki harita ve liste durumu; detay kapanınca buna dönülür. */
function oncekiniSakla() {
  if (M.sel || !M.map) return
  ONCEKI = { c: M.map.getCenter(), z: M.map.getZoom(), s: M.s, y: E.shb?.scrollTop || 0, shown: M.shown }
}

/** İstasyonun detayını açar; pan ise haritayı istasyona getirir. */
export function selectStation(id: string, pan = true) {
  oncekiniSakla()
  listeBasi()
  M.sel = id
  const s = M.byId.get(id)
  if (M.group && !M.group.includes(id)) M.group = null
  if (!s) return
  // Detay hep yarım açılır (haritada istasyon görünsün); geri dönünce liste önceki konumuna gelir
  if (M.s !== "half") sheetDurum("half")
  prep(s)
  M.hesap++
  renderMarkers()
  degisti()
  an("istasyon", pretty(s.brand) || "markasız")
  if (pan) focusStation(s)
}

export function detayKapat() {
  M.sel = null
  oncekineDon()
  renderMarkers()
  degisti()
}
function grupKapat() {
  M.group = null
  sheetDurum("full")
  listeHazirla()
}

/** Tutamağa dokunmak: detayı ya da grubu kapatır, yoksa alt pencereyi bir sonraki konuma geçirir. */
export function tutamakTik() {
  if (M.sel) return detayKapat()
  if (M.group) return grupKapat()
  const sira = panelSirasi()
  sheetDurum(sira[(sira.indexOf(M.s) + 1) % sira.length])
  listeHazirla()
}

/** Alt pencere sürüklenip bırakıldı: tutamağa inince seçim ve grup kapanır. */
export function sheetBirak(s: Durum) {
  if (s === "peek" && (M.sel || M.group)) {
    M.sel = null
    M.group = null
    onceKiUnut()
    sheetDurum(s)
    renderMarkers()
    listeHazirla()
    return
  }
  sheetDurum(s)
}

/** Haritaya dokunmak açık pencereyi tutamağa indirir. */
export function haritaTik() {
  ONCEKI = null
  if (M.s === "peek") return
  M.sel = null
  M.group = null
  sheetDurum("peek")
  renderMarkers()
}

const YAKIN_GRUP_M = 120
/** İşaret grubu: istasyonlar çok yakınsa listede gösterilir, değilse o bölgeye yaklaşılır. */
function openGroup(g: Grup) {
  const map = M.map
  if (!map) return
  const yayilim = Math.max(...g.items.map(s => mesafe(g.items[0], s)))
  if (yayilim < YAKIN_GRUP_M || map.getZoom() >= 17) {
    M.sel = null
    M.group = g.items.map(s => s.id)
    sheetDurum("half")
    listeHazirla()
    return
  }
  const la = g.items.map(s => s.lat)
  const lo = g.items.map(s => s.lon)
  map.fitBounds(
    [
      [Math.min(...la), Math.min(...lo)],
      [Math.max(...la), Math.max(...lo)],
    ],
    { padding: [60, 60], maxZoom: 18 },
  )
}

isaretTiklamasi(g => (g.items.length === 1 ? selectStation(g.items[0].id, false) : openGroup(g)))

/** Harita hareketi bitince listeyi başa ya da (geri dönüşte) önceki konuma alır. */
export function hareketBitti(yenile: () => void) {
  const g = geriAl()
  M.shown = g ? g.shown : PAGE
  yenile()
  if (g) kaydir(g.y)
}
