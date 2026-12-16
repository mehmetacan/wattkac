/* Harita motoru: ana sitedeki harita (site/index.html → M, refresh, renderMarkers, yol üstü, yer arama, konum) birebir.
   Durum tek bir değişebilir nesnede (M) tutulur; her değişiklikten sonra degisti() React'e haber verir (useSyncExternalStore).
   İşaretler ve yol çizgisi Leaflet katmanlarına doğrudan çizilir (binlerce işaret: React ağacına girmez). */
import L from "leaflet"
import { ALL, fold, kampIdleri, gunlu, gunOk, gunTxt, kampKey, motorKur, profilOku, reEsc, seciliKamp, tarKey } from "@/motor/kampanya"
import type { Fiyat, Indirim, Kamp, Motor } from "@/motor/kampanya"
import { durumIste as durumIsteListe } from "@/motor/durum"
import { an, INAPP } from "@/lib/olay"

/* ---------- Türler ---------- */
export type HIst = {
  id: string; lat: number; lon: number; brand: string; known: boolean; epdk: boolean; named: boolean; name: string
  kw: number | null; types: string[]; hasAc: boolean; hasDc: boolean
  tags: { brand?: string; operator?: string; network?: string; name?: string; opening_hours?: string; website?: string }
  addr: string; approx: boolean; official: boolean; rl: boolean; rk: boolean; pr: { ac?: number; dc?: number } | null; tesis: string
  pasif: boolean; ariza: number; prn: string; cih: (string | number)[] | null; sk: string[]; tz: string[]
  ts: Record<string, { bas: string; bit: string; v: number }[]> | null; camp: Kamp[]; viaShell?: Kamp[]; gunDisi?: Kamp[]; shellTrugo?: boolean
  count: number | null; eid: string | null; y: number; z: [string, number][] | null
  d: number; mode: "ac" | "dc" | null; price: (Fiyat & { kind: "ac" | "dc" }) | null; net: Indirim | null; final: number | null; deal: Indirim | null
  yk: number | null; ys: number | null; hay?: string
}
export type Yer = { ad: string; alt?: string; tur?: string; lat: number; lon: number; b?: number[]; son?: boolean; il?: string }
type YerKayit = { ad: string; il: string; c: [number, number]; b: number[]; f: string[]; fi: string[]; tam: string; n?: number }
export type Yol = {
  ad: string; yer: Yer; duz: boolean; km: number; dk: number | null; p: [number, number][]; kor: number; menzil: number | null
  alt: { p: [number, number][]; km: number; dk: number; ad?: string }[] | null; ai?: number
  m: Map<string, [number, number]>; kum: number[]; sap: Map<string, [number, number] | null | false>
  ilk?: number; disari?: boolean; disariT?: number; bek?: number; top?: number
}
export type Mesaj = { t: string; bad?: boolean; retry?: boolean; tur?: "konum" }
export type Durum = "peek" | "half" | "full"

