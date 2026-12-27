// Bağlantılı (faceted) filtreler: bölüm içinde VEYA, bölümler arasında VE. Her bölümün sayıları öteki bölümlerin
// seçimleri uygulanmış kümeden, haritadaki alanda hesaplanır. Liste, haritanın görünen alanındaki istasyonlardır.
import type { Istasyon } from "@/motor/veri"
import { cevreSay, cevreUygun, tesisUygun } from "@/lib/cevre"
import { mesafe } from "@/lib/konum"
import { trSira } from "@/lib/metin"
import { E, M, PAGE, altPanel, degisti, genis, motor, tutamak } from "./depo"
import { ekDisi } from "./ek"
import { campKinds, istUyg, prep, qOk, qWords, stationMine, type Turler } from "./hesap"
import { renderMarkers } from "./isaret"
import { kampSecili, kampSt } from "./kampanya"
import { listeHazirla } from "./liste"
import { oneriBul } from "./oneri"
import type { Filtre, HIst, Sayim, Siralama } from "./tipler"
import { yolGecti, yolIcinde } from "./yolHesap"

/** Masaüstünde listenin kapladığı sol şerit, piksel. */
export const YAN_PANEL = 414
export const HIZLI_KW = 120

const hizli = (s: Istasyon) => s.hasDc && (s.kw || 0) >= HIZLI_KW

/** İstasyon seçili akım sınıflarından birinde mi: ac, dc (120 kW altı), hpc (DC+). */
export const akimUyar = (akim: ReadonlySet<string>, s: Istasyon) =>
  (akim.has("ac") && s.hasAc) || (akim.has("dc") && s.hasDc && !hizli(s)) || (akim.has("hpc") && hizli(s))

/** Haritanın listeyle örtülmeyen alanı içinde mi sınayan işlev. */
function alanSinayici() {
  const map = M.map
  const el = E.map
  if (!map || !el) return () => false
  const w = genis()
  const p1 = map.containerPointToLatLng([w ? YAN_PANEL : 0, 0])
  const p2 = map.containerPointToLatLng([el.clientWidth, el.clientHeight - (w ? 0 : tutamak())])
  const n = Math.max(p1.lat, p2.lat)
  const g = Math.min(p1.lat, p2.lat)
  const b = Math.min(p1.lng, p2.lng)
  const d = Math.max(p1.lng, p2.lng)
  return (s: HIst) => s.lat <= n && s.lat >= g && s.lon >= b && s.lon <= d
}

type Kosul = {
  a: boolean
  u: boolean
  i: boolean
  q: boolean
  alan: boolean
  k: () => Turler
}

/** Seçili uygulamalar ve (uygulaması listede olmayan) ağlar. */
type Secim = Pick<Filtre, "uyg" | "brands">
const YOK: ReadonlySet<string> = new Set()
const secimVar = (f: Secim) => f.uyg.size + f.brands.size > 0

/** Seçili uygulamalardan en az biriyle istasyonda şarj başlatılabiliyor mu. */
const uygOk = (s: HIst, f: Secim) => !secimVar(f) || f.brands.has(s.brand) || [...f.uyg].some(id => istUyg(s, id))

/** İstasyonun ağı seçili mi: ağın kendisi ya da kendi uygulaması. */
const agSecili = (s: HIst, f: Secim) =>
  f.brands.has(s.brand) || motor.K.uygulamalar.some(a => f.uyg.has(a.id) && a.ag && motor.K.agEsit(a.ag, s.brand))

/** Uygulama indirimi var mı; şarj ağının kendi indirimi de sayılır (ağın uygulamasıyla şarjda geçerli). */
function uygIndirimi(s: HIst, k: Turler, f: Secim) {
  if (!secimVar(f)) return k.ua.length > 0 || k.ag.length > 0
  return k.ua.some(c => !!c.kid && f.uyg.has(c.kid)) || (k.ag.length > 0 && agSecili(s, f))
}

function suzgec() {
  const f = M.f
  const qw = f.q ? qWords(f.q) : null
  const ind = f.kbk || f.kuy
  const akimOk = (s: HIst) => akimUyar(f.akim, s)
  const indOk = (s: HIst, k: Turler, sec: Secim) => (f.kbk && k.bk.length > 0) || (f.kuy && uygIndirimi(s, k, sec))
  return {
    f,
    qw,
    ind,
    akimOk,
    indOk,
    kc: kampSecili(),
    alan: alanSinayici(),
  }
}
type Suzgec = ReturnType<typeof suzgec>

