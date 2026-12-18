// İstasyon verisi (site/istasyonlar.json): ham kayıtların okunması ve aynı yerdeki aynı ağ kayıtlarının birleştirilmesi.
import { mesafe } from "@/lib/konum"
import type { Kamp } from "./kampanya"

/** Saat aralıklı fiyat: "bas"–"bit" arasında TL/kWh; `etiket` bitiş saatinin gösterilen yazımı (ör. "04:59"). */
export type SaatliFiyat = {
  bas: string
  bit: string
  v: number
  etiket?: string
}

/** istasyonlar.json'daki bir kaydın alanları (kısa adlar dosya boyutu için). */
type HamKayit = {
  i: string
  a: number
  o: number
  b?: string
  p?: string | number
  w?: string
  n?: string
  h?: string
  u?: string
  e?: unknown
  q?: string
  k?: number
  t?: string[]
  ac?: unknown
  dc?: unknown
  ad?: string
  rl?: unknown
  rk?: unknown
  pr?: { ac?: number; dc?: number }
  tesis?: string
  pasif?: unknown
  bakim?: unknown
  ariza?: number
  prn?: string
  cih?: (string | number)[]
  sk?: string[]
  tz?: string[]
  ts?: Record<string, SaatliFiyat[]>
  c?: number
  eid?: string
  y?: number
  z?: [string, number][]
}

/** istasyonlar.json dosyasının kendisi. */
export type IstasyonDosyasi = {
  istasyonlar: HamKayit[]
  isletmeciler?: string[]
  secili_aglar?: string[]
  resmi_kaynaklar?: Record<string, { cekildi?: string }>
}

export type Etiketler = {
  brand?: string
  operator?: string
  network?: string
  name?: string
  opening_hours?: string
  website?: string
}

/** Okunmuş istasyon. Kampanya alanları (camp, viaShell, gunDisi, shellTrugo) kampanya motoru tarafından doldurulur. */
export type Istasyon = {
  id: string
  lat: number
  lon: number
  brand: string
  known: boolean
  epdk: boolean
  named: boolean
  name: string
  kw: number | null
  types: string[]
  hasAc: boolean
  hasDc: boolean
  tags: Etiketler
  addr: string
  approx: boolean
  official: boolean
  rl: boolean
  rk: boolean
  pr: { ac?: number; dc?: number } | null
  tesis: string
  pasif: boolean
  ariza: number
  prn: string
  /** Anlık durum için ağın cihaz kimlikleri. */
  cih: (string | number)[] | null
  /** Seçili istasyon kampanyalarının anahtarları (kampKey). */
  sk: string[]
  /** Saatli tarife listeleri. */
  tz: string[]
  /** İstasyona özel saatli fiyatlar (akım türü → aralıklar). */
  ts: Record<string, SaatliFiyat[]> | null
  camp: Kamp[]
  viaShell?: Kamp[]
  gunDisi?: Kamp[]
  shellTrugo?: boolean
  count: number | null
  /** EPDK kayıt kimliği (anlık durum). */
  eid: string | null
  /** Yakındaki tesislerin bit maskesi (bkz. harita/cevre.ts). */
  y: number
  /** Yakındaki zincir restoran ve kafeler: [anahtar, metre]. */
  z: [string, number][] | null
}

type MarkaBul = (t: Etiketler) => { name: string; known: boolean }

const adTuru = (n: string) => ({
  dc: /(^|[^a-z])dc([^a-z]|$)/i.test(n),
  ac: /(^|[^a-z])ac([^a-z]|$)/i.test(n),
})
const KONUM_YAKLASIK = new Set(["i", "m"])

/** Boş değerler (0, "", undefined) null olur. */
const yoksaNull = <T>(x: T | undefined) => x || null
const doluListe = <T>(l: T[] | undefined) => (l?.length ? l : null)

function etiketler(r: HamKayit, isletmeciler: string[]): Etiketler {
  return {
    brand: r.b,
    operator: typeof r.p === "number" ? isletmeciler[r.p] : r.p,
    network: r.w,
    name: r.n,
    opening_hours: r.h,
    website: r.u,
  }
}

/** Akım türü kayıtta yoksa istasyon adından ("... DC") çıkarılır. */
function akimlar(r: HamKayit, ad: string) {
  const tahmin = !r.ac && !r.dc ? adTuru(ad) : { ac: false, dc: false }
  return { hasAc: !!r.ac || tahmin.ac, hasDc: !!r.dc || tahmin.dc }
}

/** Anlık durum, fiyat ve çevre alanları. */
function ekAlanlar(r: HamKayit) {
  return {
    pr: yoksaNull(r.pr),
    ariza: r.ariza || 0,
    prn: r.prn || "",
    cih: doluListe(r.cih),
    sk: r.sk || [],
    tz: r.tz || [],
    ts: yoksaNull(r.ts),
    count: yoksaNull(r.c),
    eid: yoksaNull(r.eid),
    y: r.y || 0,
    z: doluListe(r.z),
  }
}

/** Marka, bilinen ağ mı (EPDK'de kayıtlı ve markası bulunan da bilinir) ve gösterilen ad. */
function kimlik(r: HamKayit, marka: { name: string; known: boolean }) {
  const ad = r.n || ""
  return {
    brand: marka.name,
    known: marka.known || (!!r.e && !!marka.name),
    named: !!ad,
    name: ad || marka.name || "Şarj istasyonu",
  }
}