/* ---------- Yardımcılar ---------- */
export const PAGE = 40
export const AY = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"]
export const tr = (a: string, b: string) => a.localeCompare(b, "tr")
export const fmtNum = (v: number) => v.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const fmtAdet = (n: number) => n.toLocaleString("tr-TR")
export const fmtKm = (m: number) => m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0).replace(".", ",")} km`
export const priceStr = (p: Fiyat) => (p.max > p.v ? `${fmtNum(p.v)}–${fmtNum(p.max)}` : fmtNum(p.v)) + " TL/kWh"
export const dateTr = (s?: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ""); return m ? `${+m[3]} ${AY[+m[2] - 1]} ${m[1]}` : "" }
export const safeUrl = (u?: string) => /^https?:\/\//i.test(u || "") ? u! : "#"
export const pretty = (n: string) => n && n === n.toLocaleLowerCase("tr") ? n.charAt(0).toLocaleUpperCase("tr") + n.slice(1) : n
export const lsGet = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
export const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); return true } catch { return false } }
const ssGet = (k: string) => { try { return sessionStorage.getItem(k) } catch { return null } }
const ssSet = (k: string, v: string) => { try { sessionStorage.setItem(k, v) } catch { /* yok */ } }
export function dist(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const R = 6371000, t = (x: number) => x * Math.PI / 180, dLa = t(b.lat - a.lat), dLo = t(b.lon - a.lon)
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(t(a.lat)) * Math.cos(t(b.lat)) * Math.sin(dLo / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}
const genis = () => matchMedia("(min-width:900px)").matches

/* ---------- Durum ---------- */
type Filtre = { akim: Set<string>; kag: boolean; kbk: boolean; kuy: boolean; bana: boolean; tum: boolean; brands: Set<string>; uyg: string; kamp: string; q: string; cevre: number }
const bosFiltre = (): Filtre => ({ akim: new Set(), kag: false, kbk: false, kuy: false, bana: false, tum: false, brands: new Set(), uyg: "", kamp: "", q: "", cevre: 0 })
export const M = {
  map: null as L.Map | null, layer: null as L.LayerGroup | null, markers: new Map<string, L.Marker>(), groups: [] as Grup[], sig: "",
  all: [] as HIst[], byId: new Map<string, HIst>(), filtered: [] as HIst[], pre: [] as HIst[], view: [] as HIst[],
  cnt: null as Record<string, number> | null, uygCnt: new Map<string, number>(), cvCnt: {} as Record<number, number>, brands: [] as [string, number][],
  f: bosFiltre(), sort: "yakin", shown: PAGE, sel: null as string | null, group: null as string[] | null, ucuzId: null as string | null,
  me: null as { lat: number; lon: number } | null, center: { lat: 41.01, lon: 28.97 } as { lat: number; lon: number },
  yer: null as Yer | null, yerMsg: null as { t: string; bad: boolean } | null, yol: null as Yol | null, takip: false,
  yolKor: 500, s: "peek" as Durum, msg: null as Mesaj | null, mbq: "", mbAll: false, mq: "", mqr: false, srch: false,
  mbAra: false, korAc: false, filtreAcik: false, yumAcik: false, yolTarifiAcik: false, yardimAcik: false, kampYok: false, statikHata: "", yuklendi: false, konumBekle: false,
  meYon: null as number | null,
}
export let K: Motor = motorKur(null, null, null, null)
export let STATIC: any = null
export let CEVRE_VAR = false
let surum = 0
const dinleyen = new Set<() => void>()
export const abone = (f: () => void) => { dinleyen.add(f); return () => { dinleyen.delete(f) } }
export const surumAl = () => surum
export function degisti() { surum++; dinleyen.forEach(f => f()) }

// React bileşenlerinin bildirdiği DOM öğeleri (ölçü, odak, kaydırma için)
export const E = { view: null as HTMLElement | null, map: null as HTMLElement | null, sheet: null as HTMLElement | null, shb: null as HTMLElement | null, mq: null as HTMLInputElement | null, mfOpen: null as HTMLButtonElement | null, loc: null as HTMLButtonElement | null }
const sheetH = (yari = .5) => genis() ? 0 : Math.min(E.sheet?.offsetHeight || 0, (E.map?.clientHeight || 0) * yari)
export function sheetDurum(s: Durum) { M.s = s; if (E.view) E.view.dataset.s = s }
const listeBasi = () => { if (E.shb) E.shb.scrollTop = 0 }

/* ---------- İleti ---------- */
let msgT = 0
export function setMsg(t: string, bad = false, retry = false) {
  M.msg = t ? { t, bad, retry } : null
  clearTimeout(msgT); if (t && !bad && !retry) msgT = window.setTimeout(() => setMsg(""), 4000)
  degisti()
}
export const IOS = /iPhone|iPad|iPod/i.test(navigator.userAgent)
function locMsg() {
  M.msg = { t: "", tur: "konum" }
  clearTimeout(msgT); msgT = window.setTimeout(() => setMsg(""), INAPP ? 12000 : 5000)
  degisti()
}

/* ---------- Veri ---------- */
const typeFromName = (n: string) => ({ dc: /(^|[^a-z])dc([^a-z]|$)/i.test(n || ""), ac: /(^|[^a-z])ac([^a-z]|$)/i.test(n || "") })
function fromRec(r: any): HIst {
  const op = typeof r.p === "number" ? (STATIC.isletmeciler || [])[r.p] : r.p
  const t = { brand: r.b, operator: op, network: r.w, name: r.n, opening_hours: r.h, website: r.u }
  const b = K.brandOf(t), nm = r.n || ""
  return { id: r.i, lat: r.a, lon: r.o, brand: b.name, known: b.known || (!!r.e && !!b.name), epdk: r.q === "e", named: !!nm, name: nm || b.name || "Şarj istasyonu",
    kw: r.k || null, types: r.t ? [...r.t] : [], hasAc: !!r.ac || (!r.ac && !r.dc && typeFromName(r.n).ac), hasDc: !!r.dc || (!r.ac && !r.dc && typeFromName(r.n).dc), tags: t, addr: r.ad || "",
    approx: r.q === "i" || r.q === "m", official: r.q === "r", rl: !!r.rl, rk: !!r.rk, pr: r.pr || null, tesis: r.tesis || "", pasif: !!r.pasif || !!r.bakim, ariza: r.ariza || 0, prn: r.prn || "",
    cih: Array.isArray(r.cih) && r.cih.length ? r.cih : null, sk: r.sk || [], tz: r.tz || [], ts: r.ts || null, camp: [], count: r.c || null, eid: r.eid || null, y: r.y || 0,
    z: Array.isArray(r.z) && r.z.length ? r.z : null, d: 0, mode: null, price: null, net: null, final: null, deal: null, yk: null, ys: null }
}
function mergeInto(m: HIst, s: HIst) {
  m.hasAc = m.hasAc || s.hasAc; m.hasDc = m.hasDc || s.hasDc
  if (s.pr) m.pr = { ...s.pr, ...(m.pr || {}) }
  if (s.prn && !m.prn) m.prn = s.prn
  if (s.cih) m.cih = [...new Set([...(m.cih || []), ...s.cih])]
  if (s.eid && !m.eid) m.eid = s.eid
  m.y = (m.y || 0) | (s.y || 0)
  if (s.z) { const zm = new Map((m.z || []).map(x => [x[0], x[1]])); for (const [k, v] of s.z) if (!zm.has(k) || v < zm.get(k)!) zm.set(k, v); m.z = [...zm].sort((a, b) => a[1] - b[1]) }
  if (s.sk && s.sk.length) m.sk = [...new Set([...(m.sk || []), ...s.sk])]
  if (s.tz && s.tz.length) m.tz = [...new Set([...(m.tz || []), ...s.tz])]
  if (s.ts && !m.ts) m.ts = s.ts
  if (m.pasif && !s.pasif) m.pasif = false
  m.kw = Math.max(m.kw || 0, s.kw || 0) || null
  s.types.forEach(x => m.types.includes(x) || m.types.push(x))
  m.count = (m.count || 0) + (s.count || 0) || null
  if (!m.named && s.named) { m.name = s.name; m.named = true }
  if (!m.addr && s.addr) m.addr = s.addr
  m.tags = { ...s.tags, ...m.tags }
}
function mergeAll(arr: HIst[]) {
  const G = new Map<string, HIst[]>(), out: HIst[] = []
  for (const s of arr) {
    const ca = Math.round(s.lat * 1000), co = Math.round(s.lon * 1000); let m: HIst | null = null
    for (let i = -1; i <= 1 && !m; i++) for (let j = -1; j <= 1 && !m; j++)
      for (const o of G.get((ca + i) + ":" + (co + j)) || []) if (o.brand === s.brand && dist(o, s) < 60) { m = o; break }
    if (!m) { out.push(s); const k = ca + ":" + co; (G.get(k) || G.set(k, []).get(k)!).push(s); continue }
    mergeInto(m, s)
  }
  return out
}
// Günlük istasyon dosyası büyük (~2,5 MB): zayıf bağlantıda yarıda kalabilir. 3 kez denenir (2. ve 3. deneme önbelleği atlar).
async function loadStatic() {
  if (STATIC) return STATIC
  for (let i = 0; i < 3; i++) {
    try {
      if (i) await new Promise(r => setTimeout(r, i * 1500))
      const r = await fetch("/istasyonlar.json", { cache: i ? "reload" : "default" })
      const j = r.ok ? await r.json() : null
      if (j && Array.isArray(j.istasyonlar) && j.istasyonlar.length) return (STATIC = j)
      M.statikHata = "HTTP " + r.status
    } catch (e) { M.statikHata = (e as Error).name || "hata" }
  }
  return null
}
const jsonAl = (u: string) => fetch(u).then(r => r.ok ? r.json() : null).catch(() => null)
let motorP: Promise<void> | null = null
// Kampanya, tarife ve uygulama verisi (istasyonlardan önce: marka eşleştirmesi ve fiyatlar bunlarla)
export function motorYukle() {
  return motorP || (motorP = Promise.all(["/kampanyalar.json", "/tarifeler.json", "/uygulamalar.json"].map(jsonAl)).then(([k, t, u]) => {
    K = motorKur(k, t, u, profilOku()); kampIdler()
    // Bağlantıdaki kampanya (#kamp=…): bulunamazsa süresi dolmuş sayılır
    if (HASH.kamp) { const c = kampBul(HASH.kamp); if (c) M.f.kamp = kampId(c); else M.kampYok = true }
    degisti()
  }))
}
// Günlük dosya alınamadıysa 20 sn arayla (en çok 6 kez) yeniden dener
let statikZaman = 0
function statikYenidenDene(n = 0) {
  clearTimeout(statikZaman)
  if (n >= 6) return
  statikZaman = window.setTimeout(async () => {
    if (await loadStatic()) { loadAll(); an("istasyon_verisi_duzeldi", String(n + 1)) } else statikYenidenDene(n + 1)
  }, 20000)
}
export async function loadAll() {
  setMsg("İstasyonlar yükleniyor…")
  await motorYukle()
  const st = await loadStatic()
  if (!st) {
    an("istasyon_verisi_hata", M.statikHata || "")
    setMsg("İstasyon verisi alınamadı. Bağlantını kontrol edip tekrar dene.", true, true)
    statikYenidenDene(); return
  }
  M.all = mergeAll(st.istasyonlar.map(fromRec).filter((s: HIst) => !/^test\b/i.test(s.name)))
  M.all.forEach(s => K.enrich(s))
  M.byId = new Map(M.all.map(s => [s.id, s]))
  CEVRE_VAR = M.all.some(s => s.y)
  M.yuklendi = true
  if (M.yol) yolHazirla(M.yol)
  setMsg(M.kampYok ? "Bu kampanyanın süresi dolmuş ya da kampanya kaldırılmış." : ""); M.kampYok = false
  refresh(); odak(false)
  if (HASH.ist && M.byId.has(HASH.ist)) selectStation(HASH.ist)
}

/* ---------- Bağlantı (#kamp=…, #ist=…) ---------- */
export const HASH = { kamp: "", ist: "" }
export function readHash() {
  const p = new URLSearchParams(location.hash.slice(1))
  HASH.kamp = (p.get("kamp") || "").slice(0, 80)
  HASH.ist = (p.get("ist") || "").slice(0, 120)
}
export function writeHash() {
  const h = M.f.kamp ? "#kamp=" + encodeURIComponent(M.f.kamp) : ""
  if (h !== location.hash && !(h === "" && !location.hash)) history.replaceState(null, "", h || location.pathname + location.search)
}

/* ---------- Konum ---------- */
const KZ = { id: null as number | null, son: null as { lat: number; lon: number } | null, t: 0 }
export function locate(first = false) {
  if (!navigator.geolocation) { locMsg(); if (first) refresh(); return }
  M.konumBekle = true; degisti()
  navigator.geolocation.getCurrentPosition(pos => {
    M.konumBekle = false
    konumYaz(pos); KZ.son = { ...M.me! }; KZ.t = Date.now(); konumIzle()
    M.map?.setView([M.me!.lat, M.me!.lon], 13, { animate: false })
    if (first) an("konum", "izin verildi")
    if (first && (M.f.kamp || M.f.q)) { refresh(); odak(false) }
    degisti()
  }, err => {
    M.konumBekle = false
    if (first) an("konum", INAPP ? "uygulama içi (yok)" : err.code === 1 ? "izin verilmedi" : "alınamadı")
    locMsg()
    if (first) { refresh(); odak(false) }
  }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 })
}
let meMark: L.Marker | null = null
function konumYaz(pos: GeolocationPosition) {
  const once = M.me, c = pos.coords
  M.me = { lat: c.latitude, lon: c.longitude }
  // Yön: cihazın verdiği (hareket hâlinde), yoksa son iki konumdan (en az 15 m gidildiyse)
  if (typeof c.heading === "number" && !isNaN(c.heading) && (c.speed === null || c.speed > 1)) M.meYon = c.heading
  else if (once && dist(once, M.me) > 15) M.meYon = (Math.atan2((M.me.lon - once.lon) * Math.cos(M.me.lat * Math.PI / 180), M.me.lat - once.lat) * 180 / Math.PI + 360) % 360
  konumIsaret()
  if (M.yol) { yolIlerle(M.yol); yolDisariKontrol() }
  if (M.takip && M.yol && M.map) takipMerkez(false)
}
// Konum işareti ayrı katmanda (rota çizgisinin ve istasyon işaretlerinin üstünde): beyaz kenarlı mavi nokta, yön biliniyorsa ok
function konumIsaret() {
  if (!M.map || !M.me) return
  if (!M.map.getPane("konum")) { const p = M.map.createPane("konum"); p.style.zIndex = "650"; p.style.pointerEvents = "none" }
  if (!meMark) meMark = L.marker([M.me.lat, M.me.lon], { pane: "konum", interactive: false, keyboard: false,
    icon: L.divIcon({ className: "mek", html: `<i class="mok"></i><i class="mnok"></i>`, iconSize: [28, 28], iconAnchor: [14, 14] }) }).addTo(M.map)
  else meMark.setLatLng([M.me.lat, M.me.lon])
  const el = meMark.getElement(); if (!el) return
  el.classList.toggle("yon", typeof M.meYon === "number")
  if (typeof M.meYon === "number") (el.querySelector(".mok") as HTMLElement).style.transform = `rotate(${Math.round(M.meYon)}deg)`
}
// Rotayı izle: harita konumu takip eder (konum, alttaki çekmecenin üstünde kalacak biçimde ortalanır)
const YU = { katman: null as L.LayerGroup | null, yerMark: null as L.Marker | null, mzMark: null as L.CircleMarker | null, takipT: 0, yenT: 0, oto: false, kuruluyor: false }
export function takipMerkez(yakin: boolean) {
  if (!M.me || !M.map) return
  const w = genis(), z = yakin ? Math.max(M.map.getZoom(), 15) : M.map.getZoom()
  const sh = genis() ? 0 : Math.min(E.sheet?.offsetHeight || 0, (E.map?.clientHeight || 0) * .5)
  const p = M.map.project([M.me.lat, M.me.lon], z).add([w ? -207 : 0, sh / 2 - 30])
  YU.oto = true; M.map.setView(M.map.unproject(p, z), z, { animate: true }); setTimeout(() => { YU.oto = false }, 400)
}
export function takipBasla(el: boolean) {
  clearTimeout(YU.takipT)
  if (!M.yol) return
  if (!M.me) { locate(false); return }
  M.takip = true; if (el) an("filtre", "rotayi izle")
  takipMerkez(true); degisti()
}
export function takipBirak() { clearTimeout(YU.takipT); if (M.takip) { M.takip = false; degisti() } }
// Yoldan 3 km'den fazla çıkıldı ve 1 dakikadır öyle: yol bulunulan yerden kendiliğinden yeniden hesaplanır (en çok 2 dakikada bir)
function yolDisariKontrol() {
  const y = M.yol; if (!y || !y.yer) return
  if (!y.disari) { y.disariT = 0; return }
  const simdi = Date.now()
  if (!y.disariT) { y.disariT = simdi; return }
  if (simdi - y.disariT > 60000 && simdi - (YU.yenT || 0) > 120000 && !YU.kuruluyor) yolYenile(true)
}
function konumIzle() {
  if (KZ.id !== null || !navigator.geolocation || document.hidden) return
  KZ.id = navigator.geolocation.watchPosition(pos => {
    konumYaz(pos)
    const simdi = Date.now(), uz = KZ.son ? dist(KZ.son, M.me!) : Infinity
    if (uz < 30 || (uz < 200 && simdi - KZ.t < 10000)) return
    KZ.son = { ...M.me! }; KZ.t = simdi; konumYenile()
  }, () => {}, { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 })
}
function konumBirak() { if (KZ.id !== null) { navigator.geolocation.clearWatch(KZ.id); KZ.id = null } }
document.addEventListener("visibilitychange", () => { if (document.hidden) konumBirak(); else if (M.me) konumIzle() })
// Yol hesaplanmadan önce taze konum (en çok 15 sn eski); izin yoksa ya da alınamazsa eldeki konumla devam
const konumTaze = () => new Promise<void>(res => {
  if (!navigator.geolocation) return res()
  navigator.geolocation.getCurrentPosition(pos => { konumYaz(pos); KZ.son = { ...M.me! }; KZ.t = Date.now(); konumIzle(); res() }, () => res(),
    { enableHighAccuracy: true, maximumAge: 15000, timeout: 7000 })
})
export const YMZ = { surukle: false, t: 0, ts: 0 }
function konumYenile() {
  if (YMZ.surukle && Date.now() - (YMZ.ts || 0) > 4000) YMZ.surukle = false   // güvenlik: bırakma olayı hiç gelmediyse
  if (YMZ.surukle || !M.map) return
  if (M.sel) { const s = M.byId.get(M.sel); if (s) { prep(s); degisti() } return }
  const st = E.shb?.scrollTop || 0; refresh(); requestAnimationFrame(() => { if (E.shb) E.shb.scrollTop = st })
}

/* ---------- Harita ---------- */
const TILE = "https://tile.openstreetmap.org/{z}/{x}/{y}.png"
const TILE_ATTR = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
export function haritaKur(el: HTMLElement) {
  if (M.map) return
  const w = genis()
  const map = M.map = L.map(el, { zoomControl: w, attributionControl: true, minZoom: 6, zoomSnap: 1, wheelPxPerZoomLevel: 90 }).setView([41.01, 28.97], 11)
  L.tileLayer(TILE, { maxZoom: 19, attribution: TILE_ATTR, updateWhenIdle: false, updateWhenZooming: false, updateInterval: 120, keepBuffer: 4 }).addTo(map)
  M.layer = L.layerGroup().addTo(map)
  map.on("dragstart", takipBirak)
  let t = 0
  map.on("moveend zoomend", () => {
    clearTimeout(t); t = window.setTimeout(() => {
      const c = map.getCenter(); M.center = { lat: c.lat, lon: c.lng }
      if (M.yol) { const st = E.shb?.scrollTop || 0; refresh(); requestAnimationFrame(() => { if (E.shb) E.shb.scrollTop = st }); return }
      const g = GERI; GERI = null
      M.shown = g ? g.shown : PAGE; refresh()
      if (g) requestAnimationFrame(() => { if (E.shb && !M.sel) E.shb.scrollTop = g.y })
    }, 120)
  })
  map.on("click", () => { ONCEKI = null; if (M.s !== "peek") { M.sel = null; M.group = null; sheetDurum("peek"); renderMarkers(true); degisti() } })
  M.center = { lat: 41.01, lon: 28.97 }
  loadAll().then(() => locate(true))
  setTimeout(() => map.invalidateSize(), 50)
}

/* ---------- Süzme ---------- */
export function prep(s: HIst) {
  const ref = (!M.yol && M.yer) || M.me || M.center
  s.d = ref ? dist(ref, s) : 0
  const yr = M.yol && M.yol.m.get(s.id); s.yk = yr ? yr[0] - (M.yol!.ilk || 0) : null; s.ys = yr ? yr[1] : null
  const A = M.f.akim   // yalnızca AC seçiliyse AC fiyatı, yalnızca DC türleri seçiliyse DC fiyatı; aksi hâlde istasyonun kendi türü
  s.mode = (A.size && !A.has("ac") ? (s.hasDc ? "dc" : null) : A.size === 1 && s.hasAc ? "ac" : null) || (s.hasDc ? "dc" : s.hasAc ? "ac" : null)
  s.price = K.stationPrice(s, s.mode) as HIst["price"]
  s.net = K.netDiscount(s); s.final = s.net ? s.net.v : (s.price ? s.price.v : null)
  s.deal = K.bestDeal(s); if (s.deal && s.final !== null && s.deal.v >= s.final) s.deal = null
  return s
}
export const campKinds = (s: HIst) => {
  const l = s.camp.filter(c => !(s.viaShell || []).includes(c))
  return { ag: l.filter(c => c.tip === "ag" && !K.conditional(c) && akimOk(c, s)), bk: l.filter(c => c.tip === "banka" || (c.tip === "uygulama" && !!c.kart)),
    uy: l.filter(c => c.tip === "uygulama" && !c.kart), ua: l.filter(c => c.tip === "uygulama") }
}
export const akimOk = (c: Kamp, s: { hasAc: boolean; hasDc: boolean }) => { const t = [c.big, c.det].join(" "), dc = /\bDC\b/.test(t), ac = /\bAC\b/.test(t); return dc === ac || (dc ? s.hasDc : s.hasAc) }
const indSecili = () => !!(M.f.kag || M.f.kbk || M.f.kuy)
const stationMine = (b: string) => K.agler().some(n => K.agEsit(n, b))
export const istUyg = (s: HIst, id: string) => K.uygIdleri(s).has(id)
export const hay = (s: HIst) => s.hay || (s.hay = fold([pretty(s.brand), s.name, s.addr, s.tags && s.tags.operator, s.tesis].filter(Boolean).join(" · ")))
export const qWords = (q: string) => fold(q).split(/\s+/).filter(Boolean)
const qOk = (s: HIst, w: string[]) => { const h = hay(s); return w.every(x => h.includes(x)) }

/* Bağlantılı (faceted) filtreler: bölüm içinde VEYA, bölümler arasında VE. Her bölümün sayıları öteki bölümlerin seçimleri uygulanmış
   kümeden, haritadaki alanda hesaplanır. Liste = haritada görünen alan (liste çekmecesinin örttüğü şerit hariç). */
export function refresh() {
  if (!M.map || !E.map) return
  const el = E.map, w = genis()
  const p1 = M.map.containerPointToLatLng([w ? 414 : 0, 0]), p2 = M.map.containerPointToLatLng([el.clientWidth, el.clientHeight - (w ? 0 : 64)])
  const n = Math.max(p1.lat, p2.lat), sth = Math.min(p1.lat, p2.lat), we = Math.min(p1.lng, p2.lng), e = Math.max(p1.lng, p2.lng)
  const inC = (s: HIst) => s.lat <= n && s.lat >= sth && s.lon >= we && s.lon <= e
  const HPC = 120, hizli = (s: HIst) => s.hasDc && (s.kw || 0) >= HPC, A = M.f.akim, B = M.f.brands, U = M.f.uyg, ind = indSecili()
  const { kag, kbk, kuy } = M.f, kc = kampSecili(), qw = M.f.q ? qWords(M.f.q) : null
  const akOk = (s: HIst) => (A.has("ac") && s.hasAc) || (A.has("dc") && s.hasDc && !hizli(s)) || (A.has("hpc") && hizli(s))
  type KK = ReturnType<typeof campKinds>
  const indK = (k: KK, uid?: string) => (kag && k.ag.length > 0) || (kbk && k.bk.length > 0) || (kuy && (uid ? k.ua.some(c => c.kid === uid) : k.ua.length > 0))
  const pre: HIst[] = [], fil: HIst[] = [], list: HIst[] = []
  const c: Record<string, number> = { all: 0, unk: 0, ac: 0, dc: 0, hpc: 0, kag: 0, kbk: 0, kuy: 0 }, bc = new Map<string, number>(), uc = new Map<string, number>(), cv: Record<number, number> = {}
  const Y = M.yol, CV = M.f.cevre, cvOk = (s: HIst) => !CV || (s.y & CV) === CV
  for (const s of M.all) {
    if (Y && !yolIcinde(s)) continue
    const alan = Y ? true : inC(s)
    if (!s.known && !M.f.tum) { if (alan) c.unk++; continue }
    if (kc && !kampSt(kc, s)) continue
    if (M.f.bana && !stationMine(s.brand)) continue
    let k: KK | null = null
    const a = !A.size || akOk(s), b = !B.size || B.has(s.brand), u = !U || istUyg(s, U)
    const i = !ind || indK(k = campKinds(s), U)
    if (a && i && u && b && s.y) for (const [bit] of CEVRE) if (s.y & bit && cvOk(s)) cv[bit] = (cv[bit] || 0) + (alan && (!qw || qOk(s, qw)) ? 1 : 0)
    if (!cvOk(s)) continue
    if (a && i && u && b) { pre.push(s); if (!qw || qOk(s, qw)) { fil.push(s); if (alan) list.push(s) } }
    if (!alan || (qw && !qOk(s, qw))) continue
    c.all++
    if (i && u && b) { if (s.hasAc) c.ac++; if (s.hasDc) { if (hizli(s)) c.hpc++; else c.dc++ } }
    if (a && u && b) { k = k || campKinds(s); c.kag += +(k.ag.length > 0); c.kbk += +(k.bk.length > 0); c.kuy += +(U ? k.ua.some(x => x.kid === U) : k.ua.length > 0) }
    if (a && i && b) for (const id of K.uygIdleri(s)) if (!ind || indK(k = k || campKinds(s), id)) uc.set(id, (uc.get(id) || 0) + 1)
    if (a && i && u && s.known) bc.set(s.brand, (bc.get(s.brand) || 0) + 1)
  }
  M.pre = pre; M.filtered = fil
  M.cnt = c; M.uygCnt = uc; M.cvCnt = cv
  M.brands = [...bc].sort((x, y) => y[1] - x[1] || tr(x[0], y[0]))
  list.forEach(prep)
  const by = (f: (s: HIst) => number | null, dir = 1) => (x: HIst, y: HIst) => (+(f(x) === null) - +(f(y) === null)) || (f(x) === null ? 0 : dir * (f(x)! - f(y)!)) || x.d - y.d
  const fv = (s: HIst) => s.final, ev = (s: HIst) => s.deal ? s.deal.v : s.final
  if (M.sort === "yol" && !Y) M.sort = "yakin"
  const sorters: Record<string, (x: HIst, y: HIst) => number> = { yol: (x, y) => x.yk! - y.yk!, yakin: (x, y) => x.d - y.d, ucuz: by(fv), pahali: by(fv, -1), guc: (x, y) => (y.kw || 0) - (x.kw || 0) || x.d - y.d, kamp: by(ev) }
  M.view = list.sort(sorters[M.sort])
  if (M.sel && !M.filtered.some(s => s.id === M.sel)) M.sel = null
  renderMarkers(true)
  listeHazirla()
  degisti()
}
export const renderMap = () => refresh()
// Bağlantılı filtre: seçili değil ve sayısı 0 ise devre dışı
export const kapali = (k: string, on: boolean) => !on && !!M.cnt && !M.cnt[k]
export const mFiltreSay = () => M.f.akim.size + +M.f.kag + +M.f.kbk + +M.f.kuy + +M.f.bana + +M.f.tum + +!!M.f.uyg + M.f.brands.size + +!!M.f.kamp + cevreSay(M.f.cevre) + +!!M.yol
export const mFiltreVar = () => !!(mFiltreSay() || M.f.q)
export function mTemizle() {
  M.f = bosFiltre()
  yolKaldir(false)
  M.mq = ""; aramaKapat()
  M.shown = PAGE; renderMap(); writeHash()
}

/* ---------- İşaretler ---------- */
type Grup = { x: number; y: number; items: HIst[]; la: number; lo: number; lat: number; lon: number }
function groupStations(list: [HIst, L.Point][]) {
  const z = M.map!.getZoom(), R = z >= 15 ? 20 : z >= 12 ? 28 : 38, G = new Map<string, Grup[]>(), out: Grup[] = []
  for (const [s, p] of list) {
    const cx = Math.floor(p.x / R), cy = Math.floor(p.y / R); let g: Grup | null = null
    for (let i = -1; i <= 1 && !g; i++) for (let j = -1; j <= 1 && !g; j++)
      for (const c of G.get((cx + i) + ":" + (cy + j)) || []) if (Math.abs(c.x - p.x) < R && Math.abs(c.y - p.y) < R) { g = c; break }
    if (!g) { g = { x: p.x, y: p.y, items: [], la: 0, lo: 0, lat: 0, lon: 0 }; const k = cx + ":" + cy; (G.get(k) || G.set(k, []).get(k)!).push(g); out.push(g) }
    g.items.push(s); g.la += s.lat; g.lo += s.lon
  }
  out.forEach(g => { g.lat = g.la / g.items.length; g.lon = g.lo / g.items.length; if (g.items.length === 1) { g.lat = g.items[0].lat; g.lon = g.items[0].lon } })
  return out
}
// İşaretçinin üzerindeki kısa ad: en çok 7 harf; yaygın ağlar elle kısaltılır
const SHORT: Record<string, string> = { shellrecharge: "Shell", shell: "Shell", watmobilite: "WAT", astorsarj: "Astor", astor: "Astor", aksasarj: "Aksa", petrolofisi: "PO", petrolofisiepower: "PO",
  powersarj: "Power", tuncmatik: "Tunç", dcharge: "D-Chg", oncharge: "OnChg", cvsarj: "CV", cvcharging: "CV", zeplin: "Zeplin", zeplinenerji: "Zeplin", nevasarj: "Neva", ekaenerji: "EKA", magicline: "Magic",
  dogusdijitalenerji: "Doğuş", togg: "Togg", enyakit: "Enyakıt", otopriz: "Otopriz", voltrun: "Voltrun", beefull: "Beefull", otowatt: "otoWATT", "5sarj": "5Şarj", ksarj: "K-Şarj", aostechnology: "AOS",
  mkssarj: "MKS", greenscience: "Green", sarjmatik: "ŞMatik", isarj: "i-Şarj", acropol: "Acropol", acropolsarj: "Acropol", lumicle: "Lumicle", epower: "ePower", onizsarj: "Öniz", solarsarj: "Solar", mycharge: "MyChg",
  rstchargepoint: "RST", hizzlanchargendrive: "Hızz", getacharge: "GetChg", fixcharge: "FixChg", checkpoint: "ChkPt", tuvturk: "TÜV", qcquiksarj: "Quik", plugdrive: "P&D", biogreen: "BioGr",
  monokonelektrik: "Mono", fastgo: "FastGo", bp: "BP", opet: "Opet", aytemiz: "Aytemiz", zes: "ZES", trugo: "Trugo", esarj: "Eşarj", ovolt: "Ovolt", otojet: "Otojet", tesla: "Tesla", varr: "Varr",
  voltla: "Voltla", voltup: "VoltUp", efish: "Efish", epsis: "Epsis", "360enerji": "360°", sarjtak: "Şarjtak", gioev: "GioEV", e4sarj: "E4", bcharge: "B-Chg", qcharge: "Q-Chg", gsmcharge: "GSM", evccharge: "EVC", usarj: "U-Şarj", onlife: "onLife", tora: "Tora", adze: "Adze", ekos: "Ekos", kes: "KES" }
const SHORTC = new Map<string, string>()
const GENEL = /^(şarj|sarj|charge|charging|enerji|energy|elektrik|mobilite|tm|car|rental|solar|akıllı|ve)$/i
export function shortName(b: string) {
  if (SHORTC.has(b)) return SHORTC.get(b)!
  let n = SHORT[tarKey(b)]
  if (!n) {
    const w = b.replace(/plus/gi, "+").replace(/[^\p{L}\p{N}+&°\- ]/gu, " ").trim().split(/\s+/).filter(Boolean)
    n = w.find(x => !GENEL.test(x)) || w[0] || b
    const dil = /[İıŞşĞğÇçÖöÜü]/.test(n) ? "tr" : "en"
    if ((n === n.toLocaleUpperCase(dil) && [...n].length > 4) || n === n.toLocaleLowerCase(dil)) n = n.charAt(0).toLocaleUpperCase(dil) + n.slice(1).toLocaleLowerCase(dil)
    if ([...n].length > 7) n = [...n].slice(0, 6).join("") + "."
  }
  SHORTC.set(b, n); return n
}
// Bilinen ağların tanıtıcı renkleri ve kısaltmaları (logo yerine)
export const BRAND: Record<string, [string, string, string]> = {
  "Trugo": ["#1D4ED8", "#fff", "T"], "ZES": ["#E11D2E", "#fff", "Z"], "Shell Recharge": ["#FFD500", "#DD1D21", "S"],
  "Eşarj": ["#4F2EDB", "#fff", "E"], "Voltrun": ["#111827", "#A3E635", "V"], "WAT Mobilite": ["#F97316", "#fff", "W"],
  "Ovolt": ["#0EA5E9", "#fff", "O"], "Otopriz": ["#16A34A", "#fff", "Op"],
  "ASTOR Şarj": ["#0B3B60", "#fff", "A"], "Tesla": ["#CC0000", "#fff", "T"], "Beefull": ["#FACC15", "#111827", "B"],
  "Enyakıt": ["#0F766E", "#fff", "EY"], "Aksa Şarj": ["#005BAC", "#fff", "Ak"], "Zeplin": ["#7C3AED", "#fff", "Ze"],
  "Zeplin Enerji": ["#7C3AED", "#fff", "Ze"], "Otojet": ["#B91C1C", "#fff", "Oj"], "otojet": ["#B91C1C", "#fff", "Oj"],
  "TOGG": ["#111827", "#fff", "Tg"], "Petrol Ofisi": ["#E30613", "#fff", "PO"], "Petrol Ofisi e-POWER": ["#E30613", "#fff", "PO"],
  "Opet": ["#0057A8", "#fff", "Op"], "BP": ["#009B3A", "#FFE600", "bp"], "Powerşarj": ["#2563EB", "#fff", "P"],
  "Tunçmatik": ["#DC2626", "#fff", "Tm"], "D-Charge": ["#0F172A", "#fff", "D"], "Oncharge": ["#0891B2", "#fff", "On"],
  "VoltUp": ["#FF5714", "#fff", "VU"], "RST Charge Point": ["#0B213E", "#00D26A", "R"], "BIG Station": ["#2E7D32", "#fff", "BS"],
  "CV Charging": ["#96C94F", "#0F172A", "CV"], "Acropol Şarj": ["#E26827", "#fff", "Ac"], "K-Şarj": ["#0972A9", "#fff", "K"],
}
const PALETTE = ["#2563EB", "#DB2777", "#059669", "#D97706", "#7C3AED", "#0891B2", "#B45309", "#4338CA", "#BE123C", "#0D9488"]
export function brandStyle(s: { known: boolean; brand: string }): [string, string, string] | null {
  if (!s.known) return null
  const b = BRAND[s.brand]; if (b) return b
  let h = 0; for (const ch of s.brand) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const words = s.brand.replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/)
  return [PALETTE[h % PALETTE.length], "#fff", (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)).toLocaleUpperCase("tr")]
}
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!))
const PC_UYG = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/></svg>`
const PC_CARD = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19"/></svg>`
function markerHtml(g: Grup) {
  const s0 = g.items[0], sel = g.items.some(s => s.id === M.sel)
  if (g.items.length === 1) {
    const st = brandStyle(s0), k = campKinds(s0)
    const cls = `pinb ${k.ag.length ? "own" : ""} ${sel ? "sel" : ""} ${s0.pasif ? "pasif" : ""} ${st ? "" : "unk"}`
    const style = st ? `style="--bg-b:${st[0]};--fg-b:${st[1]}"` : ""
    const tip = esc(pretty(s0.brand) || s0.name) + (k.ag.length ? " · ağ indirimi" : "") + (k.bk.length ? " · kart kampanyası" : "") + (k.uy.length ? " · uygulama kampanyası" : "")
    return `<div class="mkw"><div class="${cls}" ${style} title="${tip}"><span class="lb">${st ? esc(shortName(s0.brand)) : ""}</span>${k.ag.length ? `<i class="pc ag">%</i>` : ""}${k.bk.length ? `<i class="pc bk">${PC_CARD}</i>` : ""}${k.uy.length ? `<i class="pc uy">${PC_UYG}</i>` : ""}</div></div>`
  }
  const sw = [...new Set(g.items.map(s => (brandStyle(s) || ["#9CA3AF"])[0]))].slice(0, 4).map(c => `<i style="background:${c}"></i>`).join("")
  const n = g.items.length > 999 ? "999+" : g.items.length
  return `<div class="mkw"><div class="mk grp ${sel ? "sel" : ""} ${g.items.length > 99 ? "big" : ""}" title="${g.items.length} istasyon">${n}<span class="sw">${sw}</span></div></div>`
}
// Yalnızca ekranda görünen bölgedeki istasyonlar çizilir
export function renderMarkers(force?: boolean) {
  if (!M.map || !M.filtered || !E.map || !M.layer) return
  const w = E.map.clientWidth, h = E.map.clientHeight, pad = 60, vis: [HIst, L.Point][] = []
  for (const s of M.filtered) {
    const p = M.map.latLngToContainerPoint([s.lat, s.lon])
    if (p.x > -pad && p.y > -pad && p.x < w + pad && p.y < h + pad) vis.push([s, p])
  }
  const groups = groupStations(vis)
  const sig = M.map.getZoom() + "|" + (M.sel || "") + "|" + groups.map(g => g.items.length + g.items[0].id).join(",")
  if (!force && sig === M.sig) return
  M.sig = sig; M.layer.clearLayers(); M.markers.clear(); M.groups = groups
  groups.forEach(g => {
    const mk = L.marker([g.lat, g.lon], { icon: L.divIcon({ html: markerHtml(g), className: "", iconSize: [0, 0] }), keyboard: false }).addTo(M.layer!)
    mk.on("click", () => g.items.length === 1 ? selectStation(g.items[0].id, false) : openGroup(g))
    g.items.forEach(s => M.markers.set(s.id, mk))
  })
}
// Aynı yerdeki istasyonlar: çok yakınsa listede göster, değilse o bölgeye yakınlaş
function openGroup(g: Grup) {
  const spread = Math.max(...g.items.map(s => dist(g.items[0], s)))
  if (spread < 120 || M.map!.getZoom() >= 17) {
    M.sel = null; M.group = g.items.map(s => s.id); g.items.forEach(prep)
    sheetDurum("half"); listeHazirla(); degisti()
  } else {
    const la = g.items.map(s => s.lat), lo = g.items.map(s => s.lon)
    M.map!.fitBounds([[Math.min(...la), Math.min(...lo)], [Math.max(...la), Math.max(...lo)]], { padding: [60, 60], maxZoom: 18 })
  }
}
export const highlight = () => renderMarkers(true)

