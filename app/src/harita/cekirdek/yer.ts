// Yer arama: il ve ilçeler anında (yerler.json), adres ve işyerleri tarayıcıdan Photon'a (lib/yerAra);
// kutu boşken kayıtlı yerler ve son gidilenler. Seçilen yer haritada iğneyle, listenin üstünde kartla gösterilir.
import { jsonOku, jsonYaz } from "@/lib/depo"
import { kayitliOku } from "@/lib/kayitliYer"
import type { HaritaIsareti, IsaretAyar } from "@/lib/vektorHarita"
import { mesafe } from "@/lib/konum"
import { fold } from "@/lib/metin"
import { an } from "@/lib/olay"
import { photonAra } from "@/lib/yerAra"
import { E, M, PAGE, degisti, genis, listeBasi, sheetDurum } from "./depo"
import { qWords } from "./hesap"
import { sigdir, takipBirak } from "./kamera"
import { refresh } from "./suzme"
import type { Yer, YerKayit } from "./tipler"

export const YER = {
  l: null as YerKayit[] | null,
  p: null as Promise<void> | null,
  son: [] as Yer[],
}

type YerDosyasi = {
  iller: (string | number)[][]
  ilceler: (string | number)[][]
}
const sozcukler = (x: string) =>
  fold(x)
    .split(/[\s-]+/)
    .filter(Boolean)
/** Dosya satırı: ad, (ilçede il sırası), enlem, boylam, sınır kutusu [güney, batı, kuzey, doğu]. */
const kayit = (ad: string, il: string, r: (string | number)[], i: number): YerKayit => ({
  ad,
  il,
  c: [+r[i], +r[i + 1]],
  b: r.slice(i + 2, i + 6).map(Number),
  f: sozcukler(ad),
  fi: sozcukler(il),
  tam: fold(ad),
})
function yerKayitlari(j: YerDosyasi): YerKayit[] {
  const iller = j.iller.map(r => kayit(String(r[0]), "", r, 1))
  const ilceler = j.ilceler.map(r => kayit(String(r[0]), String(j.iller[+r[1]][0]), r, 2))
  return [...iller, ...ilceler]
}

/** İl ve ilçe merkezleri (ilk odakta bir kez yüklenir). */
export function yerYukle(): Promise<void> | null {
  if (YER.l || YER.p) return YER.p
  YER.p = fetch("/yerler.json")
    .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((j: YerDosyasi) => {
      YER.l = yerKayitlari(j)
      degisti()
    })
    .catch(() => {
      YER.p = null
    })
  return YER.p
}

/**
 * Gösterilen alan, merkezin çevresinde ± derece (enlem, boylam). İlin sınırı değil şehir merkezi gösterilir:
 * il sınırına sığdırınca harita ilin ortasına (ör. Ankara'da Polatlı yakınına) ve çok uzağa gidiyordu.
 */
const MERKEZ_PAYI = { il: [0.05, 0.065], ilce: [0.03, 0.04] }
/** İl ya da ilçenin şehir merkezi. */
function yerYerel(z: YerKayit): Yer {
  const [la, lo] = z.c
  const [dLa, dLo] = z.il ? MERKEZ_PAYI.ilce : MERKEZ_PAYI.il
  return {
    ad: z.ad,
    alt: z.il || "",
    tur: z.il ? "İlçe" : "İl",
    lat: la,
    lon: lo,
    b: [la - dLa, lo - dLo, la + dLa, lo + dLo],
  }
}

/** Kayıtlı yerler (Ev, İşyeri, Okul…; bu cihazda). */
const kayitliYer = (): Yer[] =>
  kayitliOku().map(k => ({
    ad: k.ad,
    alt: k.alt,
    tur: "Kayıtlı yer",
    lat: k.lat,
    lon: k.lon,
    kay: k.tur,
  }))

const YOL_SON = "wk.yolson"
type SonKayit = {
  ad: string
  alt?: string
  tur?: string
  lat?: number
  lon?: number
  il?: string
}
const yolSon = (): SonKayit[] => {
  const l = jsonOku(YOL_SON)
  return Array.isArray(l) ? l.filter((x): x is SonKayit => !!x && typeof x.ad === "string") : []
}
/** Son gidilen / aranan yerler (bu cihazda). */
function yolSonYer(): Yer[] {
  return yolSon()
    .map((x): Yer | null => {
      if (Number.isFinite(x.lat) && Number.isFinite(x.lon))
        return {
          ad: x.ad,
          alt: x.alt || "",
          tur: x.tur || "",
          lat: Number(x.lat),
          lon: Number(x.lon),
          son: true,
        }
      const z = YER.l?.find(y => y.ad === x.ad && (y.il || "") === (x.il || ""))
      return z ? Object.assign(yerYerel(z), { son: true }) : null
    })
    .filter((y): y is Yer => !!y)
}
/** Arama kutusu boşken gösterilecek kayıtlı ya da son yer var mı. */
export const sonYerVar = () => kayitliOku().length > 0 || yolSonYer().length > 0
export function yolSonYaz(y: Yer) {
  const k = {
    ad: y.ad,
    alt: y.alt || "",
    tur: y.tur || "",
    lat: +y.lat.toFixed(5),
    lon: +y.lon.toFixed(5),
  }
  const ayni = (x: SonKayit) => x.ad === k.ad && (x.alt || x.il || "") === k.alt
  jsonYaz(YOL_SON, [k, ...yolSon().filter(x => !ayni(x))].slice(0, 6))
}