/** Ham kaydı istasyona çevirir; marka, kampanya motorunun eşleştirmesiyle bulunur. */
function kayitOku(r: HamKayit, isletmeciler: string[], markaBul: MarkaBul): Istasyon {
  const tags = etiketler(r, isletmeciler)
  const ad = r.n || ""
  return {
    id: r.i,
    lat: r.a,
    lon: r.o,
    ...kimlik(r, markaBul(tags)),
    epdk: r.q === "e",
    kw: yoksaNull(r.k),
    types: r.t ? [...r.t] : [],
    ...akimlar(r, ad),
    tags,
    addr: r.ad || "",
    approx: KONUM_YAKLASIK.has(r.q ?? ""),
    official: r.q === "r",
    rl: !!r.rl,
    rk: !!r.rk,
    tesis: r.tesis || "",
    pasif: !!r.pasif || !!r.bakim,
    camp: [],
    ...ekAlanlar(r),
  }
}

const birlesim = <T>(a: T[] | null, b: T[]) => [...new Set([...(a || []), ...b])]
const enBuyuk = (a: number | null, b: number | null) => Math.max(a || 0, b || 0) || null
const toplam = (a: number | null, b: number | null) => (a || 0) + (b || 0) || null

/** Yakındaki zincirlerin her biri için en kısa mesafe. */
function yakinlar(a: [string, number][] | null, b: [string, number][]) {
  const enYakin = new Map(a || [])
  for (const [k, v] of b) if (v < (enYakin.get(k) ?? Infinity)) enYakin.set(k, v)
  return [...enYakin].toSorted((x, y) => x[1] - y[1])
}

/** Eksik tekil alanlar ikinci kayıttan tamamlanır. */
function eksikleriTamamla(m: Istasyon, s: Istasyon) {
  if (s.pr) m.pr = { ...s.pr, ...m.pr }
  if (s.prn && !m.prn) m.prn = s.prn
  if (s.eid && !m.eid) m.eid = s.eid
  if (s.ts && !m.ts) m.ts = s.ts
}

function adTamamla(m: Istasyon, s: Istasyon) {
  if (!m.addr && s.addr) m.addr = s.addr
  if (!m.named && s.named) {
    m.name = s.name
    m.named = true
  }
}

function listeleriBirlestir(m: Istasyon, s: Istasyon) {
  if (s.cih) m.cih = birlesim(m.cih, s.cih)
  if (s.z) m.z = yakinlar(m.z, s.z)
  if (s.sk.length) m.sk = birlesim(m.sk, s.sk)
  if (s.tz.length) m.tz = birlesim(m.tz, s.tz)
  for (const x of s.types) if (!m.types.includes(x)) m.types.push(x)
}

/** Aynı istasyonun ikinci kaydını birincisine katar: bilinen bilgi kaybolmaz, eksikler tamamlanır. */
function kat(m: Istasyon, s: Istasyon) {
  m.hasAc ||= s.hasAc
  m.hasDc ||= s.hasDc
  m.y |= s.y
  m.pasif &&= s.pasif
  m.kw = enBuyuk(m.kw, s.kw)
  m.count = toplam(m.count, s.count)
  eksikleriTamamla(m, s)
  adTamamla(m, s)
  listeleriBirlestir(m, s)
  m.tags = { ...s.tags, ...m.tags }
}

const AYNI_YER_M = 60
const hucre = (x: number) => Math.round(x * 1000)

/** Birbirine 60 m'den yakın, aynı ağın kayıtları tek istasyon olur (kaynaklar aynı istasyonu ayrı ayrı listeleyebiliyor). */
function birlestir(liste: Istasyon[]): Istasyon[] {
  const izgara = new Map<string, Istasyon[]>()
  const sonuc: Istasyon[] = []
  const komsu = (s: Istasyon) => {
    const ca = hucre(s.lat)
    const co = hucre(s.lon)
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const o of izgara.get(`${ca + i}:${co + j}`) || [])
          if (o.brand === s.brand && mesafe(o, s) < AYNI_YER_M) return o
    return null
  }
  for (const s of liste) {
    const m = komsu(s)
    if (m) {
      kat(m, s)
      continue
    }
    sonuc.push(s)
    const k = `${hucre(s.lat)}:${hucre(s.lon)}`
    const l = izgara.get(k)
    if (l) l.push(s)
    else izgara.set(k, [s])
  }
  return sonuc
}

const parcaOku = (dosya: IstasyonDosyasi, kayitlar: HamKayit[], markaBul: MarkaBul) =>
  kayitlar.map(r => kayitOku(r, dosya.isletmeciler || [], markaBul)).filter(s => !/^test\b/i.test(s.name))

/** Dosyadaki bütün kayıtlar: test kayıtları atılır, yinelenenler birleştirilir. */
export function istasyonlariOku(dosya: IstasyonDosyasi, markaBul: MarkaBul): Istasyon[] {
  return birlestir(parcaOku(dosya, dosya.istasyonlar, markaBul))
}

const PARCA = 2000
/** istasyonlariOku'nun parça parça çalışanı: her parçadan sonra `ara` beklenir (sayfa dokunuşlara yanıt verebilsin). */
export async function istasyonlariParcaliOku(dosya: IstasyonDosyasi, markaBul: MarkaBul, ara: () => Promise<unknown>) {
  const okunan: Istasyon[] = []
  // Parçalar bilerek sırayla işlenir: amaç paralellik değil, her parçadan sonra ana iş parçacığını bırakmak
  const parca = async (i: number): Promise<void> => {
    if (i >= dosya.istasyonlar.length) return
    okunan.push(...parcaOku(dosya, dosya.istasyonlar.slice(i, i + PARCA), markaBul))
    await ara()
    return parca(i + PARCA)
  }
  await parca(0)
  return birlestir(okunan)
}