/* ---------- Liste ---------- */
export const gosterilenFiyat = (s: HIst) => (M.sort === "kamp" && s.deal ? s.deal.v : s.final)
function enUcuz(view: HIst[]) {
  let en: number | null = null, id: string | null = null
  if (view.length < 2) return null
  for (const s of view) { const v = gosterilenFiyat(s); if (typeof v === "number" && v > 0 && (en === null || v < en)) { en = v; id = s.id } }
  return id
}
// Listede görünen istasyonlar (grup ya da sayfa): en ucuz işareti ve anlık durum istekleri
export function listeOgeleri(): HIst[] {
  if (M.group) { const l = M.group.map(id => M.byId.get(id)).filter((s): s is HIst => !!s); if (l.length) return l }
  return M.view.slice(0, M.shown)
}
export function listeHazirla() {
  if (M.group && !M.group.some(id => M.byId.has(id))) M.group = null
  if (M.group) { const l = listeOgeleri().map(prep); M.ucuzId = enUcuz(l); durumIsteListe(l); return }
  const kampOk = K.P.banka.length || K.P.uyg.length
  if (M.sort === "kamp" && !kampOk) M.sort = "ucuz"
  M.ucuzId = enUcuz(M.view)
  durumIsteListe(M.view.slice(0, M.shown))
}
export function dahaFazla() { M.shown += PAGE; listeHazirla(); degisti() }
export function siralamaSec(v: string) { an("siralama", v); M.sort = v; if (M.s === "peek") sheetDurum("half"); refresh(); listeBasi() }