const yerSay = (y: YerKayit) =>
  (y.n ??= M.all.reduce((n, s) => n + +(s.lat >= y.b[0] && s.lat <= y.b[2] && s.lon >= y.b[1] && s.lon <= y.b[3]), 0))
/** İl / ilçe eşleşmeleri: tam ad önce, sonra istasyonu çok olan (illerde önce il). */
const bas = (l: string[], x: string) => l.some(t => t.startsWith(x))
function yerBul(w: string[]) {
  if (!YER.l || !w.length || w.join("").length < 2) return []
  const q = w.join(" ")
  const out: [number, number, YerKayit][] = []
  for (const y of YER.l)
    if (w.some(x => bas(y.f, x)) && w.every(x => bas(y.f, x) || bas(y.fi, x)))
      out.push([y.tam === q ? 0 : 1, y.il ? 1 : 0, y])
  return out
    .toSorted((a, b) => a[0] - b[0] || (a[0] ? yerSay(b[2]) - yerSay(a[2]) : a[1] - b[1]))
    .slice(0, 5)
    .map(x => x[2])
}

let yerIgnesi: HaritaIsareti | null = null
const YER_IGNE: IsaretAyar = {
  interactive: false,
  zIndexOffset: 2000,
  icon: {
    className: "yerpin",
    html: `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#s-pin"/></svg>`,
    iconSize: [40, 40],
    iconAnchor: [20, 38],
  },
}
/** Sınırı bilinmeyen yerde gösterilen alan: ± derece (enlem, boylam). */
const YER_PAYI = [0.012, 0.016]
/** Aranan yer: haritada iğne, listenin üstünde kart; liste o yerin çevresindeki istasyonlar. */
/** kayarak: false ise harita hemen oraya geçer (ardından gelen süzme eski alanla yapılmaz). */
export function yerAc(y: Yer, kayarak = true) {
  const map = M.map
  if (!map) return
  an("filtre", "yer ara")
  Object.assign(M, {
    mq: "",
    srch: false,
    sel: null,
    group: null,
    shown: PAGE,
    yer: y,
    korAc: false,
    yerMsg: null,
  })
  M.f = { ...M.f, q: "" }
  E.mq?.blur()
  aramaKapat()
  yerIgnesi?.remove()
  // Kayıtlı yerin kendi işareti haritada zaten var: üstüne ikinci iğne konmaz
  yerIgnesi = y.kay ? null : map.isaretEkle([y.lat, y.lon], YER_IGNE)
  takipBirak()
  // Telefonda alt pencere kapalı kalır: yer kartı ve "Listele" görünür, liste istenince tam açılır
  if (M.s !== "peek" && !genis()) sheetDurum("peek")
  const b = y.b || [y.lat - YER_PAYI[0], y.lon - YER_PAYI[1], y.lat + YER_PAYI[0], y.lon + YER_PAYI[1]]
  sigdir(
    [
      [b[0], b[1]],
      [b[2], b[3]],
    ],
    72,
    { maxZoom: 15, animate: kayarak },
  )
  refresh()
  listeBasi()
}
/** Rota planlama sayfasının bağlantısı: varış bu yer. */
export const rotaLink = (y: Yer) =>
  "/rota/#" +
  new URLSearchParams({
    b: `${y.lat.toFixed(5)},${y.lon.toFixed(5)}`,
    bad: y.ad,
    ...(y.tur ? { btur: y.tur } : {}),
  })

export function yerKapat() {
  M.yer = null
  M.yerMsg = null
  M.korAc = false
  yerIgnesi?.remove()
  yerIgnesi = null
}
export function yerKartKapat() {
  yerKapat()
  M.shown = PAGE
  refresh()
}
export function rotaAc() {
  M.korAc = true
  M.yerMsg = null
  degisti()
}

export function yerSec(i: number) {
  const y = YER.son[i]
  if (!y) return
  const { son: _son, ...yer } = y
  yerAc(yer)
}

/** Uzak arama (Photon): sonuç önbelleği, bekleyen istek ve Enter'a basıldı mı. */
const YA = {
  c: new Map<string, Yer[] | false>(),
  t: 0,
  ac: null as AbortController | null,
  q: "",
  enter: false,
}
const gecerliYer = (y: Yer) => typeof y?.ad === "string" && Number.isFinite(y.lat) && Number.isFinite(y.lon)
const YAZMA_ARASI_MS = 300
const YER_COZ_MS = 10_000

