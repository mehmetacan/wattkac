// Haritadaki istasyon işaretleri: ekrandaki istasyonlar yakınlık düzeyine göre gruplanır, değişmeyen işaretlere dokunulmaz.
import { adet } from "@/lib/bicim"
import { brandStyle, shortName } from "@/lib/marka"
import { esc, pretty, siniflar } from "@/lib/metin"
import type { HaritaIsareti, KatmanGrubu, Piksel, VektorHarita } from "@/lib/vektorHarita"
import { saatli } from "@/motor/kampanya"
import { E, M } from "./depo"
import { campKinds } from "./hesap"
import type { HIst } from "./tipler"

export type Grup = {
  x: number
  y: number
  items: HIst[]
  lat: number
  lon: number
}

/** Yakınlık düzeyine göre gruplama yarıçapı, piksel. */
function yaricap(z: number) {
  if (z >= 15) return 20
  return z >= 12 ? 28 : 38
}
const EKRAN_PAYI = 60

function merkez(g: Grup) {
  if (g.items.length === 1) return { lat: g.items[0].lat, lon: g.items[0].lon }
  let la = 0
  let lo = 0
  for (const s of g.items) {
    la += s.lat
    lo += s.lon
  }
  return { lat: la / g.items.length, lon: lo / g.items.length }
}

/** İzdüşüm pikselinde (kaydırmayla değişmez) birbirine yakın istasyonlar tek grup olur. */
function gruplar(liste: [HIst, Piksel][], z: number) {
  const R = yaricap(z)
  const izgara = new Map<string, Grup[]>()
  const out: Grup[] = []
  const bul = (p: Piksel, cx: number, cy: number) => {
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const g of izgara.get(`${cx + i}:${cy + j}`) || [])
          if (Math.abs(g.x - p.x) < R && Math.abs(g.y - p.y) < R) return g
    return null
  }
  for (const [s, p] of liste) {
    const cx = Math.floor(p.x / R)
    const cy = Math.floor(p.y / R)
    let g = bul(p, cx, cy)
    if (!g) {
      g = { x: p.x, y: p.y, items: [], lat: 0, lon: 0 }
      const k = `${cx}:${cy}`
      const l = izgara.get(k)
      if (l) l.push(g)
      else izgara.set(k, [g])
      out.push(g)
    }
    g.items.push(s)
  }
  for (const g of out) Object.assign(g, merkez(g))
  return out
}

const PC_SAAT = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>`
const PC_UYG = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/></svg>`
const PC_KART = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19"/></svg>`

type Turler = ReturnType<typeof campKinds>

const ipucu = (s: HIst, k: Turler) =>
  esc(pretty(s.brand) || s.name) +
  (k.ag.length || k.uy.length ? " · uygulama kampanyası" : "") +
  (k.bk.length ? " · kart kampanyası" : "")

/** Kampanya simgeleri: ağın kendi indirimi (saatliyse saat), kart, uygulama. */
const rozetler = (k: Turler) =>
  [
    k.ag.length ? `<i class="pc ag">${k.ag.some(saatli) ? PC_SAAT : PC_UYG}</i>` : "",
    k.bk.length ? `<i class="pc bk">${PC_KART}</i>` : "",
    k.uy.length && !k.ag.length ? `<i class="pc uy">${PC_UYG}</i>` : "",
  ].join("")

function tekHtml(s: HIst, sec: boolean) {
  const st = brandStyle(s)
  const k = campKinds(s)
  const cls = siniflar("pinb", k.ag.length > 0 && "own", sec && "sel", s.pasif && "pasif", !st && "unk")
  const stil = st ? `style="--bg-b:${st[0]};--fg-b:${st[1]}"` : ""
  const ad = st ? esc(shortName(s.brand)) : ""
  return `<div class="mkw"><div class="${cls}" ${stil} title="${ipucu(s, k)}"><span class="lb">${ad}</span>${rozetler(k)}</div></div>`
}
function grupHtml(g: Grup, sec: boolean) {
  const renk = [...new Set(g.items.map(s => (brandStyle(s) || ["#9CA3AF"])[0]))].slice(0, 4)
  const sw = renk.map(c => `<i style="background:${c}"></i>`).join("")
  const n = g.items.length > 999 ? "999+" : g.items.length
  return `<div class="mkw"><div class="mk grp ${sec ? "sel" : ""} ${g.items.length > 99 ? "big" : ""}" title="${adet(g.items.length)} istasyon">${n}<span class="sw">${sw}</span></div></div>`
}

type Isaret = { mk: HaritaIsareti; g: Grup }
/** Çizili işaretler: anahtar = gruptaki istasyonlar ve seçili olup olmadığı. */
const cizili = new Map<string, Isaret>()
export const isaretGruplari = () => [...cizili.values()].map(x => x.g)

let tikla: (g: Grup) => void = () => undefined
/** İşarete dokununca çağrılacak işlev (seçim modülü kurar). */
export const isaretTiklamasi = (f: (g: Grup) => void) => {
  tikla = f
}

/** Ekranda (kenar payıyla) görünen istasyonlar ve izdüşüm pikselleri. */
function ekrandakiler(map: VektorHarita, el: HTMLElement, z: number) {
  const w = el.clientWidth + EKRAN_PAYI
  const h = el.clientHeight + EKRAN_PAYI
  const out: [HIst, Piksel][] = []
  const acik = M.byId.get(M.sel ?? "")
  for (const s of acik && !M.filtered.includes(acik) ? [...M.filtered, acik] : M.filtered) {
    const p = map.latLngToContainerPoint([s.lat, s.lon])
    if (p.x > -EKRAN_PAYI && p.y > -EKRAN_PAYI && p.x < w && p.y < h) out.push([s, map.project([s.lat, s.lon], z)])
  }
  return out
}

/** Ekrandaki istasyonları çizer; anahtarı değişmeyen işaret yerinde kalır, yalnızca farklar eklenip silinir. */
export function renderMarkers() {
  const map = M.map
  const layer = M.layer
  if (!map || !layer || !E.map) return
  const z = Math.round(map.getZoom())
  const yeni = new Map<string, Grup>()
  for (const g of gruplar(ekrandakiler(map, E.map, z), z)) {
    const sec = g.items.some(s => s.id === M.sel)
    yeni.set(`${z}|${+sec}|${g.items.map(s => s.id).join(",")}`, g)
  }
  for (const [k, x] of cizili)
    if (!yeni.has(k)) {
      layer.removeItem(x.mk)
      cizili.delete(k)
    }
  ekle(map, layer, yeni)
}

function ekle(map: VektorHarita, layer: KatmanGrubu, yeni: Map<string, Grup>) {
  for (const [k, g] of yeni) {
    if (cizili.has(k)) continue
    const sec = k.split("|")[1] === "1"
    const html = g.items.length === 1 ? tekHtml(g.items[0], sec) : grupHtml(g, sec)
    const mk = layer.add(
      map.isaretEkle([g.lat, g.lon], {
        icon: { html, className: "", iconSize: [0, 0] },
        onClick: () => tikla(g),
      }),
    )
    cizili.set(k, { mk, g })
  }
}

/** Kampanya ya da profil değişince işaretler baştan çizilir (rozetler değişmiş olabilir). */
export function isaretleriSil() {
  M.layer?.clear()
  cizili.clear()
}
