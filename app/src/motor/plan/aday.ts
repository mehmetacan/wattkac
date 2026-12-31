// Aday istasyonlar: sapma sınırı içinde, çalışan DC istasyonlar. Sapma önce yaklaşık (yola düz uzaklığın ~2,4 katı),
// /api/sapma yanıtı gelince gerçek.
import { yerMaskesi } from "@/lib/cevre"
import type { Fiyat, Istasyon } from "../veri"
import { at } from "./enerji"
import type { Aday, Ayar, Durum, Enerji, SapC, Yol } from "./tipler"
import { yolYonlu } from "./yol"

/** Gerçek sapma istenirken istasyondan önceki ve sonraki yol noktası, m. */
const SAPMA_PAY = 5000
const SAPMA_GRUP = 40
const SAPMA_ESZAMANLI = 3
const SAPMA_SURE_MS = 20_000
/** Yaklaşık sapma: yola düz uzaklığın katı. */
const YAKLASIK_KAT = 2.4
/** İstasyona girip park etmek, dk. */
const PARK_DK = 2
/** Fiyatı bilinen aday yoksa varsayılan kWh fiyatı, TL. */
const VARSAYILAN_FIYAT = 12
/** Yolda bir kez istenen yer için sapma sınırı en az bu kadardır, km: o yerler çoğu kez yolun hemen üstünde değildir. */
const MOLA_SAPMA = 3
/** Yolda bir kez istenen yerler (Durum.bir ve maskesindeki zincirler). */
type Istenen = Pick<Durum, "bir" | "zincir">
const YOK: Istenen = {}
/** Sapma sınırını genişleten yerler. */
export const genisYerler = (ay: Ayar, i: Istenen) => (ay.kesin ? YOK : i)
/** İstasyonun yakınındaki istenen yerler. */
const istenen = (s: Istasyon, { bir = 0, zincir }: Istenen) => yerMaskesi(s, zincir) & bir
/** İstasyonun sapma sınırı, m. */
const sapmaSiniri = (s: Istasyon, sap: number, i: Istenen) => (istenen(s, i) ? Math.max(sap, MOLA_SAPMA) : sap) * 1000

/** Yola yakın (sapma sınırının yarısı + 300 m), çalışan, tanınan DC istasyonun yol üstü yeri; değilse null. */
const ilkSuz = (y: Yol, s: Istasyon, sapM: number) => {
  const r = y.m.get(s.id)
  return r && r[1] <= sapM / 2 + 300 && s.hasDc && !s.pasif && s.known ? r : null
}

/** İstasyonun yanından duraksız geçiş anı, ms; yolda değilse yola çıkış. */
export const yoldaAn = (y: Yol, en: Enerji, ay: Ayar, s: Istasyon) => ay.t0 + at(en.T, y.m.get(s.id)?.[0] ?? 0) * 1000

type Secim = Istenen & {
  fiyat: (s: Istasyon) => Fiyat | null
  ay: Ayar
  sapC: SapC
  /** "Yalnızca kullandığım ağlar ve uygulamalar" seçiliyse istasyon süzgeci. */
  suz: ((s: Istasyon) => boolean) | null
  /** Haritadan "durak olarak ekle" ile seçilenler: sapma, güç ve ağ süzgecine bakılmadan aday olur. */
  zor?: Set<string>
}

/** Sapma (gerçek ya da yaklaşık), güç ve ağ süzgeci. */
function uygun(s: Istasyon, off: number, o: Secim) {
  const sapM = sapmaSiniri(s, o.ay.sap, genisYerler(o.ay, o))
  const g = o.sapC.get(s.id)
  if (Array.isArray(g) ? g[0] > sapM : off * YAKLASIK_KAT > sapM) return false
  if ((s.kw || 50) < o.ay.guc) return false
  return !o.suz || o.suz(s)
}

type Ham = { s: Istasyon; pos: number; off: number }

/** İstasyonun yol üstü yeri; zorlanan her durumda, diğeri süzgeçlerden geçerse. */
function yolYeri(y: Yol, s: Istasyon, o: Secim) {
  if (o.zor?.has(s.id)) return y.m.get(s.id)
  const r = ilkSuz(y, s, sapmaSiniri(s, o.ay.sap, genisYerler(o.ay, o)))
  return r && uygun(s, r[1], o) ? r : null
}

/** Aynı ağın aynı yerdeki (yaklaşık 150 m) cihazlarından en güçlüsü tek aday olur; zorlananlar ve istenen yerdekiler ayrı. */
function tekillestir(y: Yol, st: Istasyon[], o: Secim) {
  const byk = new Map<string, Ham>()
  for (const s of st) {
    const r = yolYeri(y, s, o)
    if (!r) continue
    const k = o.zor?.has(s.id)
      ? "z|" + s.id
      : s.brand + "|" + ((s.lat * 700) | 0) + "|" + ((s.lon * 550) | 0) + "|" + istenen(s, o)
    const eski = byk.get(k)
    if (!eski || (s.kw || 0) > (eski.s.kw || 0)) byk.set(k, { s, pos: r[0], off: r[1] })
  }
  return [...byk.values()]
}