/* ---------- Seçim ---------- */
/* Listeye dönüş: istasyon açılmadan önceki harita görünümü, alt pencere yüksekliği, liste konumu ve gösterilen satır sayısı saklanır;
   geri dönünce harita oraya döner, böylece aynı liste gelir (istasyona yaklaşılınca liste "haritadaki alan"a göre daralıyordu). */
type Onceki = { c: L.LatLng; z: number; s: Durum; y: number; shown: number }
let ONCEKI: Onceki | null = null, GERI: { y: number; shown: number } | null = null
function oncekineDon() {
  const o = ONCEKI; ONCEKI = null
  if (!o || !M.map) return
  sheetDurum(genis() || o.s !== "peek" ? o.s : "half")
  const c = M.map.getCenter(), ayni = M.map.getZoom() === o.z && Math.abs(c.lat - o.c.lat) < 1e-7 && Math.abs(c.lng - o.c.lng) < 1e-7
  if (ayni) { M.shown = Math.max(M.shown, o.shown); requestAnimationFrame(() => { if (E.shb && !M.sel) E.shb.scrollTop = o.y }); return }
  GERI = { y: o.y, shown: o.shown }
  M.map.setView(o.c, o.z, { animate: true })
}
export function selectStation(id: string, pan = true) {
  if (!M.sel && M.map) ONCEKI = { c: M.map.getCenter(), z: M.map.getZoom(), s: M.s, y: E.shb?.scrollTop || 0, shown: M.shown }
  M.sel = id; const s = M.byId.get(id)
  if (M.group && !M.group.includes(id)) M.group = null
  if (!s) return
  if (M.s === "peek") sheetDurum("half")
  prep(s); highlight(); degisti()
  an("istasyon", pretty(s.brand) || "markasız")
  if (pan) focusStation(s)
}
// Listeden seçilen istasyon: adı tek başına görünecek kadar yaklaşılır (en çok 18. düzey) ve açık pencerenin örtmediği alanın ortasına getirilir
function focusStation(s: HIst, z = Math.max(M.map!.getZoom(), 15), deneme = 0) {
  const w = genis(), sheet = w ? 0 : E.sheet?.offsetHeight || 0
  const hedef = M.map!.unproject(M.map!.project([s.lat, s.lon], z).add([w ? -207 : 0, sheet / 2]), z)
  M.map!.setView(hedef, z, { animate: deneme === 0 })
  setTimeout(() => {
    if (M.sel !== s.id) return
    const g = (M.groups || []).find(x => x.items.some(i => i.id === s.id))
    if (g && g.items.length > 1 && z < 18 && deneme < 4) focusStation(s, z + 1, deneme + 1)
  }, deneme === 0 ? 650 : 350)
}
export function detayKapat() { M.sel = null; oncekineDon(); highlight(); degisti() }
// Alt pencere aşağı çekilip kapatılınca harita yerinde kalır
export function onceKiUnut() { ONCEKI = null }
export function grupKapat() { M.group = null; listeHazirla(); degisti() }
// Tutamak: dokununca seçimi / grubu kapatır, yoksa bir sonraki konuma geçer
export function tutamakTik() {
  if (M.sel) return detayKapat()
  if (M.group) return grupKapat()
  const o: Durum[] = ["peek", "half", "full"]; sheetDurum(o[(o.indexOf(M.s) + 1) % 3]); listeHazirla(); degisti()
}