/** Seçili kampanya ya da "bana uygun" filtresi istasyonu dışarıda bırakıyor mu. */
const disarida = (x: Suzgec, s: HIst) =>
  (x.kc && !kampSt(x.kc, s)) || (x.f.bana && !stationMine(s)) || (!!x.f.ek && ekDisi(x.f.ek, s))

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
    u: uygOk(s, x.f),
    i: !x.ind || x.indOk(s, k(), x.f),
    q: !x.qw || qOk(s, x.qw),
    alan,
    k,
  }
}

type Toplam = {
  say: Sayim
  uc: Map<string, number>
  bc: Map<string, number>
  zc: Map<string, number>
}

/** Akım, indirim ve uygulama bölümlerinin hepsine uyuyor mu. */
const tamam = (o: Kosul) => o.a && o.i && o.u

const artir = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) || 0) + 1)

/** Her restoran ve kafe zincirinin, tek başına seçilse haritadaki alanda kaç istasyon göstereceği. */
function zincirSayimi(x: Suzgec, s: HIst, o: Kosul, zc: Map<string, number>) {
  if (!s.z || !(tamam(o) && o.alan && o.q && tesisUygun(s, x.f))) return
  for (const [k] of s.z) artir(zc, k)
}

function akimSayimi(s: HIst, o: Kosul, say: Sayim) {
  if (!(o.i && o.u)) return
  if (s.hasAc) say.ac++
  if (s.hasDc) say[hizli(s) ? "hpc" : "dc"]++
}

function indirimSayimi(x: Suzgec, s: HIst, o: Kosul, say: Sayim) {
  if (!(o.a && o.u)) return
  const k = o.k()
  say.kag += +(k.ag.length > 0)
  say.kbk += +(k.bk.length > 0)
  say.kuy += +uygIndirimi(s, k, x.f)
}

/** Her uygulamanın ve ağın, tek başına seçilse kaç istasyon göstereceği. */
function uygulamaSayimi(x: Suzgec, s: HIst, o: Kosul, t: Toplam) {
  if (!o.a) return
  const olur = (sec: Secim) => !x.ind || x.indOk(s, o.k(), sec)
  for (const id of motor.K.uygIdleri(s)) if (olur({ uyg: new Set([id]), brands: YOK })) artir(t.uc, id)
  if (s.known && olur({ uyg: YOK, brands: new Set([s.brand]) })) artir(t.bc, s.brand)
}

