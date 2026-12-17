// Bağlantılı (faceted) filtreler: bölüm içinde VEYA, bölümler arasında VE. Her bölümün sayıları öteki bölümlerin
// seçimleri uygulanmış kümeden, haritadaki alanda hesaplanır. Liste, haritanın görünen alanındaki istasyonlardır.
import { CEVRE, cevreSay } from "@/lib/cevre"
import { mesafe } from "@/lib/konum"
import { trSira } from "@/lib/metin"
import { E, M, PAGE, TUTAMAK_PX, altPanel, degisti, genis, motor } from "./depo"
import { campKinds, istUyg, prep, qOk, qWords, stationMine, type Turler } from "./hesap"
import { renderMarkers } from "./isaret"
import { kampSecili, kampSt } from "./kampanya"
import { listeHazirla } from "./liste"
import type { HIst, Sayim, Siralama } from "./tipler"
import { yolIcinde } from "./yolHesap"

/** Masaüstünde listenin kapladığı sol şerit, piksel. */
export const YAN_PANEL = 414
const HIZLI_KW = 120

const hizli = (s: HIst) => s.hasDc && (s.kw || 0) >= HIZLI_KW

/** Haritanın listeyle örtülmeyen alanı içinde mi sınayan işlev. */
function alanSinayici() {
  const map = M.map
  const el = E.map
  if (!map || !el) return () => false
  const w = genis()
  const p1 = map.containerPointToLatLng([w ? YAN_PANEL : 0, 0])
  const p2 = map.containerPointToLatLng([el.clientWidth, el.clientHeight - (w ? 0 : TUTAMAK_PX)])
  const n = Math.max(p1.lat, p2.lat)
  const g = Math.min(p1.lat, p2.lat)
  const b = Math.min(p1.lng, p2.lng)
  const d = Math.max(p1.lng, p2.lng)
  return (s: HIst) => s.lat <= n && s.lat >= g && s.lon >= b && s.lon <= d
}

type Kosul = {
  a: boolean
  b: boolean
  u: boolean
  i: boolean
  q: boolean
  alan: boolean
  k: () => Turler
}

/** Uygulama indirimi var mı; şarj ağının kendi indirimi de sayılır (ağın uygulamasıyla şarjda geçerli). */
const uygIndirimi = (k: Turler, uid?: string) =>
  uid ? k.ua.some(c => c.kid === uid) : k.ua.length > 0 || k.ag.length > 0

function suzgec() {
  const f = M.f
  const qw = f.q ? qWords(f.q) : null
  const ind = f.kbk || f.kuy
  const akimOk = (s: HIst) =>
    (f.akim.has("ac") && s.hasAc) || (f.akim.has("dc") && s.hasDc && !hizli(s)) || (f.akim.has("hpc") && hizli(s))
  const indOk = (k: Turler, uid?: string) => (f.kbk && k.bk.length > 0) || (f.kuy && uygIndirimi(k, uid))
  const cevreOk = (s: HIst) => !f.cevre || (s.y & f.cevre) === f.cevre
  return {
    f,
    qw,
    ind,
    akimOk,
    indOk,
    cevreOk,
    kc: kampSecili(),
    alan: alanSinayici(),
  }
}
type Suzgec = ReturnType<typeof suzgec>

/** Seçili kampanya ya da "bana uygun" filtresi istasyonu dışarıda bırakıyor mu. */
const disarida = (x: Suzgec, s: HIst) => (x.kc && !kampSt(x.kc, s)) || (x.f.bana && !stationMine(s.brand))

/**
 * Bölüm sayılarına hiç girmeyen istasyonları eler (yol dışı, tanımsız, kampanya ya da "bana uygun" dışı).
 * Kalan istasyon için haritanın görünen alanında olup olmadığını, elenen için null döndürür.
 */
function onSuzgec(x: Suzgec, s: HIst, say: Sayim): boolean | null {
  if (M.yol && !yolIcinde(M.yol, s)) return null
  const alan = M.yol ? true : x.alan(s)
  if (!s.known && !x.f.tum) {
    if (alan) say.unk++
    return null
  }
  return disarida(x, s) ? null : alan
}