/* ---------- Kampanya filtresi ----------
   Kampanya kimliği (kampId): veride "id" varsa o; yoksa kurum kimliği + kampanyanın kısa adı, sadeleştirilmiş. Aynı ad iki kez geçerse ikincisine "-2".
   Bağlantıda yalnızca kurum kimliği de yazılabilir (#kamp=rotawatt): kurumun tek kampanyası varsa o seçilir. */
let KID = new WeakMap<Kamp, string>()
export const kampId = (c: Kamp) => KID.get(c) || ""
function kampIdler() { KID = kampIdleri(K.C) }
export function kampBul(id: string) {
  if (!id) return null
  const c = K.C.find(x => kampId(x) === id); if (c) return c
  const l = K.C.filter(x => x.kid === id); return l.length === 1 ? l[0] : null
}
export const kampSecili = () => kampBul(M.f.kamp)
const KUY = new Map<Kamp, NonNullable<ReturnType<Motor["uygBul"]>>[]>()
const kampUyg = (c: Kamp) => {
  if (!KUY.has(c)) KUY.set(c, c.st.filter(x => /uygulama/i.test(x))
    .map(x => K.UYGV.find(a => a.ad && new RegExp("\\b" + reEsc(fold(a.ad)) + "\\b").test(fold(x)))).filter((a): a is NonNullable<typeof a> => !!a))
  return KUY.get(c)!
}
// Ağın resmi "kampanyaya dahil istasyonlar" listesi var mı (istasyonlar.json → secili_aglar)?
export const kampListeli = (c: Kamp) => seciliKamp(c) && !!STATIC && (STATIC.secili_aglar || []).includes(kampKey(c))
// Kampanya bu istasyonda geçerli mi? Gün, başlangıç tarihi ve "kontrol" bakılmaz (filtre istasyonları her gün gösterir)
function kampSt(c: Kamp, s: HIst) {
  if (c.st.includes(ALL)) return true
  if ((K.NETC[s.brand] || []).includes(c)) return c.tip !== "ag" || (akimOk(c, s) && (!kampListeli(c) || (s.sk || []).includes(kampKey(c))))
  if (s.shellTrugo && c.tip !== "ag" && (K.NETC["Shell Recharge"] || []).includes(c)) return true
  const ua = kampUyg(c)
  return !!ua.length && ua.some(a => (a.aglar || []).some(x => K.agEsit(x.ag, s.brand) && K.desenOk(x.ad_desen, s)))
}
// Kampanyanın kısa değeri: "%20 indirim" → "%20", "75 TL bonus" → "75 TL"
export function kisaDeger(c: Kamp) {
  const b = String(c.big || ""), p = /%\s*(\d+(?:[.,]\d+)?)/.exec(b)
  if (p) return "%" + p[1]
  const m = /(\d[\d.,]*)\s*(TL|mil)(?![\p{L}])/iu.exec(b)
  return m ? `${m[1]} ${m[2]}` : b
}
export const kampAd = (c: Kamp) => `${pretty(c.kurum)} ${kisaDeger(c)}`
export function kampNot(c: Kamp) {
  const t = new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10), n: string[] = []
  if (gunlu(c)) n.push(`${gunTxt(c)} · bugün ${gunOk(c) ? "geçerli" : "geçerli değil"}`)
  if (c.bas && c.bas > t) n.push(c.bit === c.bas ? `Yalnızca ${dateTr(c.bas)}` : `${dateTr(c.bas)} başlıyor`)
  if (c.kontrol) n.push("Doğrulanıyor · indirim haritada uygulanmaz")
  if (c.st.includes(ALL)) n.push("Tüm istasyonlarda geçerli")
  if (c.arac && c.arac.length) n.push(`Yalnızca ${c.arac.join(" / ")} araçlara`)
  if (c.tip === "uygulama" && c.kart) n.push(`${pretty(c.kurum)} uygulaması + ${K.bankName(c.kart)} kartı`)
  else if (c.tip === "ag" && c.kisa && !gunlu(c) && !(c.arac && c.arac.length)) n.push(c.kisa)
  if (seciliKamp(c) && !kampListeli(c)) n.push("Resmi istasyon listesi yok · ağın tüm istasyonları")
  return n
}
export function kampUygula(id: string, odakla = true) {
  const c = kampBul(id)
  M.f.kamp = c ? kampId(c) : ""; M.shown = PAGE
  if (c) an("filtre", "kampanya: " + c.kurum)
  if (!M.map) { writeHash(); return }
  M.sel = null; M.group = null
  refresh(); writeHash()
  if (c && odakla) odak(false)
}
// Süzülmüş istasyonlar haritadaki alanda yoksa (ya da 3'ten azsa): hepsinin sınırına; çok geniş alana yayılıyorsa en yakınlara yaklaşılır
export function odak(zorla: boolean) {
  if (!M.map || !(M.f.kamp || M.f.q || M.f.uyg) || !M.filtered || !M.filtered.length || (!zorla && M.view.length >= Math.min(3, M.filtered.length))) return
  const ref = M.me || M.center, w = genis()
  const box = (l: { lat: number; lon: number }[]) => l.reduce((b, s) => [Math.min(b[0], s.lat), Math.min(b[1], s.lon), Math.max(b[2], s.lat), Math.max(b[3], s.lon)], [90, 180, -90, -180])
  let pts: { lat: number; lon: number }[] = M.filtered, b = box(pts)
  if (ref && dist({ lat: b[0], lon: b[1] }, { lat: b[2], lon: b[3] }) > 150000) {
    const l = M.filtered.map(s => [dist(ref, s), s] as const).sort((x, y) => x[0] - y[0]), lim = Math.max(2 * l[0][0], l[0][0] + 25000)
    pts = l.filter((x, i) => i < 10 && x[0] <= lim).map(x => x[1])
    b = box(M.me && dist(M.me, pts[0]) < 40000 ? [...pts, M.me] : pts)
  }
  const sheet = w ? 0 : Math.min(E.sheet?.offsetHeight || 0, (E.map?.clientHeight || 0) * .5)
  M.map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { paddingTopLeft: [w ? 434 : 24, 130], paddingBottomRight: [70, sheet + 24], maxZoom: 15, animate: false })
  refresh()
}
export function uygSec(id: string) {
  const yeni = M.f.uyg === id ? "" : id
  if (yeni) an("filtre", "uygulama: " + yeni)
  M.f.uyg = yeni; M.shown = PAGE; M.sel = null; refresh(); if (yeni) odak(false)
}
export const uygKampVar = (id: string) => K.C.some(c => c.tip === "uygulama" && c.kid === id && hazirK(c) && gunOk(c))
export const hazirK = (c: Kamp) => !c.kontrol && !(c.bas && c.bas > new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10))
export function akimSec(v: string) { an("filtre", "akım: " + v); if (M.f.akim.has(v)) M.f.akim.delete(v); else M.f.akim.add(v); M.shown = PAGE; renderMap() }
export function indSec(k: "kag" | "kbk" | "kuy") { an("filtre", k); M.f[k] = !M.f[k]; M.shown = PAGE; renderMap() }
export function markaSec(b: string) { an("filtre", "marka"); const s = M.f.brands; if (s.has(b)) s.delete(b); else s.add(b); M.shown = PAGE; renderMap() }
export function cevreSec(bit: number) { M.f.cevre ^= bit; if (M.f.cevre & bit) an("filtre", "yakında: " + bit); M.shown = PAGE; renderMap() }
export function tumSec(v: boolean) { M.f.tum = v; M.shown = PAGE; renderMap() }
export function aramaKaldir() { M.f.q = ""; M.mq = ""; M.shown = PAGE; refresh() }

/* ---------- Yol üstü ----------
   Üstteki arama kutusunda bir yer seçilir; listenin üstündeki yer kartında "Şarj istasyonlarıyla rota" ve sapma sınırı seçilince
   bulunulan yerden oraya giden karayolu /api/rota'dan alınır. Harita ve liste yalnızca sapması en fazla M.yol.kor metre olan
   istasyonları gösterir; liste yol sırasıyla. Yoldan 3 km'den fazla bir dakika çıkılırsa yol kendiliğinden yeniden hesaplanır. */
