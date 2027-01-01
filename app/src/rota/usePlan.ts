// Planın durumu: yol, aday istasyonlar, gerçek sapmalar, kullanıcının durak değişiklikleri ve en iyi plan.
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { durumIste } from "@/motor/durum"
import { adaylar, genisYerler, alternatif, at, avmEngeli, coz, enerji, net, sapmaAl, yoldaAn } from "@/motor/plan"
import type { Ayar, Durum, Plan, SapC, Tur, Yol } from "@/motor/plan"
import type { Arac, Istasyon, Veri } from "@/motor/veri"
import { yerMaskesi } from "@/lib/cevre"
import { KOSULSUZ, rotaIstegiOku, type Kosul } from "@/lib/rotaIstegi"
import { trGunBasi } from "@/lib/trSaat"

/** Haritadan eklenen (zorla) ve plandan çıkarılan (haric) istasyonlar. */
export type Secim = { zorla: Set<string>; haric: Set<string> }
const BOS: Secim = { zorla: new Set(), haric: new Set() }

/** Asistandan gelen istekteki duraklar ve istenmeyen istasyonlar. */
function ilkSecim(): Secim {
  const r = rotaIstegiOku()
  return { zorla: new Set(r?.zorla), haric: new Set(r?.haric) }
}

const ekle = (s: Set<string>, id: string) => new Set(s).add(id)
function cikar(s: Set<string>, id: string) {
  const n = new Set(s)
  n.delete(id)
  return n
}
const durakEkle = (s: Secim, id: string): Secim => ({ zorla: ekle(s.zorla, id), haric: cikar(s.haric, id) })
/** "Yoldayım": istenmeyenler ve ileride kalan seçilmiş duraklar korunur. */
const GECILDI_M = 2000
const kalanSecim = (s: Secim, y: Yol): Secim => ({
  haric: s.haric,
  zorla: new Set([...s.zorla].filter(id => (y.m.get(id)?.[0] ?? 0) > GECILDI_M)),
})
const durakCikar = (s: Secim, id: string): Secim => ({ zorla: cikar(s.zorla, id), haric: ekle(s.haric, id) })

/** Gerçek sapma önbelleği (yalnızca eklenir) ve her yeni grupta artan sürümü. */
type Sapma = { c: SapC; n: number }
const yeniSapma = (): Sapma => ({ c: new Map(), n: 0 })

/** Plan çıkmadıysa: ilk istasyona başlangıç şarjıyla güvenli ulaşılamıyorsa o istasyonun yeri, km. */
function ulasilamayan(D: Durum) {
  const ilk = D.ad.find(x => !D.haric.has(x.s.id))
  if (!ilk) return null
  const sapE = (ilk.det / 1000) * D.en.taban * 0.85 * D.en.gOrt
  const v = D.ay.s0 - ((at(D.en.E, ilk.pos) + sapE / 2) / net(D.a)) * 100
  return v < Math.min(D.ay.si, Math.max(1, Math.floor(D.ay.s0 / 2))) ? Math.round(ilk.pos / 1000) : null
}

/** Yolun 8 km yakınındaki çalışan DC istasyonlar (plan haritasındaki küçük noktalar). */
function yolYakini(st: Istasyon[], yol: Yol) {
  return st.filter(s => {
    const r = yol.m.get(s.id)
    return !!r && r[1] <= 8000 && s.hasDc && !s.pasif && s.known
  })
}

/** Sapma sınırı, km ve onu genişleten yerler. */
type Genis = { sap: number; istenen: ReturnType<typeof genisYerler>; zor: Set<string> }
/** Adayların gerçek sapmasını ister; sapma sınırı büyüyünce yeni adaylar için de. Yeni yolda önbellek sıfırlanır. */
function useSapma(veri: Veri | null, yol: Yol | null, { sap, istenen, zor }: Genis) {
  const [sapma, setSapma] = useState(yeniSapma)
  const [bek, setBek] = useState(0)
  const c = sapma.c
  useEffect(() => {
    if (!veri || !yol) return
    const ac = new AbortController()
    const haber = (k: number) => {
      if (ac.signal.aborted) return
      setBek(k)
      setSapma(s => ({ c: s.c, n: s.n + 1 }))
    }
    sapmaAl(yol, veri.st, { sap, istenen, zor, sapC: c, haber, sinyal: ac.signal }).finally(() => {
      if (!ac.signal.aborted) setBek(0)
    })
    return () => ac.abort()
  }, [veri, yol, sap, istenen, zor, c])
  const sifirla = useCallback(() => setSapma(yeniSapma()), [])
  return { sapma, bek, sifirla }
}