/** İstasyonun filtre bölümlerine uyup uymadığı; filtre dışı kalan istasyonda null. */
function kosullar(x: Suzgec, s: HIst, say: Sayim): Kosul | null {
  const alan = onSuzgec(x, s, say)
  if (alan === null) return null
  let t: Turler | null = null
  const k = () => (t ??= campKinds(s))
  return {
    a: !x.f.akim.size || x.akimOk(s),
    b: !x.f.brands.size || x.f.brands.has(s.brand),
    u: !x.f.uyg || istUyg(s, x.f.uyg),
    i: !x.ind || x.indOk(k(), x.f.uyg),
    q: !x.qw || qOk(s, x.qw),
    alan,
    k,
  }
}

type Toplam = {
  say: Sayim
  uc: Map<string, number>
  bc: Map<string, number>
  cv: Record<number, number>
}

/** Akım, indirim, uygulama ve marka bölümlerinin hepsine uyuyor mu. */
const tamam = (o: Kosul) => o.a && o.i && o.u && o.b

function cevreSayimi(x: Suzgec, s: HIst, o: Kosul, cv: Record<number, number>) {
  if (!(tamam(o) && s.y && x.cevreOk(s))) return
  for (const [bit] of CEVRE) if (s.y & bit) cv[bit] = (cv[bit] || 0) + (o.alan && o.q ? 1 : 0)
}

function akimSayimi(s: HIst, o: Kosul, say: Sayim) {
  if (!(o.i && o.u && o.b)) return
  if (s.hasAc) say.ac++
  if (s.hasDc) say[hizli(s) ? "hpc" : "dc"]++
}

function indirimSayimi(x: Suzgec, o: Kosul, say: Sayim) {
  if (!(o.a && o.u && o.b)) return
  const k = o.k()
  say.kag += +(k.ag.length > 0)
  say.kbk += +(k.bk.length > 0)
  say.kuy += +uygIndirimi(k, x.f.uyg)
}

const artir = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) || 0) + 1)

function uygulamaSayimi(x: Suzgec, s: HIst, o: Kosul, uc: Map<string, number>) {
  if (!(o.a && o.i && o.b)) return
  for (const id of motor.K.uygIdleri(s)) if (!x.ind || x.indOk(o.k(), id)) artir(uc, id)
}

/** Haritanın görünen alanındaki istasyonu, öteki bölümlerin seçimlerine uyduğu her bölümün sayısına ekler. */
function alanSayimi(x: Suzgec, s: HIst, o: Kosul, t: Toplam) {
  t.say.all++
  akimSayimi(s, o, t.say)
  indirimSayimi(x, o, t.say)
  uygulamaSayimi(x, s, o, t.uc)
  if (o.a && o.i && o.u && s.known) artir(t.bc, s.brand)
}

const bos = (): Sayim => ({
  all: 0,
  unk: 0,
  ac: 0,
  dc: 0,
  hpc: 0,
  kag: 0,
  kbk: 0,
  kuy: 0,
})

function sayVeSuz(x: Suzgec) {
  const t: Toplam = { say: bos(), uc: new Map(), bc: new Map(), cv: {} }
  const pre: HIst[] = []
  const fil: HIst[] = []
  const list: HIst[] = []
  for (const s of M.all) {
    const o = kosullar(x, s, t.say)
    if (!o) continue
    cevreSayimi(x, s, o, t.cv)
    if (!x.cevreOk(s)) continue
    const gorunur = o.alan && o.q
    if (tamam(o)) {
      pre.push(s)
      if (o.q) fil.push(s)
      if (gorunur) list.push(s)
    }
    if (gorunur) alanSayimi(x, s, o, t)
  }
  return { t, pre, fil, list }
}

type Karsilastir = (x: HIst, y: HIst) => number
/** Değeri olmayanlar sona; eşitlikte yakın olan önce. */
const gore =
  (f: (s: HIst) => number | null, yon = 1): Karsilastir =>
  (x, y) => {
    const a = f(x)
    const b = f(y)
    if (a === null || b === null) return +(a === null) - +(b === null) || x.d - y.d
    return yon * (a - b) || x.d - y.d
  }