export const YOL_KOR = [250, 500, 1000, 2000, 5000, 10000]
const YOL_EN_COK = 10000 / 2 + 300
const yolAday = (r: [number, number], kor: number) => r[1] <= kor / 2 + 300
M.yolKor = YOL_KOR.includes(+(lsGet("wk.sapma") || 0)) ? +lsGet("wk.sapma")! : +(lsGet("wk.sapma") || 0) === 100 ? 250 : 500
export const korAd = (m: number) => m < 1000 ? `${m} m` : `${m / 1000} km`
export function yuAc() {
  if (!M.yol) { kapatHepsi(); yerYukle(); E.mq?.focus(); return }
  kapatHepsi(); M.yumAcik = true; degisti()
}
export function korSec(m: number, yerden: boolean) {
  M.yolKor = m; lsSet("wk.sapma", String(m))
  if (yerden) { degisti(); if (M.yer) yolKur(M.yer); return }
  if (M.yol) { M.yol.kor = M.yolKor; M.shown = PAGE; sapmaTumu(); refresh() }
  kapatHepsi()
}
// Son gidilen / aranan yerler (bu cihazda)
const yolSon = (): any[] => { try { const l = JSON.parse(localStorage.getItem("wk.yolson") || "[]"); return Array.isArray(l) ? l.filter(x => x && typeof x.ad === "string") : [] } catch { return [] } }
export function yolSonYer(): Yer[] {
  return yolSon().map((x): Yer | null => {
    if (Number.isFinite(x.lat) && Number.isFinite(x.lon)) return { ad: x.ad, alt: x.alt || "", tur: x.tur || "", lat: x.lat, lon: x.lon, son: true }
    const z = YER.l && YER.l.find(z => z.ad === x.ad && (z.il || "") === (x.il || ""))
    return z ? { ...yerYerel(z), son: true } : null
  }).filter((y): y is Yer => !!y)
}
function yolSonYaz(y: Yer) {
  const k = { ad: y.ad, alt: y.alt || "", tur: y.tur || "", lat: +y.lat.toFixed(5), lon: +y.lon.toFixed(5) }
  try { localStorage.setItem("wk.yolson", JSON.stringify([k, ...yolSon().filter(x => !(x.ad === k.ad && (x.alt || x.il || "") === k.alt))].slice(0, 6))) } catch { /* yok */ }
}
// Varış noktası: ilçenin ortası; il seçildiyse o ilin en çok istasyonu olan ilçesinin ortası
function yolHedef(y: YerKayit): [number, number] {
  if (y.il) return y.c
  const ilceler = YER.l!.filter(z => z.il === y.ad)
  return ilceler.length ? ilceler.reduce((a, z) => yerSay(z) > yerSay(a) ? z : a).c : y.c
}
export function yerYerel(z: YerKayit): Yer { const c = yolHedef(z); return { ad: z.ad, alt: z.il || "", tur: z.il ? "İlçe" : "İl", lat: c[0], lon: c[1], b: z.b } }
// Aranan yer: haritada iğne, listenin üstünde kart; liste o yerin çevresindeki istasyonlar
export function yerAc(y: Yer) {
  if (!y || !M.map) return
  an("filtre", "yer ara")
  M.mq = ""; E.mq?.blur(); aramaKapat(); M.srch = false
  M.sel = null; M.group = null; M.shown = PAGE; M.f.q = ""
  M.yer = y; M.korAc = false; M.yerMsg = null
  if (YU.yerMark) YU.yerMark.remove()
  YU.yerMark = L.marker([y.lat, y.lon], { interactive: false, keyboard: false, zIndexOffset: 2000,
    icon: L.divIcon({ className: "yerpin", html: `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#c-pin"/></svg>`, iconSize: [34, 34], iconAnchor: [17, 32] }) }).addTo(M.map)
  takipBirak()
  if (M.s === "peek") sheetDurum("half")
  const w = genis(), sheet = sheetH()
  const b = y.b || [y.lat - 0.012, y.lon - 0.016, y.lat + 0.012, y.lon + 0.016]
  M.map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { paddingTopLeft: [w ? 434 : 16, 72], paddingBottomRight: [16, sheet + 16], maxZoom: 15 })
  refresh(); listeBasi()
}
export function yerKapat() {
  M.yer = null; M.yerMsg = null; M.korAc = false
  if (YU.yerMark) { YU.yerMark.remove(); YU.yerMark = null }
}
export function yerKartKapat() { yerKapat(); M.shown = PAGE; refresh() }
export function rotaAc() { M.korAc = true; M.yerMsg = null; degisti() }
function yolMsg(t: string, bad?: boolean, sessiz?: boolean) {
  if (M.yer) { M.yerMsg = t ? { t, bad: !!bad } : null; degisti() }
  else if (!sessiz && t) setMsg(t)
}
export async function yolKur(y: Yer, o: { yenile?: boolean; oto?: boolean } = {}) {
  if (!y || YU.kuruluyor) return
  const hedef: [number, number] | null = Number.isFinite(y.lat) ? [y.lat, y.lon] : null, ad = y.ad
  if (!hedef) return
  YU.kuruluyor = true
  try {
    yolMsg("Konumun alınıyor…", false, true)
    await konumTaze()
    const bas = M.me
    if (!bas) { yolMsg("Rota bulunduğun yerden başlar: konumuna izin vermelisin.", true); return }
    if (dist(bas, { lat: hedef[0], lon: hedef[1] }) < 3000) { yolMsg(`${ad} zaten çok yakın (3 km'den az).`, true); return }
    yolMsg(o.yenile ? "" : "Yol hesaplanıyor…", false, true)
    an("filtre", o.oto ? "yol ustu oto yenile" : o.yenile ? "yol ustu yenile" : "yol ustu")
    let r: any = null
    const ac = new AbortController(), zt = setTimeout(() => ac.abort(), 12000)
    try {
      const x = await fetch(`/api/rota?a=${bas.lat.toFixed(4)},${bas.lon.toFixed(4)}&b=${hedef[0].toFixed(4)},${hedef[1].toFixed(4)}`, { signal: ac.signal })
      const j = x.ok ? await x.json() : null
      if (j && j.ok && Array.isArray(j.p) && j.p.length > 1) r = j
    } catch { /* düz hat */ } finally { clearTimeout(zt) }
    if (o.oto && !r) return
    const duz = !r
    const p: [number, number][] = r ? r.p : [[bas.lat, bas.lon], hedef]
    const yer: Yer = { ad, alt: y.alt || y.il || "", tur: y.tur || "", lat: hedef[0], lon: hedef[1] }
    const yol = { ad, yer, duz, km: r ? r.km : dist(bas, { lat: hedef[0], lon: hedef[1] }) / 1000, dk: r ? r.dk : null, p, kor: M.yolKor, menzil: o.yenile && M.yol ? M.yol.menzil : null } as Yol
    yol.alt = r && Array.isArray(r.alt) && r.alt.length > 1 ? r.alt.filter((x: any) => Array.isArray(x.p) && x.p.length > 1) : null
    if (yol.alt) { yolAltAd(yol.alt); yol.ai = 0 }
    yolHazirla(yol)
    yerKapat()
    M.yol = yol; M.sort = "yol"; M.sel = null; M.group = null; M.shown = PAGE
    yolSonYaz(yer)
    sapmaTumu()
    kapatHepsi()
    if (M.s === "peek") sheetDurum("half")
    if (o.yenile && M.takip) { yolCiz(false); takipMerkez(false) }
    else {
      yolCiz(true); M.takip = false
      clearTimeout(YU.takipT); YU.takipT = window.setTimeout(() => takipBasla(false), 3500)
    }
    refresh(); if (!o.oto) listeBasi()
    if (duz) setMsg("Yol bilgisi şu an alınamadı; istasyonlar düz hat boyunca gösteriliyor.")
    else if (o.oto) setMsg("Yoldan çıktığın için yol bulunduğun yerden yeniden hesaplandı.")
  } finally { YU.kuruluyor = false }
}
// Yolun her istasyona uzaklığı (bir kez, yol kurulunca): ızgara ile yalnızca yola yakın hücrelerdeki istasyonlar ölçülür
function yolHazirla(yol: Yol) {
  const p = yol.p, R = 111320, H = 0.1, kum = [0], seg = new Map<string, number[]>()
  for (let i = 1; i < p.length; i++) kum.push(kum[i - 1] + dist({ lat: p[i - 1][0], lon: p[i - 1][1] }, { lat: p[i][0], lon: p[i][1] }))
  for (let i = 0; i < p.length - 1; i++) {
    const [a1, o1] = p[i], [a2, o2] = p[i + 1], pad = 0.13
    for (let ci = Math.floor((Math.min(a1, a2) - pad) / H); ci <= Math.floor((Math.max(a1, a2) + pad) / H); ci++)
      for (let cj = Math.floor((Math.min(o1, o2) - pad) / H); cj <= Math.floor((Math.max(o1, o2) + pad) / H); cj++) {
        const k = ci + ":" + cj; (seg.get(k) || seg.set(k, []).get(k)!).push(i)
      }
  }
  const m = new Map<string, [number, number]>()
  for (const s of M.all) {
    const l = seg.get(Math.floor(s.lat / H) + ":" + Math.floor(s.lon / H)); if (!l) continue
    const kx = Math.cos(s.lat * Math.PI / 180) * R
    let enU = Infinity, enK = 0
    for (const i of l) {
      const [a1, o1] = p[i], [a2, o2] = p[i + 1]
      const x1 = (o1 - s.lon) * kx, y1 = (a1 - s.lat) * R, dx = (o2 - o1) * kx, dy = (a2 - a1) * R, LL = dx * dx + dy * dy
      let t = LL ? -(x1 * dx + y1 * dy) / LL : 0; t = t < 0 ? 0 : t > 1 ? 1 : t
      const u = Math.hypot(x1 + t * dx, y1 + t * dy)
      if (u < enU) { enU = u; enK = kum[i] + t * (kum[i + 1] - kum[i]) }
    }
    if (enU <= YOL_EN_COK) m.set(s.id, [enK, enU])
  }
  yol.m = m; yol.kum = kum; yol.sap = new Map()
  yolIlerle(yol)
}
// Bulunulan yerin yol üzerindeki karşılığı: yol.ilk = baştan kaç metre ilerlendi, yol.disari = yoldan 3 km'den uzakta
function yolIlerle(yol: Yol) {
  if (!yol || !yol.kum || !M.me) return
  const p = yol.p, R = 111320, me = M.me, kx = Math.cos(me.lat * Math.PI / 180) * R
  let enU = Infinity, enK = 0
  for (let i = 0; i < p.length - 1; i++) {
    const [a1, o1] = p[i], [a2, o2] = p[i + 1]
    const x1 = (o1 - me.lon) * kx, y1 = (a1 - me.lat) * R, dx = (o2 - o1) * kx, dy = (a2 - a1) * R, LL = dx * dx + dy * dy
    let t = LL ? -(x1 * dx + y1 * dy) / LL : 0; t = t < 0 ? 0 : t > 1 ? 1 : t
    const u = Math.hypot(x1 + t * dx, y1 + t * dy)
    if (u < enU) { enU = u; enK = yol.kum[i] + t * (yol.kum[i + 1] - yol.kum[i]) }
  }
  yol.disari = enU > 3000
  if (!yol.disari) yol.ilk = enK; else if (yol.ilk === undefined) yol.ilk = 0
}
export const yolIleriTxt = (m: number) => m < 150 ? "Yanında" : fmtKm(m)
export function yolYenile(oto = false) { if (M.yol && M.yol.yer) { kapatHepsi(); YU.yenT = Date.now(); yolKur(M.yol.yer, { yenile: true, oto }) } }
// Menzil: "şarjım şu kadar km daha gider" → yalnızca o kadar ilerideki istasyonlar. En sağ: varışa kadar (varsayılan)
const MENZIL_KM = [25, 50, 75, 100, 125, 150, 175, 200, 250, 300, 350, 400, 500, 600, 700, 800, 1000, 1200, 1500]
export const yolKalan = (y: Yol) => Math.max(0, (y.kum[y.kum.length - 1] - (y.ilk || 0)) / 1000)
export const menzilAdim = (y: Yol) => MENZIL_KM.filter(k => k < yolKalan(y) - 10)
export function menzilIndeks(y: Yol) {
  const a = menzilAdim(y)
  let i = y.menzil ? a.findIndex(k => k >= y.menzil!) : -1
  if (i < 0) { i = a.length; y.menzil = null }
  return i
}
export function menzilSec(i: number, son: boolean) {
  const y = M.yol; if (!y) return
  const a = menzilAdim(y)
  y.menzil = i >= a.length ? null : a[i]
  YMZ.surukle = !son; YMZ.ts = Date.now()
  degisti()
  clearTimeout(YMZ.t); YMZ.t = window.setTimeout(() => { M.shown = PAGE; refresh(); menzilOdak() }, son ? 0 : 180)
  if (son) an("filtre", "yol ustu menzil")
}
// Harita, bulunulan noktadan menzilin son noktasına (menzil seçilmemişse varışa) kadar olan yol parçasını gösterir
function menzilOdak(sigdir = true) {
  if (YU.mzMark) { YU.mzMark.remove(); YU.mzMark = null }
  const y = M.yol; if (!y || !M.map || !y.p || !y.kum) return
  const bas = y.ilk || 0, son = y.menzil ? Math.min(bas + y.menzil * 1000, y.kum[y.kum.length - 1]) : y.kum[y.kum.length - 1]
  const p: number[][] = [yolNokta(y, bas)]
  for (let i = 0; i < y.kum.length; i++) if (y.kum[i] > bas && y.kum[i] < son) p.push(y.p[i])
  const u = yolNokta(y, son); p.push(u)
  if (y.menzil) YU.mzMark = L.circleMarker([u[0], u[1]], { radius: 7, color: "#fff", weight: 3, fillColor: "#F59E0B", fillOpacity: 1, interactive: false }).addTo(M.map)
  if (!sigdir) return
  takipBirak()
  const la = p.map(x => x[0]), lo = p.map(x => x[1]), w = genis(), sheet = sheetH()
  YU.oto = true
  M.map.fitBounds([[Math.min(...la), Math.min(...lo)], [Math.max(...la), Math.max(...lo)]], { paddingTopLeft: [w ? 434 : 24, 175], paddingBottomRight: [40, sheet + 24], maxZoom: 14, animate: false })
  YU.oto = false
}
/* Sapma: istasyona uğrayıp aynı güzergâha geri dönmek yolu ne kadar uzatır (/api/sapma, OSRM). Yol kurulunca ya da sınır büyüyünce
   sınırın adaylarının hepsi için hesaplanır (40'arlı, en çok 3 istek aynı anda). yol.sap: id → [metre, saniye] | null (hesaplanıyor) | false */