/** Plan durumunu kuran girdiler. */
type Girdi = {
  veri: Veri | null
  arac: Arac | null
  ay: Ayar
  yol: Yol | null
  secim: Secim
  sapma: Sapma
  kosul: Kosul
}

/** Ağ süzgeci ve "her durakta" koşulu birlikte; ikisi de yoksa null. */
function suzgec(ag: ((s: Istasyon) => boolean) | null, { her, zincir }: Kosul) {
  if (!her) return ag
  return (s: Istasyon) => (yerMaskesi(s, zincir) & her) === her && (!ag || ag(s))
}

const GUN_MS = 86_400_000
/** Söylenen mola saatinin bu yolculuktaki anı; geçtiyse ertesi gün. */
function molaAni(dk: number | undefined, t0: number) {
  if (dk === undefined) return undefined
  const t = trGunBasi(t0) + dk * 60_000
  return t < t0 ? t + GUN_MS : t
}

type Kurulum = Pick<Girdi, "ay" | "secim" | "kosul"> & {
  veri: Veri
  arac: Arac
  yol: Yol
  sapC: SapC
  suz: ((s: Istasyon) => boolean) | null
}
/** Verilen yolun plana hazır durumu. */
function durumKur({ veri, arac, ay, yol, secim, sapC, kosul, suz }: Kurulum): Durum {
  const { zorla, haric } = secim
  const { bir, zincir, yer: mola } = kosul
  const saat = molaAni(kosul.saat, ay.t0)
  const en = enerji(arac, yol, ay)
  const ad = adaylar(yol, veri.st, {
    fiyat: s => veri.fiyat(s, yoldaAn(yol, en, ay, s)),
    ay,
    sapC,
    suz: suzgec(suz, kosul),
    zor: zorla,
    bir,
    zincir,
  })
  return { andaki: veri.fiyat, a: arac, y: yol, en, ad, ay, zorla, haric, bir, zincir, mola, saat }
}

function useDurum({ veri, arac, ay, yol, secim, sapma, kosul }: Girdi) {
  const agOzet = useMemo(() => (veri ? veri.motor.agOzet() : { bos: true, adlar: [], ek: 0 }), [veri])
  const agSuz = ay.ag && !agOzet.bos
  const suz = useMemo(() => (veri && agSuz ? veri.motor.kullandigim() : null), [veri, agSuz])
  const D = useMemo<Durum | null>(() => {
    if (!veri || !yol || !arac) return null
    return durumKur({ veri, arac, ay, yol, secim, sapC: sapma.c, kosul, suz })
  }, [veri, yol, arac, ay, secim, suz, sapma, kosul])
  /** Seçilmemiş bir yol bu planın tercihleriyle nasıl olurdu. */
  const dene = (y: Yol, k: Kosul) =>
    veri && arac ? durumKur({ veri, arac, ay, yol: y, secim, sapC: new Map(), kosul: k, suz }) : null
  return { D, agOzet, agSuz, suz, dene }
}

/** Koşullu plan neden çıkmadı: uyan istasyonlara AVM kapalıyken varılıyor ya da uyan yok. Çıktıysa null. */
export type Kosulsuz = "avm" | "yok" | null

/** En iyi plan; durak koşullarıyla plan çıkmıyorsa koşulsuz plan (`kosulsuz` nedenini söyler, panel bunu yazar). */
function useEnIyi(g: Girdi, tur: Tur) {
  const kosullu = useDurum(g)
  const p1 = useMemo<Plan | null>(() => (kosullu.D ? coz(kosullu.D, tur) : null), [kosullu.D, tur])
  const kosulsuz = useMemo<Kosulsuz>(() => {
    if (p1 || !kosullu.D || !(g.kosul.bir || g.kosul.her || g.kosul.yer)) return null
    return avmEngeli(kosullu.D, tur) ? "avm" : "yok"
  }, [p1, kosullu.D, g.kosul, tur])
  const yedek = useDurum({ ...g, veri: kosulsuz ? g.veri : null, kosul: KOSULSUZ })
  const p2 = useMemo<Plan | null>(() => (yedek.D ? coz(yedek.D, tur) : null), [yedek.D, tur])
  return kosulsuz ? { ...kosullu, D: yedek.D, plan: p2, kosulsuz } : { ...kosullu, plan: p1, kosulsuz }
}