async function uzakAra(q: string, k: string) {
  YA.ac?.abort()
  const ac = (YA.ac = new AbortController())
  const l = await photonAra(q, { ref: M.me || M.center }, ac.signal).catch(() => null)
  if (ac.signal.aborted) return
  YA.q = ""
  YA.c.set(k, Array.isArray(l) ? l.filter(gecerliYer) : false)
  YA.ac = null
  if (fold(M.mq.trim()) !== k) return
  degisti()
  if (!YA.enter) return
  YA.enter = false
  aramaHesap()
  if (YER.son.length) yerSec(0)
}
function yerUzak(q: string) {
  const k = fold(q)
  if (YA.c.has(k) || k.length < 3 || (YA.q === k && !YA.enter)) return
  clearTimeout(YA.t)
  YA.q = k
  YA.t = window.setTimeout(() => void uzakAra(q, k), YA.enter ? 0 : YAZMA_ARASI_MS)
}

/**
 * İl / ilçeyle aynı adlı uzak sonuç tekrar sayılır: yakınındaysa aynı yer, "Yol" ise başka şehirdeki
 * "Ankara" adlı cadde (il / ilçe aranırken çıkması kafa karıştırıyor).
 */
const ayniAd = (z: Yer, y: Yer) => fold(z.ad) === fold(y.ad)

const EV_IS = new Set(["ev", "isyeri"])
/** Asistanda adı söylenen yer: aynı adlı kayıtlı yer, il / ilçe, yoksa adres araması; en uygunu önce. */
export async function yerCoz(ad: string): Promise<Yer[]> {
  await yerYukle()
  const w = qWords(ad.replaceAll(",", " "))
  const q = w.join(" ")
  const kay = kayitliYer().filter(k => fold(k.ad) === q)
  if (kay.length || EV_IS.has(q)) return kay
  const yerel = yerBul(w)
  // Tam adıyla söylenen il ya da ilçede ("Bursa", "Kadıköy, İstanbul") başka yer önerilmez
  const tam = yerel.filter(z => z.tam === q || `${z.tam} ${fold(z.il)}` === q)
  if (tam.length) return tam.map(yerYerel)
  const uz = await photonAra(ad, { ref: M.me || M.center }, AbortSignal.timeout(YER_COZ_MS)).catch(() => null)
  return [...yerel.map(yerYerel), ...(uz ?? []).filter(gecerliYer)].slice(0, 6)
}

export type AramaSonuc = {
  tur: "son" | "sonuc"
  l: Yer[]
  w: string[]
  durum: string
  araniyor: boolean
}

function sonYerler(): AramaSonuc {
  const kay = kayitliYer()
  YER.son = [...kay, ...yolSonYer().filter(y => !kay.some(k => k.ad === y.ad && mesafe(k, y) < 200))]
  return { tur: "son", l: YER.son, w: [], durum: "", araniyor: false }
}
function durumYazisi(q: string, k: string, uz: Yer[] | false | undefined) {
  if (k.length < 3) return "Aramak için biraz daha yaz."
  if (uz === false) return "Arama şu an yapılamadı. Bir harf ekleyip silerek yeniden dene."
  return `“${q}” bulunamadı. Adresi, yerin adını ya da ilçeyi yaz.`
}
/** Arama sonuçları: kutu boşken kayıtlı ve son yerler, yazınca eşleşen kayıtlı yerler, il / ilçeler ve adresler. */
export function aramaHesap(): AramaSonuc {
  const q = M.mq.trim()
  const w = qWords(q)
  if (!w.length) return sonYerler()
  const kayEs = kayitliYer().filter(k => fold(k.ad).startsWith(w.join(" ")))
  const yerel = yerBul(w).map(yerYerel)
  const k = fold(q)
  const uz = YA.c.get(k)
  const uzak = (uz || []).filter(y => !yerel.some(z => ayniAd(z, y) && (y.tur === "Yol" || mesafe(z, y) < 25_000)))
  YER.son = [...kayEs, ...yerel.slice(0, 4), ...uzak]
  const araniyor = uz === undefined && k.length >= 3
  if (araniyor) yerUzak(q)
  const durum = araniyor || YER.son.length ? "" : durumYazisi(q, k, uz)
  return { tur: "sonuc", l: YER.son, w, durum, araniyor }
}

export function aramaYaz(v: string) {
  M.mq = v
  YA.enter = false
  for (const [k, x] of YA.c) if (x === false) YA.c.delete(k)
  M.mqr = true
  degisti()
}
export function aramaKapat() {
  M.mqr = false
  if (document.activeElement !== E.mq) M.srch = false
  degisti()
}
/** Enter: sonuç hazırsa ilki seçilir, değilse uzak arama bitince. */
export function aramaUygula() {
  const q = M.mq.trim()
  if (!q) return
  aramaHesap()
  if (YER.son.length && (YA.c.has(fold(q)) || fold(q).length < 3)) return yerSec(0)
  YA.enter = true
  yerUzak(q)
}
export function aramaTemizle() {
  M.mq = ""
  if (M.f.q) {
    M.f = { ...M.f, q: "" }
    refresh()
  }
  aramaKapat()
  E.mq?.focus()
}
export function aramaKaldir() {
  M.f = { ...M.f, q: "" }
  M.mq = ""
  M.shown = PAGE
  refresh()
}