const SAPMA_PAY = 5000
function yolNokta(yol: Yol, m: number) {
  const k = yol.kum, p = yol.p; m = Math.max(0, Math.min(m, k[k.length - 1]))
  let lo = 0, hi = k.length - 1
  while (hi - lo > 1) { const md = (lo + hi) >> 1; if (k[md] <= m) lo = md; else hi = md }
  const [a1, o1] = p[lo], [a2, o2] = p[hi], t = k[hi] > k[lo] ? (m - k[lo]) / (k[hi] - k[lo]) : 0
  const yon = (Math.atan2((o2 - o1) * Math.cos(a1 * Math.PI / 180), a2 - a1) * 180 / Math.PI + 360) % 360
  return [a1 + t * (a2 - a1), o1 + t * (o2 - o1), Math.round(yon)]
}
function sapmaTumu() {
  const yol = M.yol; if (!yol || yol.duz) return
  const iste = M.all.filter(s => { const r = yol.m.get(s.id); return r && yolAday(r, yol.kor) && !yol.sap.has(s.id) })
  const gruplar: HIst[][] = []
  for (let i = 0; i < iste.length; i += 40) gruplar.push(iste.slice(i, i + 40))
  iste.forEach(s => yol.sap.set(s.id, null))
  yol.bek = (yol.bek || 0) + iste.length; yol.top = (yol.top || 0) + iste.length
  let t = 0
  const yenile = () => { clearTimeout(t); t = window.setTimeout(() => { if (M.yol === yol) refresh() }, 250) }
  const isle = async () => {
    for (let grup; (grup = gruplar.shift());) {
      const l = grup.map(s => { const k = yol.m.get(s.id)![0], a = yolNokta(yol, k - SAPMA_PAY), b = yolNokta(yol, k + SAPMA_PAY)
        return [s.lat, s.lon, a[0], a[1], a[2], b[0], b[1], b[2]].map(v => Math.round(v * 1e5) / 1e5) })
      const j = await fetch("/api/sapma", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ l }) })
        .then(r => r.ok ? r.json() : null).catch(() => null)
      if (M.yol !== yol) return
      grup.forEach((s, n) => yol.sap.set(s.id, j && j.ok && Array.isArray(j.l) && Array.isArray(j.l[n]) ? j.l[n] as [number, number] : false))
      yol.bek! -= grup.length; yenile()
    }
  }
  for (let i = 0; i < 3; i++) isle()
  if (!iste.length) yenile()
}
export function sapmaTxt(s: HIst) {
  const yol = M.yol, r = yol && yol.sap ? yol.sap.get(s.id) : undefined
  if (!yol || yol.duz || r === false || r === undefined) return s.ys === null ? "" : s.ys < 150 ? "Yolun hemen yanında" : `Yola ${fmtKm(s.ys)}`
  if (r === null) return "Sapma hesaplanıyor…"
  if (r[0] < 50) return r[1] >= 90 ? `Yol uzamıyor · +${Math.round(r[1] / 60)} dk` : "Sapma yok"
  return `+${fmtKm(r[0])} · +${Math.max(1, Math.round(r[1] / 60))} dk sapma`
}
// Hesaplanan sapması sınırı geçmeyen aday; düz hatta ya da sapma alınamazsa yola düz uzaklıkla yaklaşık
const yolIcinde = (s: HIst) => {
  const y = M.yol!, r = y.m.get(s.id); if (!r || !yolAday(r, y.kor)) return false
  const ileri = r[0] - (y.ilk || 0)
  if (ileri < -1000 || (y.menzil && ileri > y.menzil * 1000)) return false
  const sp = y.duz ? false : y.sap.get(s.id)
  return Array.isArray(sp) ? sp[0] <= y.kor : sp === false ? r[1] * 2 <= y.kor : false
}
// Alternatif güzergâhlar (OSRM en çok 3): adları geçtikleri, ötekilerin geçmediği illerden ("Konya üzerinden")
function yolAltAd(alt: NonNullable<Yol["alt"]>) {
  const iller = YER.l ? YER.l.filter(y => !y.il).map(y => ({ ad: y.ad, c: yolHedef(y) })) : []
  const gecen = alt.map(a => {
    const nok = a.p.filter((_, i) => i % 3 === 0).concat([a.p[a.p.length - 1]]), out: { ad: string; i: number }[] = []
    nok.forEach((q, i) => { for (const il of iller) if (!out.some(x => x.ad === il.ad) && dist({ lat: q[0], lon: q[1] }, { lat: il.c[0], lon: il.c[1] }) < 15000) out.push({ ad: il.ad, i }) })
    return out
  })
  alt.forEach((a, k) => {
    const ayri = gecen[k].filter(x => !gecen.every((g, n) => n === k || g.some(z => z.ad === x.ad))).filter(x => gecen.some((g, n) => n !== k && !g.some(z => z.ad === x.ad)))
    a.ad = ayri.length ? ayri.slice(0, 2).map(x => x.ad).join(" · ") + " üzerinden" : `${k + 1}. güzergâh`
  })
}
export const sureAd = (dk: number) => dk >= 60 ? `${Math.floor(dk / 60)} sa${dk % 60 ? " " + (dk % 60) + " dk" : ""}` : `${dk} dk`
export function yolAltSec(i: number) {
  const o = M.yol; if (!o || !o.alt || !o.alt[i] || o.ai === i) return
  an("filtre", "yol ustu alternatif")
  const a = o.alt[i], yol = { ad: o.ad, yer: o.yer, duz: false, km: a.km, dk: a.dk, p: a.p, kor: o.kor, alt: o.alt, ai: i, menzil: o.menzil } as Yol
  yolHazirla(yol)
  M.yol = yol; M.sel = null; M.group = null; M.shown = PAGE
  sapmaTumu(); yolCiz(); refresh(); listeBasi()
}
function yolCiz(sigdir = true) {
  if (YU.katman) { YU.katman.remove(); YU.katman = null }
  if (!M.yol || !M.map) return
  const p = M.yol.p
  const altlar = (M.yol.alt || []).map((a, i) => i === M.yol!.ai ? null
    : L.polyline(a.p, { color: "#64748B", weight: 6, opacity: .45 }).on("click", e => { L.DomEvent.stop(e); yolAltSec(i) })).filter((x): x is L.Polyline => !!x)
  YU.katman = L.layerGroup([...altlar,
    L.polyline(p, { color: "#fff", weight: 9, opacity: .9, interactive: false }),
    L.polyline(p, { color: "#2563EB", weight: 5, opacity: .85, dashArray: M.yol.duz ? "8 10" : undefined, interactive: false }),
    L.circleMarker(p[p.length - 1], { radius: 7, color: "#fff", weight: 3, fillColor: "#211E19", fillOpacity: 1, interactive: false }),
  ]).addTo(M.map)
  menzilOdak(false)
  if (!sigdir) return
  const la = p.map(x => x[0]), lo = p.map(x => x[1]), w = genis(), sheet = sheetH()
  YU.oto = true
  M.map.fitBounds([[Math.min(...la), Math.min(...lo)], [Math.max(...la), Math.max(...lo)]], { paddingTopLeft: [w ? 434 : 24, 110], paddingBottomRight: [40, sheet + 24], animate: false })
  YU.oto = false
}
export function yolKaldir(yenile = true) {
  if (!M.yol) return
  M.yol = null; if (M.sort === "yol") M.sort = "yakin"
  if (YU.katman) { YU.katman.remove(); YU.katman = null }
  menzilOdak(false)
  takipBirak()
  if (yenile) { M.shown = PAGE; refresh() }
}
// Konum düğmesi: rotada takip düğmesidir
export function konumDugme() { if (M.yol && M.me) takipBasla(true); else locate(false) }

/* ---------- İstasyon çevresi (istasyonlar.json → "y": yakındaki tesislerin bit maskesi, OpenStreetMap) ---------- */
export const CEVRE: [number, string, string][] = [[1, "🛒", "Market"], [4, "🍽️", "Restoran"], [8, "☕", "Kafe"], [128, "sbk", "Starbucks"], [256, "kyb", "Köfteci Yusuf"],
  [16, "⛽", "Akaryakıt istasyonu"], [32, "🛍️", "AVM"], [64, "🕌", "Mescit"]]
export const ZINCIR: Record<string, [string, string]> = { starbucks: ["sbk", "Starbucks"], kofteciyusuf: ["kyb", "Köfteci Yusuf"], burgerking: ["🍔", "Burger King"], mcdonalds: ["🍔", "McDonald's"],
  kahvedunyasi: ["☕", "Kahve Dünyası"], kfc: ["🍗", "KFC"], popeyes: ["🍗", "Popeyes"], simitsarayi: ["🥯", "Simit Sarayı"], tavukdunyasi: ["🍗", "Tavuk Dünyası"],
  espressolab: ["☕", "Espressolab"], gloriajeans: ["☕", "Gloria Jean's"], caribou: ["☕", "Caribou"], mado: ["🍨", "Mado"], bigchefs: ["🍽️", "Big Chefs"],
  dominos: ["🍕", "Domino's"], pizzahut: ["🍕", "Pizza Hut"], littlecaesars: ["🍕", "Little Caesars"], subway: ["🥪", "Subway"], arbys: ["🥪", "Arby's"],
  sbarro: ["🍕", "Sbarro"], komagene: ["🌯", "Komagene"], baydoner: ["🌯", "BayDöner"], ustadonerci: ["🌯", "Usta Dönerci"], hdiskender: ["🍽️", "HD İskender"],
  dunkin: ["🍩", "Dunkin'"], coffy: ["☕", "Coffy"], bereketdoner: ["🌯", "Bereket Döner"], tchibo: ["☕", "Tchibo"], midpoint: ["🍽️", "Midpoint"] }