/** Haritanın görünen alanındaki istasyonu, öteki bölümlerin seçimlerine uyduğu her bölümün sayısına ekler. */
function alanSayimi(x: Suzgec, s: HIst, o: Kosul, t: Toplam) {
  t.say.all++
  akimSayimi(s, o, t.say)
  indirimSayimi(x, s, o, t.say)
  uygulamaSayimi(x, s, o, t)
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
  const t: Toplam = { say: bos(), uc: new Map(), bc: new Map(), zc: new Map() }
  const pre: HIst[] = []
  const fil: HIst[] = []
  const list: HIst[] = []
  for (const s of M.all) {
    const o = kosullar(x, s, t.say)
    if (!o) continue
    zincirSayimi(x, s, o, t.zc)
    if (!cevreUygun(s, x.f)) continue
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
/** Yol üstünde yol sırası, değilse uzaklık. */
const yakinlik: Karsilastir = (x, y) => (M.yol ? (x.yk ?? 0) - (y.yk ?? 0) : x.d - y.d)
/** Değeri olmayanlar sona; eşitlikte yakın olan önce. */
const gore =
  (f: (s: HIst) => number | null, yon = 1): Karsilastir =>
  (x, y) => {
    const a = f(x)
    const b = f(y)
    if (a === null || b === null) return +(a === null) - +(b === null) || yakinlik(x, y)
    return yon * (a - b) || yakinlik(x, y)
  }
const fiyat = (s: HIst) => s.final
const kartli = (s: HIst) => (s.deal ? s.deal.v : s.final)
const SIRALAMA: Record<Siralama, Karsilastir> = {
  yol: yakinlik,
  yakin: yakinlik,
  ucuz: gore(fiyat),
  pahali: gore(fiyat, -1),
  guc: (x, y) => (y.kw || 0) - (x.kw || 0) || yakinlik(x, y),
  kamp: gore(kartli),
}

/** Seçili sıralamayla: istasyonların uzaklığı ve fiyatı önceden hesaplanmış olmalı. */
export const sirali = (l: HIst[]) => l.toSorted(SIRALAMA[M.sort])

/**
 * Başka bölüm açıkken haritanın boyutu 0'dır: o sırada görünen alan hesaplanırsa liste ve işaretler boşalır.
 * Gizliyken istenen hesap ve odaklama saklanır, bölüm yeniden görününce yapılır.
 */
const bekleyen = { hesap: false, odak: false }
const gizli = () => !E.map?.clientWidth

/** Harita bölümü yeniden göründü: gizliyken istenen hesap ve odaklama şimdi yapılır. */
export function bekleyeniYap() {
  const { hesap, odak: odakla } = bekleyen
  bekleyen.hesap = bekleyen.odak = false
  if (hesap) refresh()
  if (odakla) odak(false)
}

/** Süzgeç dışında kalan istasyonun kartı kapanır; yolda yanından geçilen açık kalır, geride olduğu yazar. */
function acikKart() {
  const s = M.byId.get(M.sel ?? "")
  if (s && (M.filtered.includes(s) || (M.yol && yolGecti(M.yol, s.id)))) prep(s)
  else M.sel = null
}

/** Süzgeç başka olsaydı uyacak istasyonlar; açık süzgeç değişmez. */
function dene(f: Filtre) {
  const eski = M.f
  M.f = f
  const { fil } = sayVeSuz(suzgec())
  M.f = eski
  return fil
}

/** Yolda sonuç kalmadıysa öneri; sapmalar hesaplanırken henüz belli değildir. */
const oneriHesap = ({ yol }: typeof M) => (yol && !yol.bek && !M.filtered.length ? oneriBul(yol, M.f, dene) : null)

/** Filtreleri, sayıları, listeyi ve işaretleri yeniden hesaplar. */
export function refresh() {
  if (!M.map || !E.map) return
  if (gizli()) {
    bekleyen.hesap = true
    return
  }
  const { t, pre, fil, list } = sayVeSuz(suzgec())
  M.pre = pre
  M.filtered = fil
  M.oneri = oneriHesap(M)
  M.cnt = t.say
  M.uygCnt = t.uc
  M.zincirCnt = t.zc
  M.brands = [...t.bc].toSorted((x, y) => y[1] - x[1] || trSira(x[0], y[0]))
  for (const s of list) prep(s)
  if (M.sort === "yol" || M.sort === "yakin") M.sort = M.yol ? "yol" : "yakin"
  M.view = sirali(list)
  M.hesap++
  acikKart()
  renderMarkers()
  listeHazirla()
  degisti()
}

/** Bağlantılı filtre: seçili değil ve sayısı 0 ise devre dışı. */
export const kapali = (k: keyof Sayim, on: boolean) => !on && !!M.cnt && !M.cnt[k]
const mFiltreSay = () =>
  M.f.akim.size +
  +M.f.kbk +
  +M.f.kuy +
  +M.f.bana +
  +M.f.tum +
  M.f.uyg.size +
  M.f.brands.size +
  +!!M.f.kamp +
  cevreSay(M.f.cevre) +
  M.f.zincir.size +
  +!!M.f.ek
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
  if (!(M.f.kamp || M.f.q || M.f.bana || secimVar(M.f)) || !M.filtered.length) return false
  return zorla || M.view.length < Math.min(3, M.filtered.length)
}

/** Süzülmüş istasyonları kapsayan kutu; çok geniş alana yayılmışsa yalnızca en yakınları (ve konum). */
function odakKutusu() {
  const b = kutu(M.filtered)
  if (mesafe({ lat: b[0], lon: b[1] }, { lat: b[2], lon: b[3] }) <= GENIS_ALAN_M) return b
  const pts = enYakinlar(M.me || M.center)
  return kutu(M.me && mesafe(M.me, pts[0]) < 40000 ? [...pts, M.me] : pts)
}

/** Süzülmüş istasyonlar haritadaki alanda yoksa (ya da 3'ten azsa) haritayı onlara getirir; hepsi: süzgeç olmasa da. */
export function odak(zorla: boolean, hepsi = false) {
  const map = M.map
  if (map && gizli()) bekleyen.odak = true
  if (!map || gizli() || !(hepsi ? M.filtered.length : odakGerek(zorla))) return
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