const fiyat = (s: HIst) => s.final
const kartli = (s: HIst) => (s.deal ? s.deal.v : s.final)
const SIRALAMA: Record<Siralama, Karsilastir> = {
  yol: (x, y) => (x.yk ?? 0) - (y.yk ?? 0),
  yakin: (x, y) => x.d - y.d,
  ucuz: gore(fiyat),
  pahali: gore(fiyat, -1),
  guc: (x, y) => (y.kw || 0) - (x.kw || 0) || x.d - y.d,
  kamp: gore(kartli),
}

/** Filtreleri, sayıları, listeyi ve işaretleri yeniden hesaplar. */
export function refresh() {
  if (!M.map || !E.map) return
  const { t, pre, fil, list } = sayVeSuz(suzgec())
  M.pre = pre
  M.filtered = fil
  M.cnt = t.say
  M.uygCnt = t.uc
  M.cvCnt = t.cv
  M.brands = [...t.bc].toSorted((x, y) => y[1] - x[1] || trSira(x[0], y[0]))
  for (const s of list) prep(s)
  if (M.sort === "yol" && !M.yol) M.sort = "yakin"
  M.view = list.toSorted(SIRALAMA[M.sort])
  M.hesap++
  if (M.sel && !M.filtered.some(s => s.id === M.sel)) M.sel = null
  renderMarkers()
  listeHazirla()
  degisti()
}

/** Bağlantılı filtre: seçili değil ve sayısı 0 ise devre dışı. */
export const kapali = (k: keyof Sayim, on: boolean) => !on && !!M.cnt && !M.cnt[k]
export const mFiltreSay = () =>
  M.f.akim.size +
  +M.f.kbk +
  +M.f.kuy +
  +M.f.bana +
  +M.f.tum +
  +!!M.f.uyg +
  M.f.brands.size +
  +!!M.f.kamp +
  cevreSay(M.f.cevre) +
  +!!M.yol
export const mFiltreVar = () => !!(mFiltreSay() || M.f.q)

type Kutu = [number, number, number, number]
const kutu = (l: { lat: number; lon: number }[]) =>
  l.reduce<Kutu>(
    (b, s) => [Math.min(b[0], s.lat), Math.min(b[1], s.lon), Math.max(b[2], s.lat), Math.max(b[3], s.lon)],
    [90, 180, -90, -180],
  )
const GENIS_ALAN_M = 150_000

/** Çok geniş alana yayılmış sonuçlarda en yakın (en çok 10) istasyon. */
function enYakinlar(ref: { lat: number; lon: number }) {
  const l = M.filtered.map(s => [mesafe(ref, s), s] as const).toSorted((x, y) => x[0] - y[0])
  const sinir = Math.max(2 * l[0][0], l[0][0] + 25000)
  return l.filter((x, i) => i < 10 && x[0] <= sinir).map(x => x[1])
}

/** Kampanya, arama ya da uygulama süzgecinin sonuçları haritadaki alanda yoksa (ya da 3'ten azsa) true. */
function odakGerek(zorla: boolean) {
  if (!(M.f.kamp || M.f.q || M.f.uyg) || !M.filtered.length) return false
  return zorla || M.view.length < Math.min(3, M.filtered.length)
}

/** Süzülmüş istasyonları kapsayan kutu; çok geniş alana yayılmışsa yalnızca en yakınları (ve konum). */
function odakKutusu() {
  const b = kutu(M.filtered)
  if (mesafe({ lat: b[0], lon: b[1] }, { lat: b[2], lon: b[3] }) <= GENIS_ALAN_M) return b
  const pts = enYakinlar(M.me || M.center)
  return kutu(M.me && mesafe(M.me, pts[0]) < 40000 ? [...pts, M.me] : pts)
}

/** Süzülmüş istasyonlar haritadaki alanda yoksa (ya da 3'ten azsa) haritayı onlara getirir. */
export function odak(zorla: boolean) {
  const map = M.map
  if (!map || !odakGerek(zorla)) return
  const b = odakKutusu()
  const w = genis()
  map.fitBounds(
    [
      [b[0], b[1]],
      [b[2], b[3]],
    ],
    {
      paddingTopLeft: [w ? YAN_PANEL + 20 : 24, 130],
      paddingBottomRight: [70, altPanel() + 24],
      maxZoom: 15,
      animate: false,
    },
  )
  refresh()
}

/** Listeyi baştan gösterir (filtre değişince). */
export function bastan() {
  M.shown = PAGE
  refresh()
}
