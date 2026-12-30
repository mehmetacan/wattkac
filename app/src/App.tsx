// Rota planla sayfası (/rota/): form ve tam ekran plan (harita ve panel).
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { UstCubuk } from "@/components/Kabuk"
import { Tercihler } from "@/components/Tercihler"
import { useMedya } from "@/lib/medya"
import { haritalarAc } from "@/lib/haritalar"
import { googleUrl } from "@/rota/metin"
import { KOSULSUZ, rotaIstegiOku } from "@/lib/rotaIstegi"
import type { Ayar, Durum, Yol } from "@/motor/plan"
import { veriYukle } from "@/motor/veri"
import type { Arac, Veri, Yer } from "@/motor/veri"
import { aracBul, aracYaz, ayarOku, ayarYaz, kalici, kayitliArac } from "@/rota/ayar"
import { baglantidakiVaris, izinliKonum } from "@/rota/konum"
import type { KosulOz } from "@/rota/Kosullar"
import { PlanEkrani } from "@/rota/PlanEkrani"
import { PlanHarita } from "@/rota/PlanHarita"
import { PlanPanel, type PlanTakip } from "@/rota/PlanPanel"
import { PlanUst } from "@/rota/PlanUst"
import { useGuzergahSec, usePlanla, useYoldayim } from "@/rota/planKur"
import { SonRota } from "@/rota/SonRota"
import { useYolculuk } from "@/rota/useYolculuk"
import { RotaFormu, type Guzergah } from "@/rota/RotaFormu"
import { usePlanHali } from "@/rota/usePlanHali"
import type { PlanHali } from "@/lib/planHali"
import { useAraDuraklar } from "@/rota/useAraDuraklar"
import { usePlan } from "@/rota/usePlan"

function useVeri() {
  const [veri, setVeri] = useState<Veri | null>(null)
  const [hata, setHata] = useState("")
  const [arac, setArac] = useState<Arac | null>(null)
  useEffect(() => {
    veriYukle()
      .then(v => {
        setVeri(v)
        setArac(kayitliArac(v))
      })
      .catch(() => setHata("Veri yüklenemedi. Bağlantını kontrol edip sayfayı yenile."))
  }, [])
  const benim = useMemo(() => (veri ? veri.motor.profil.araclar.flatMap(p => aracBul(veri, p.id) ?? []) : []), [veri])
  const aracSec = useCallback(
    (x: Arac) => {
      setArac(x)
      if (veri) aracYaz(veri, x)
    },
    [veri],
  )
  return { veri, hata, arac, benim, aracSec }
}

/** Tercihler (asistanda şarj söylendiyse onunla); her değişiklik kaydedilir. */
function useAyar() {
  const [ay, setAy] = useState(() => ({
    ...ayarOku(),
    ...rotaIstegiOku()?.ayar,
  }))
  // Asistanda yalnızca bu plan için söylenenler kaydedilmez; değiştirilmedikçe kayıtlı tercih kalır
  const [ilk, setIlk] = useState(() => ({
    kayitli: ayarOku(),
    plan: rotaIstegiOku()?.ayar,
  }))
  useEffect(() => ayarYaz(kalici(ay, ilk.kayitli, ilk.plan)), [ay, ilk])
  const set = useCallback((p: Partial<Ayar>) => setAy(o => ({ ...o, ...p })), [])
  const gecici = useCallback((p: Partial<Ayar>) => {
    setIlk(o => ({ ...o, plan: { ...o.plan, ...p } }))
    setAy(o => ({ ...o, ...p }))
  }, [])
  return [ay, set, gecici] as const
}

function useGuzergah(): Guzergah {
  const [a, setA] = useState<Yer | null>(() => rotaIstegiOku()?.a ?? null)
  // Haritadan "Rota planla" ile gelindiyse varış adresten okunur, sonra adresten silinir
  const [b, setB] = useState(baglantidakiVaris)
  useEffect(() => {
    if (location.hash) history.replaceState(history.state, "", location.pathname + location.search)
  }, [])
  const [ben, setBen] = useState<Yer | null>(null)
  const ara = useAraDuraklar()
  useEffect(() => izinliKonum(setBen), [])
  return { a, b, ben, setA, setB, ara }
}

/** Plan ekranı geçmişe eklenir: geri tuşu ya da hareketi forma döner. */
function useEkran() {
  const [plan, setPlan] = useState(false)
  useEffect(() => {
    const f = () => setPlan(false)
    addEventListener("popstate", f)
    return () => removeEventListener("popstate", f)
  }, [])
  const ac = () => {
    setPlan(true)
    history.pushState({ rp: 1 }, "")
  }
  const kapat = () => {
    if (history.state?.rp) history.back()
    else setPlan(false)
  }
  return { plan, ac, kapat }
}

const DURULMA_MS = 1200
/** Asistanla istendiyse plan kesinleşince (gerçek sapmalar gelip durulunca) Google Haritalar bir kez açılır. */
function useHaritalaraGec(iste: boolean, { yol, plan, sapBek }: ReturnType<typeof usePlan>) {
  const bekliyor = useRef(iste)
  useEffect(() => {
    if (!bekliyor.current || !yol || !plan || sapBek) return
    const t = setTimeout(() => {
      bekliyor.current = false
      haritalarAc(googleUrl(yol, plan))
    }, DURULMA_MS)
    return () => clearTimeout(t)
  }, [yol, plan, sapBek])
}