function adayKur(h: Ham, o: Secim): Aday {
  const g = o.sapC.get(h.s.id)
  const gercek = Array.isArray(g)
  const det = gercek ? g[0] : Math.max(300, h.off * YAKLASIK_KAT)
  const detDk = gercek ? g[1] / 60 + PARK_DK : (det / 1000 / 40) * 60 + PARK_DK
  return { s: h.s, pos: h.pos, off: h.off, f: o.fiyat(h.s), kw: h.s.kw || 50, kwYok: !h.s.kw, det, detDk, v: 0, gercek }
}

/** Fiyatı bilinen adayların ortanca fiyatı. */
function ortanca(l: Aday[]) {
  const fy = l.flatMap(x => (x.f ? [x.f.v] : [])).toSorted((a, b) => a - b)
  return fy.length ? fy[fy.length >> 1] : VARSAYILAN_FIYAT
}

/** Yol sırasıyla adaylar; fiyatı bilinmeyenin plan fiyatı ortanca fiyattır. */
export function adaylar(y: Yol, st: Istasyon[], o: Secim): Aday[] {
  const l = tekillestir(y, st, o)
    .toSorted((a, b) => a.pos - b.pos)
    .map(h => adayKur(h, o))
  const orta = ortanca(l)
  for (const x of l) x.v = x.f ? x.f.v : orta
  return l
}

/** Plana kişinin eklediği istasyon: sapma ve güç sınırına bakılmadan, yol sırasındaki yerine. sapC: bilinen gerçek sapmalar. */
export function adayEkle(D: Durum, s: Istasyon, fiyat: Secim["fiyat"], sapC: SapC = new Map()): Durum {
  const zorla = new Set(D.zorla).add(s.id)
  const haric = new Set([...D.haric].filter(id => id !== s.id))
  if (D.ad.some(x => x.s.id === s.id)) return { ...D, zorla, haric }
  const yeni = adaylar(D.y, [s], { fiyat, ay: D.ay, sapC, suz: null, zor: zorla })
  return { ...D, zorla, haric, ad: [...D.ad, ...yeni].toSorted((a, b) => a.pos - b.pos) }
}

/** İstek satırı: istasyon, 5 km önceki ve sonraki yol noktası (yönleriyle). */
function sapmaSatiri(y: Yol, s: Istasyon) {
  const k = y.m.get(s.id)?.[0] ?? 0
  const a = yolYonlu(y, k - SAPMA_PAY)
  const b = yolYonlu(y, k + SAPMA_PAY)
  return [s.lat, s.lon, a[0], a[1], a[2], b[0], b[1], b[2]].map(v => Math.round(v * 1e5) / 1e5)
}

async function grupSapmasi(y: Yol, g: Istasyon[], sinyal: AbortSignal) {
  const ac = new AbortController()
  const t = setTimeout(() => ac.abort(), SAPMA_SURE_MS)
  const iptal = () => ac.abort()
  if (sinyal.aborted) ac.abort()
  else sinyal.addEventListener("abort", iptal, { once: true })
  const j = (await fetch("/api/sapma", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ l: g.map(s => sapmaSatiri(y, s)) }),
    signal: ac.signal,
  })
    .then(r => (r.ok ? r.json() : null))
    .catch(() => null)
    .finally(() => {
      clearTimeout(t)
      sinyal.removeEventListener("abort", iptal)
    })) as { ok?: boolean; l?: unknown[] } | null
  return j?.ok && Array.isArray(j.l) ? j.l : null
}

type SapmaIstegi = {
  /** Yoldan en fazla sapma, km. */
  sap: number
  istenen: Istenen
  /** Kişinin eklediği duraklar: sınıra bakılmadan sorulur. */
  zor?: Set<string>
  sapC: SapC
  haber: (kalan: number) => void
  sinyal: AbortSignal
}

/** Adayların gerçek sapması (40'lık gruplar, aynı anda 3 istek); her grup bitince kalan grup sayısı bildirilir. */
export async function sapmaAl(y: Yol, st: Istasyon[], o: SapmaIstegi) {
  const sorulur = (s: Istasyon) =>
    o.zor?.has(s.id) ? y.m.has(s.id) : ilkSuz(y, s, sapmaSiniri(s, o.sap, o.istenen)) !== null
  const iste = st.filter(s => !o.sapC.has(s.id) && sorulur(s))
  if (!iste.length) return
  const gr: Istasyon[][] = []
  for (let i = 0; i < iste.length; i += SAPMA_GRUP) gr.push(iste.slice(i, i + SAPMA_GRUP))
  let kalan = gr.length
  o.haber(kalan)
  const isle = async (): Promise<void> => {
    const g = gr.shift()
    if (!g) return
    const l = await grupSapmasi(y, g, o.sinyal)
    if (o.sinyal.aborted) return
    g.forEach((s, n) => o.sapC.set(s.id, Array.isArray(l?.[n]) ? (l[n] as [number, number]) : false))
    o.haber(--kalan)
    return isle()
  }
  await Promise.all(Array.from({ length: SAPMA_ESZAMANLI }, isle))
}