/** Kullanıcının planı kurarken seçtikleri. */
type PlanGirdisi = { veri: Veri | null; arac: Arac | null; ay: Ayar; kosul: Kosul; ilkTur: Tur }

export function usePlan({ veri, arac, ay, kosul, ilkTur }: PlanGirdisi) {
  const [yol, setYol] = useState<Yol | null>(null)
  const [tur, setTur] = useState<Tur>(ilkTur)
  const [acik, setAcik] = useState(-1)
  const [secim, setSecim] = useState(ilkSecim)
  const ilkYol = useRef(true)
  const {
    sapma,
    bek: sapBek,
    sifirla: sapmaSifirla,
  } = useSapma(veri, yol, { sap: ay.sap, istenen: genisYerler(ay, kosul), zor: secim.zorla })
  const { D, agOzet, agSuz, suz, dene, plan, kosulsuz } = useEnIyi({ veri, arac, ay, yol, secim, sapma, kosul }, tur)
  const acikDurak = plan && acik < plan.dur.length ? acik : -1
  const alts = useMemo(
    () => (D && plan && acikDurak >= 0 ? alternatif(D, acikDurak, plan, tur) : []),
    [D, plan, acikDurak, tur],
  )
  const ulasmaz = useMemo(() => (D && !plan ? ulasilamayan(D) : null), [D, plan])
  /** İstasyonun, yolda oradan geçileceği saatteki fiyatı. */
  const fiyat = useCallback((s: Istasyon) => (veri && D ? veri.fiyat(s, yoldaAn(D.y, D.en, D.ay, s)) : null), [veri, D])
  const noktalar = useMemo(() => (veri && yol ? yolYakini(veri.st, yol) : []), [veri, yol])
  useEffect(() => {
    if (plan) durumIste([...plan.dur.map(z => z.x.s), ...alts.map(o => o.x.s)])
  }, [plan, alts])
  const eylem = useMemo(
    () => ({
      yolKoy(y: Yol, koru = false) {
        sapmaSifirla()
        // İlk yolda asistanın istediği duraklar korunur
        if (!ilkYol.current) setSecim(s => (koru ? kalanSecim(s, y) : BOS))
        ilkYol.current = false
        setAcik(-1)
        setYol(y)
      },
      turSec(t: Tur) {
        setTur(t)
        setAcik(-1)
      },
      /** Açık durağa yeniden dokununca kapanır; -1 seçimi kaldırır. */
      durakAc: (i: number) => setAcik(o => (o === i ? -1 : i)),
      durakEkle: (id: string) => setSecim(s => durakEkle(s, id)),
      durakCikar(id: string) {
        setSecim(s => durakCikar(s, id))
        setAcik(-1)
      },
      /** Durağın yerine alternatifi koyar. */
      degistir: (eski: string, yeni: string) => setSecim(s => durakEkle(durakCikar(s, eski), yeni)),
      /** Söylenen koşula uymayanlar: bu planda durulmaz. */
      haric: (l: string[], birak: string[]) =>
        setSecim(s => ({
          zorla: new Set([...s.zorla].filter(id => !l.includes(id))),
          haric: new Set([...[...s.haric].filter(id => !birak.includes(id)), ...l]),
        })),
      secimKoy: setSecim,
      sifirla: () => setSecim(BOS),
    }),
    [sapmaSifirla],
  )
  const degisti = secim.zorla.size > 0 || secim.haric.size > 0
  const hal = { yol, tur, plan, D, kosulsuz, acik: acikDurak, alts, ulasmaz, noktalar, suz, dene, fiyat }
  return { ...hal, secim, sapBek, agOzet, agSuz, degisti, eylem }
}
