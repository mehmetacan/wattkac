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
export type HamKayit = {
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

/** Ham kaydı istasyona çevirir; marka, kampanya motorunun eşleştirmesiyle bulunur. */
export function kayitOku(r: HamKayit, isletmeciler: string[], markaBul: MarkaBul): Istasyon {
  const operator = typeof r.p === "number" ? isletmeciler[r.p] : r.p
  const tags: Etiketler = {
    brand: r.b,
    operator,
    network: r.w,
    name: r.n,
    opening_hours: r.h,
    website: r.u,
  }
  const marka = markaBul(tags)
  const ad = r.n || ""
  const akimYok = !r.ac && !r.dc
  return {
    id: r.i,
    lat: r.a,
    lon: r.o,
    brand: marka.name,
    known: marka.known || (!!r.e && !!marka.name),
    epdk: r.q === "e",
    named: !!ad,
    name: ad || marka.name || "Şarj istasyonu",
    kw: r.k || null,
    types: r.t ? [...r.t] : [],
    hasAc: !!r.ac || (akimYok && adTuru(ad).ac),
    hasDc: !!r.dc || (akimYok && adTuru(ad).dc),
    tags,
    addr: r.ad || "",
    approx: KONUM_YAKLASIK.has(r.q ?? ""),
    official: r.q === "r",
    rl: !!r.rl,
    rk: !!r.rk,
    pr: r.pr || null,
    tesis: r.tesis || "",
    pasif: !!r.pasif || !!r.bakim,
    ariza: r.ariza || 0,
    prn: r.prn || "",
    cih: r.cih?.length ? r.cih : null,
    sk: r.sk || [],
    tz: r.tz || [],
    ts: r.ts || null,
    camp: [],
    count: r.c || null,
    eid: r.eid || null,
    y: r.y || 0,
    z: r.z?.length ? r.z : null,
  }
}

const birlesim = <T>(a: T[] | null, b: T[]) => [...new Set([...(a || []), ...b])]

/** Aynı istasyonun ikinci kaydını birincisine katar: bilinen bilgi kaybolmaz, eksikler tamamlanır. */
function kat(m: Istasyon, s: Istasyon) {
  m.hasAc ||= s.hasAc
  m.hasDc ||= s.hasDc
  if (s.pr) m.pr = { ...s.pr, ...m.pr }
  if (s.prn && !m.prn) m.prn = s.prn
  if (s.cih) m.cih = birlesim(m.cih, s.cih)
  if (s.eid && !m.eid) m.eid = s.eid
  m.y |= s.y
  if (s.z) {
    const enYakin = new Map(m.z || [])
    for (const [k, v] of s.z) if (!enYakin.has(k) || v < (enYakin.get(k) ?? Infinity)) enYakin.set(k, v)
    m.z = [...enYakin].toSorted((a, b) => a[1] - b[1])
  }
  if (s.sk.length) m.sk = birlesim(m.sk, s.sk)
  if (s.tz.length) m.tz = birlesim(m.tz, s.tz)
  if (s.ts && !m.ts) m.ts = s.ts
  if (m.pasif && !s.pasif) m.pasif = false
  m.kw = Math.max(m.kw || 0, s.kw || 0) || null
  for (const x of s.types) if (!m.types.includes(x)) m.types.push(x)
  m.count = (m.count || 0) + (s.count || 0) || null
  if (!m.named && s.named) {
    m.name = s.name
    m.named = true
  }
  if (!m.addr && s.addr) m.addr = s.addr
  m.tags = { ...s.tags, ...m.tags }
}

const AYNI_YER_M = 60
const hucre = (x: number) => Math.round(x * 1000)

/** Birbirine 60 m'den yakın, aynı ağın kayıtları tek istasyon olur (kaynaklar aynı istasyonu ayrı ayrı listeleyebiliyor). */
export function birlestir(liste: Istasyon[]): Istasyon[] {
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

/** Dosyadaki bütün kayıtlar: test kayıtları atılır, yinelenenler birleştirilir. */
export function istasyonlariOku(dosya: IstasyonDosyasi, markaBul: MarkaBul): Istasyon[] {
  const isletmeciler = dosya.isletmeciler || []
  const okunan = dosya.istasyonlar.map(r => kayitOku(r, isletmeciler, markaBul)).filter(s => !/^test\b/i.test(s.name))
  return birlestir(okunan)
}