type PlanOz = KosulOz & {
  veri: Veri
  yol: Yol
  D: Durum
  arac: Arac
  ay: Ayar
  P: ReturnType<typeof usePlan>
  takip: PlanTakip
  guzergahSec: (i: number) => void
  kapat: () => void
  tercihAc: () => void
  yoldayim: (sarj: number) => Promise<string>
  hal: PlanHali | null
  not?: string
  notTemizle: () => void
}

/** Asistanla söylenen koşullar ve katılamayanlar; plan açıkken planın başında, değilse formun üstünde. */
const AsistanNotu = ({ not }: { not?: string }) =>
  not && (
    <p role="status" className="mb-3 rounded-xl bg-warn-soft px-3 py-2 text-[13px] leading-snug text-warn">
      {not}
    </p>
  )

const temizle =
  <A extends unknown[]>(f: (...a: A) => void, sil: () => void) =>
  (...a: A) => {
    f(...a)
    sil()
  }

function PlanGorunumu(o: PlanOz) {
  const { not, notTemizle, veri, yol, D, arac, ay, P, takip, guzergahSec, kapat, tercihAc, yoldayim, hal, ...kosul } = o
  const genis = useMedya("(min-width: 768px)")
  const turSec = temizle(P.eylem.turSec, notTemizle)
  const sifirla = temizle(P.eylem.sifirla, notTemizle)
  const guzergah = temizle(guzergahSec, notTemizle)
  const harita = (
    <PlanHarita
      yol={yol}
      plan={P.plan}
      acik={P.acik}
      alts={P.alts}
      t0={ay.t0}
      noktalar={P.noktalar}
      fiyat={veri.fiyat}
      eylem={P.eylem}
      guzergahSec={guzergah}
      konum={takip.konum}
    />
  )
  return (
    <PlanEkrani
      genis={genis}
      acik={P.acik}
      harita={harita}
      ust={<PlanUst {...{ kapat, tercihAc, yoldayim, hal }} tur={P.tur} turSec={turSec} />}
    >
      <PlanPanel
        not={<AsistanNotu not={not} />}
        yol={yol}
        plan={P.plan}
        en={D.en}
        arac={arac}
        ay={ay}
        acik={P.acik}
        alts={P.alts}
        eylem={P.eylem}
        sifirla={P.degisti ? sifirla : null}
        tercihAc={tercihAc}
        profilBos={veri.motor.profileEmpty()}
        agSuz={P.agSuz}
        ulasmaz={P.ulasmaz}
        kosulsuz={P.kosulsuz}
        {...kosul}
        sapBek={P.sapBek}
        takip={takip}
      />
    </PlanEkrani>
  )
}

export default function App() {
  const { veri, hata, arac, benim, aracSec } = useVeri()
  const [ay, set, gecici] = useAyar()
  const g = useGuzergah()
  const [ilkTur] = useState(() => rotaIstegiOku()?.tur ?? "ucuz")
  const [kosul, kosulSec] = useState(() => rotaIstegiOku()?.kosul ?? KOSULSUZ)
  const P = usePlan({ veri, arac, ay, kosul, ilkTur })
  const [istek] = useState(rotaIstegiOku)
  const [not, notYaz] = useState(istek?.not)
  useHaritalaraGec(!!istek?.git, P)
  const ekran = useEkran()
  const [tercih, setTercih] = useState(false)
  const { mesaj, yuk, planla } = usePlanla({ veri, arac, g, yolKoy: P.eylem.yolKoy, ac: ekran.ac })
  const { yol, D } = P
  const ortak = { veri, P, g, ay, gecici, kosul, kosulSec }
  const { takip, son, ilk } = useYolculuk({ ...ortak, arac, aracSec, ekran })
  const notTemizle = () => notYaz(undefined)
  const yoldayim = useYoldayim({ veri, yol, g, yolKoy: P.eylem.yolKoy, set, kosul, kosulSec, notTemizle })
  const hal = usePlanHali({ ...ortak, yoldayim, not: notYaz, ilk })
  const guzergahSec = useGuzergahSec(veri, yol, P.eylem.yolKoy)
  const tercihAc = () => setTercih(true)
  return (
    <div className="flex h-full flex-col bg-background text-foreground">
      <UstCubuk />
      {!ekran.plan && <AsistanNotu not={not} />}
      <SonRota {...son} />
      <RotaFormu
        {...{ veri, g, arac, benim, aracSec, ay, set, hata, mesaj, yuk, planla, kosul, kosulSec }}
        agOzet={P.agOzet}
        gizli={ekran.plan}
      />
      {ekran.plan && veri && yol && arac && D && (
        <PlanGorunumu
          {...{ veri, yol, D, arac, ay, P, takip, guzergahSec, tercihAc, yoldayim, hal }}
          {...{ kosul, kosulSec, not, notTemizle }}
          kapat={() => {
            notYaz(istek?.not)
            ekran.kapat()
          }}
        />
      )}
      <Tercihler acik={tercih} kapat={() => setTercih(false)} ay={ay} set={set} agOzet={P.agOzet} />
    </div>
  )
}