export const ZINCIR_UST = new Set(["starbucks", "kofteciyusuf"])
export const cevreSay = (y: number) => CEVRE.reduce((n, [bit]) => n + (y & bit ? 1 : 0), 0)

/* ---------- Yer arama ----------
   İl ve ilçeler anında (yerler.json; ilk odakta yüklenir), adres, işyeri, okul… /api/yer'den (Worker → Photon; 3 harften sonra,
   yazmaya ara verince). Sunucu alamazsa tarayıcı Photon'a doğrudan sorar. Kutu boşken son gidilen yerler. Enter ilk sonucu seçer. */
export const YER = { l: null as YerKayit[] | null, p: null as Promise<void> | null, son: [] as Yer[] }
export function yerYukle(): Promise<void> | null {
  if (YER.l || YER.p) return YER.p
  YER.p = fetch("/yerler.json").then(r => r.ok ? r.json() : Promise.reject(r.status)).then(j => {
    const sz = (x: string) => fold(x).split(/[\s-]+/).filter(Boolean)
    const l: YerKayit[] = j.iller.map((r: any) => ({ ad: r[0], il: "", c: [r[1], r[2]], b: r.slice(3, 7) }))
      .concat(j.ilceler.map((r: any) => ({ ad: r[0], il: j.iller[r[1]][0], c: [r[2], r[3]], b: r.slice(4, 8) })))
    l.forEach(y => { y.f = sz(y.ad); y.fi = sz(y.il); y.tam = fold(y.ad) })
    YER.l = l; degisti()
  }).catch(() => { YER.p = null })
  return YER.p
}
const yerSay = (y: YerKayit) => y.n ?? (y.n = M.all.reduce((n, s) => n + +(s.lat >= y.b[0] && s.lat <= y.b[2] && s.lon >= y.b[1] && s.lon <= y.b[3]), 0))
function yerBul(w: string[]) {
  if (!YER.l || !w.length || w.join("").length < 2) return []
  const bas = (l: string[], x: string) => l.some(t => t.startsWith(x)), q = w.join(" "), out: [number, number, YerKayit][] = []
  for (const y of YER.l) {
    if (!w.some(x => bas(y.f, x)) || !w.every(x => bas(y.f, x) || bas(y.fi, x))) continue
    out.push([y.tam === q ? 0 : 1, y.il ? 1 : 0, y])
  }
  return out.sort((a, b) => a[0] - b[0] || (a[0] ? yerSay(b[2]) - yerSay(a[2]) : a[1] - b[1])).slice(0, 5).map(x => x[2])
}
export function yerSec(i: number) { const y = YER.son[i]; if (y) { const { son: _s, ...yer } = y; yerAc(yer) } }
const YA = { c: new Map<string, Yer[] | false>(), t: 0, ac: null as AbortController | null, q: "", enter: false }
const PHOTON = "https://photon.komoot.io/api/"
const YER_KAT: [RegExp, string, ...string[]][] = [[/havaliman|havaalan|airport/, "aeroway:aerodrome", "havalimanı"], [/otogar|terminal/, "amenity:bus_station", "otogar", "terminal"],
  [/hastane/, "amenity:hospital", "hastane"], [/universite/, "amenity:university", "üniversite"], [/\bavm\b|alisveris merkez/, "shop:mall", "avm"],
  [/\bgar\b|tren istasyon/, "railway:station", "gar"], [/iskele|feribot/, "amenity:ferry_terminal", "iskele"], [/\botel\b|hotel/, "tourism:hotel", "otel"],
  [/stadyum|stadi\b/, "leisure:stadium", "stadyum"]]
const YER_TUR: Record<string, string> = { hospital: "Hastane", clinic: "Klinik", pharmacy: "Eczane", school: "Okul", university: "Üniversite", fuel: "Akaryakıt", restaurant: "Restoran",
  cafe: "Kafe", mall: "AVM", supermarket: "Market", hotel: "Otel", mosque: "Cami", place_of_worship: "İbadet yeri", park: "Park", stadium: "Stadyum",
  aerodrome: "Havalimanı", bus_station: "Otogar", bus_stop: "Durak", station: "İstasyon", ferry_terminal: "İskele", city: "Şehir", town: "İlçe",
  village: "Köy", suburb: "Mahalle", quarter: "Mahalle", neighbourhood: "Mahalle" }
function photonYer(f: any): Yer | null {
  const p = f.properties || {}, c = f.geometry && f.geometry.coordinates
  if (!Array.isArray(c) || (p.countrycode && p.countrycode !== "TR")) return null
  const sokak = p.street ? p.street + (p.housenumber ? " No:" + p.housenumber : "") : "", ad = p.name || sokak || p.district || p.city
  if (!ad) return null
  const alt: string[] = []; for (const x of [p.name ? sokak : "", p.locality, p.district, p.city, p.state]) if (x && x !== ad && !alt.includes(x)) alt.push(x)
  const tur = YER_TUR[p.osm_value] || (p.type === "street" || p.osm_key === "highway" ? "Yol" : "Yer")
  return { ad: String(ad).slice(0, 90), alt: alt.slice(-3).join(", "), tur, lat: c[1], lon: c[0] }
}
async function photonAra(q: string, ref: { lat: number; lon: number } | null, signal: AbortSignal) {
  const TR = "25.5,35.5,45,42.5", bias = ref ? `&lat=${ref.lat.toFixed(1)}&lon=${ref.lon.toFixed(1)}&location_bias_scale=0.3` : ""
  const cek = (u: string) => fetch(PHOTON + "?lang=default&" + u, { signal }).then(r => r.ok ? r.json() : null).then(j => j && Array.isArray(j.features) ? j.features : null).catch(() => null)
  const w = fold(q).split(/\s+/).filter(Boolean), kat = YER_KAT.find(k => k[0].test(w.join(" ")))
  const yalin = kat && !w.filter(x => !kat[0].test(x) && !/^(en|yakin|yakindaki|otobus|sehirlerarasi|uluslararasi|devlet)$/.test(x)).length
  const ist = [cek(`q=${encodeURIComponent(q)}&limit=12&bbox=${TR}${bias}`)]
  if (kat && yalin && ref) {
    const yer = [ref.lon - 0.8, ref.lat - 0.6, ref.lon + 0.8, ref.lat + 0.6].map(v => v.toFixed(1)).join(",")
    for (const k of kat.slice(2) as string[]) ist.push(cek(`q=${encodeURIComponent(k)}&limit=8&osm_tag=${kat[1]}&bbox=${yer}`))
  } else if (kat) ist.push(cek(`q=${encodeURIComponent(q)}&limit=8&osm_tag=${kat[1]}&bbox=${TR}${bias}`))
  const [genel, ...tur] = await Promise.all(ist)
  if (!genel && !tur.some(Boolean)) return null
  const turlu = tur.flatMap(l => (l || []).map(photonYer)).filter((y): y is Yer => !!y)
  if (yalin && ref) turlu.sort((a, b) => dist(ref, a) - dist(ref, b))
  const l: Yer[] = []
  for (const o of [...turlu, ...(genel || []).map(photonYer).filter((y: Yer | null): y is Yer => !!y)]) {
    if (o.lat < 35.5 || o.lat > 42.5 || o.lon < 25.5 || o.lon > 45) continue
    if (l.some(z => z.ad === o.ad && dist(z, o) < (o.tur === "Yol" ? 2000 : 300))) continue
    l.push(o); if (l.length >= 8) break
  }
  return l
}
function yerUzak(q: string) {
  const k = fold(q); if (YA.c.has(k) || k.length < 3) return
  if (YA.q === k && !YA.enter) return
  clearTimeout(YA.t); YA.q = k
  YA.t = window.setTimeout(() => {
    if (YA.ac) YA.ac.abort()
    const ac = YA.ac = new AbortController(), ref = M.me || M.center
    fetch(`/api/yer?q=${encodeURIComponent(q)}${ref ? `&lat=${ref.lat.toFixed(1)}&lon=${ref.lon.toFixed(1)}` : ""}`, { signal: ac.signal })
      .then(r => r.ok ? r.json() : null).catch(() => null)
      .then(j => j && j.ok && Array.isArray(j.l) ? j.l : ac.signal.aborted ? null : photonAra(q, ref, ac.signal))
      .then(l => {
        if (ac.signal.aborted) return
        YA.q = ""
        YA.c.set(k, Array.isArray(l) ? l.filter((y: Yer) => y && typeof y.ad === "string" && Number.isFinite(y.lat) && Number.isFinite(y.lon)) : false)
        YA.ac = null
        if (fold(M.mq.trim()) !== k) return
        degisti()
        if (YA.enter) { YA.enter = false; aramaHesap(); if (YER.son.length) yerSec(0) }
      })
  }, YA.enter ? 0 : 300)
}
// Arama sonuçları: { tur: "son" | "sonuc", l, durum } (durum: bekleniyor / yazı / bulunamadı)
export type AramaSonuc = { tur: "son" | "sonuc"; l: Yer[]; w: string[]; durum: string; aranıyor: boolean }
export function aramaHesap(): AramaSonuc {
  const q = M.mq.trim(), w = qWords(q)
  if (!w.length) { const son = YER.son = yolSonYer(); return { tur: "son", l: son, w, durum: "", aranıyor: false } }
  const yerel = yerBul(w).map(yerYerel)
  const k = fold(q), uz = YA.c.get(k)
  const uzak = (uz || []).filter(y => !yerel.some(z => fold(z.ad) === fold(y.ad) && dist(z, y) < 25000))
  const l = YER.son = [...yerel.slice(0, 4), ...uzak]
  const aranıyor = uz === undefined && k.length >= 3
  if (aranıyor) yerUzak(q)
  const durum = aranıyor || l.length ? "" : k.length < 3 ? "Aramak için biraz daha yaz." : uz === false ? "Arama şu an yapılamadı. Bir harf ekleyip silerek yeniden dene." : `“${q}” bulunamadı. Adresi, yerin adını ya da ilçeyi yaz.`
  return { tur: "sonuc", l, w, durum, aranıyor }
}
export function aramaYaz(v: string) {
  M.mq = v; YA.enter = false
  for (const [k, x] of YA.c) if (x === false) YA.c.delete(k)
  M.mqr = true; degisti()
}
export function aramaKapat() { M.mqr = false; if (document.activeElement !== E.mq) M.srch = false; degisti() }
export function aramaUygula() {
  const q = M.mq.trim(); if (!q) return
  aramaHesap()
  if (YER.son.length && (YA.c.has(fold(q)) || fold(q).length < 3)) return yerSec(0)
  YA.enter = true; yerUzak(q)
}
export function aramaTemizle() { M.mq = ""; if (M.f.q) { M.f.q = ""; refresh() } aramaKapat(); E.mq?.focus() }

/* ---------- Pencereler ---------- */
export function kapatHepsi() { M.filtreAcik = false; M.yumAcik = false; M.yardimAcik = false; degisti() }
export function filtreAc() { kapatHepsi(); M.mbAll = false; M.filtreAcik = true; degisti() }

/* ---------- İstasyon detayı: "Hangi uygulamayla?" (oturum boyunca hatırlanır) ---------- */
export const DUYG = { v: ssGet("wk.duyg") || "" }
export function duygSec(id: string) { DUYG.v = id; ssSet("wk.duyg", id); an("filtre", "detay uygulama"); degisti() }
