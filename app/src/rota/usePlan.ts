// Planın durumu: yol, aday istasyonlar, gerçek sapmalar, kullanıcının durak değişiklikleri ve en iyi plan.
import { useCallback, useEffect, useMemo, useState } from "react"
import { durumIste } from "@/motor/durum"
import { adaylar, alternatif, at, coz, enerji, net, sapmaAl } from "@/motor/plan"
import type { Ayar, Durum, Plan, SapC, Tur, Yol } from "@/motor/plan"
import type { Arac, Istasyon, Veri } from "@/motor/veri"

/** Haritadan eklenen (zorla) ve plandan çıkarılan (haric) istasyonlar. */
type Secim = { zorla: Set<string>; haric: Set<string> }
const BOS: Secim = { zorla: new Set(), haric: new Set() }

const ekle = (s: Set<string>, id: string) => new Set(s).add(id)
function cikar(s: Set<string>, id: string) {
  const n = new Set(s)
  n.delete(id)
  return n
}
const durakEkle = (s: Secim, id: string): Secim => ({ zorla: ekle(s.zorla, id), haric: cikar(s.haric, id) })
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

/** Adayların gerçek sapmasını ister; sapma sınırı büyüyünce yeni adaylar için de. Yeni yolda önbellek sıfırlanır. */
function useSapma(veri: Veri | null, yol: Yol | null, sap: number) {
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
    sapmaAl(yol, veri.st, { sap, sapC: c, haber, sinyal: ac.signal }).finally(() => {
      if (!ac.signal.aborted) setBek(0)
    })
    return () => ac.abort()
  }, [veri, yol, sap, c])
  const sifirla = useCallback(() => setSapma(yeniSapma()), [])
  return { sapma, bek, sifirla }
}

/** Plan durumunu kuran girdiler. */
type Girdi = { veri: Veri | null; arac: Arac | null; ay: Ayar; yol: Yol | null; secim: Secim; sapma: Sapma }

function useDurum({ veri, arac, ay, yol, secim, sapma }: Girdi) {
  const agOzet = useMemo(() => (veri ? veri.motor.agOzet() : { bos: true, adlar: [], ek: 0 }), [veri])
  const agSuz = ay.ag && !agOzet.bos
  const suz = useMemo(() => (veri && agSuz ? veri.motor.kullandigim() : null), [veri, agSuz])
  const D = useMemo<Durum | null>(() => {
    if (!veri || !yol || !arac) return null
    const { zorla, haric } = secim
    const ad = adaylar(yol, veri.st, { fiyat: veri.fiyat, ay, sapC: sapma.c, suz, zor: zorla })
    return { a: arac, y: yol, en: enerji(arac, yol, ay), ad, ay, zorla, haric }
  }, [veri, yol, arac, ay, secim, suz, sapma])
  return { D, agOzet, agSuz }
}

export function usePlan(veri: Veri | null, arac: Arac | null, ay: Ayar) {
  const [yol, setYol] = useState<Yol | null>(null)
  const [tur, setTur] = useState<Tur>("ucuz")
  const [acik, setAcik] = useState(-1)
  const [secim, setSecim] = useState(BOS)
  const { sapma, bek: sapBek, sifirla: sapmaSifirla } = useSapma(veri, yol, ay.sap)
  const { D, agOzet, agSuz } = useDurum({ veri, arac, ay, yol, secim, sapma })
  const plan = useMemo<Plan | null>(() => (D ? coz(D, tur) : null), [D, tur])
  const acikDurak = plan && acik < plan.dur.length ? acik : -1
  const alts = useMemo(
    () => (D && plan && acikDurak >= 0 ? alternatif(D, acikDurak, plan, tur) : []),
    [D, plan, acikDurak, tur],
  )
  const ulasmaz = useMemo(() => (D && !plan ? ulasilamayan(D) : null), [D, plan])
  const noktalar = useMemo(() => (veri && yol ? yolYakini(veri.st, yol) : []), [veri, yol])
  useEffect(() => {
    if (plan) durumIste([...plan.dur.map(z => z.x.s), ...alts.map(o => o.x.s)])
  }, [plan, alts])
  const eylem = useMemo(
    () => ({
      yolKoy(y: Yol) {
        sapmaSifirla()
        setSecim(BOS)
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
      sifirla: () => setSecim(BOS),
    }),
    [sapmaSifirla],
  )
  const degisti = secim.zorla.size > 0 || secim.haric.size > 0
  return { yol, tur, plan, D, acik: acikDurak, alts, ulasmaz, noktalar, sapBek, agOzet, agSuz, degisti, eylem }
}
