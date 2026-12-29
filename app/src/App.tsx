// Rota planla sayfası (/rota/): form ve tam ekran plan (harita ve panel).
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react"
import { U } from "@/components/simge"
import { UstCubuk } from "@/components/Kabuk"
import { Tercihler } from "@/components/Tercihler"
import { Button } from "@/components/ui/button"
import { SecimGrubu, acan } from "@/components/yerli"
import { useMedya } from "@/lib/medya"
import { haritalarAc } from "@/lib/haritalar"
import { googleUrl } from "@/rota/metin"
import { KOSULSUZ, rotaIstegiOku, rotaIstegiSil } from "@/lib/rotaIstegi"
import { guzergahYol, ilerle, profil, yolAl } from "@/motor/plan"
import type { Ayar, Durum, Tur, Yol } from "@/motor/plan"
import { veriYukle } from "@/motor/veri"
import type { Arac, Veri, Yer } from "@/motor/veri"
import { aracBul, aracYaz, ayarOku, ayarYaz, kalici, kayitliArac } from "@/rota/ayar"
import { baglantidakiVaris, izinliKonum, konumAl } from "@/rota/konum"
import type { KosulOz } from "@/rota/Kosullar"
import { PlanEkrani } from "@/rota/PlanEkrani"
import { PlanHarita } from "@/rota/PlanHarita"
import { PlanPanel } from "@/rota/PlanPanel"
import { RotaFormu, type Guzergah } from "@/rota/RotaFormu"
import { Yoldayim } from "@/rota/Yoldayim"
import { PlanAsistan } from "@/rota/PlanAsistan"
import { usePlanHali } from "@/rota/usePlanHali"
import type { PlanHali } from "@/lib/planHali"
import { useAraDuraklar } from "@/rota/useAraDuraklar"
import { usePlan } from "@/rota/usePlan"

const TURLER: Tur[] = ["ucuz", "hizli"]
const turYazisi = (t: Tur) => (t === "ucuz" ? "En ucuz" : "En hızlı")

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

/** Noktalardan yol ve yükseklik profili; alınamazsa kullanıcıya gösterilecek hata. */
async function yolHazirla(nok: Yer[], veri: Veri): Promise<Yol | string> {
  const y0 = await yolAl(nok, veri.st)
  if (!y0) return "Rota alınamadı. Bağlantını kontrol edip yeniden dene."
  return { ...y0, pr: await profil(y0) }
}

const eksikYazisi = (b: Yer | null, arac: Arac | null) => {
  if (!b) return "Nereye gideceğini seç."
  return arac ? "" : "Aracını seç."
}

type Kurucu = {
  veri: Veri | null
  arac: Arac | null
  g: Guzergah
  yolKoy: (y: Yol) => void
  ac: () => void
}

/** "Planla": başlangıç boşsa konum alınır, yol kurulur ve plan ekranı açılır. */
function usePlanla({ veri, arac, g, yolKoy, ac }: Kurucu) {
  const [mesaj, setMesaj] = useState("")
  const [yuk, setYuk] = useState(false)
  const kur = async (b: Yer, v: Veri) => {
    const bas = g.a ?? (await konumAl())
    if (typeof bas === "string") return bas
    const y = await yolHazirla([{ ad: "Konumum", ...bas }, ...g.ara.l.flatMap(o => o.y ?? []), b], v)
    if (typeof y === "string") return y
    yolKoy(y)
    ac()
    return ""
  }
  const calis = async () => {
    if (!veri) return
    const eksik = eksikYazisi(g.b, arac)
    setMesaj(eksik)
    if (eksik || !g.b) return
    setYuk(true)
    setMesaj(await kur(g.b, veri).finally(() => setYuk(false)))
  }
  // Asistandan gelindiyse plan kendiliğinden kurulur (bir kez)
  const otomatik = useRef(rotaIstegiOku() !== null)
  const basla = useEffectEvent(calis)
  useEffect(() => {
    rotaIstegiSil()
    if (!veri || !otomatik.current) return
    // Araç kayıtlı değilse istenir; seçilince plan yine kendiliğinden kurulur
    otomatik.current = !arac
    void basla()
  }, [veri, arac])
  const planla = (e: React.FormEvent) => {
    e.preventDefault()
    void calis()
  }
  return { mesaj, yuk, planla }
}

/** Haritada başka güzergâh seçilince plan o yolla yeniden kurulur (yükseklik profili alınana kadar eski plan kalır). */
function useGuzergahSec(veri: Veri | null, yol: Yol | null, yolKoy: (y: Yol) => void) {
  const bek = useRef(false)
  return useCallback(
    async (i: number) => {
      if (!veri || !yol || yol.ai === i || bek.current) return
      const y0 = guzergahYol(yol, i, veri.st)
      if (!y0) return
      bek.current = true
      try {
        yolKoy({ ...y0, pr: await profil(y0) })
      } finally {
        bek.current = false
      }
    },
    [veri, yol, yolKoy],
  )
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

type YoldaOz = {
  veri: Veri | null
  yol: Yol | null
  g: Guzergah
  yolKoy: (y: Yol, koru?: boolean) => void
  set: (p: Partial<Ayar>) => void
  notTemizle: () => void
} & KosulOz

/** "Yoldayım": bulunduğun yerden, girilen şarjla aynı varışa; geçilen ara duraklar çıkar, çıkış şimdi olur. */
function useYoldayim({ veri, yol, g, yolKoy, set, kosul, kosulSec, notTemizle }: YoldaOz) {
  return async (sarj: number) => {
    if (!veri || !yol) return ""
    const me = await konumAl(true)
    if (typeof me === "string") return "Konumun alınamadı; kalan yol için konum izni gerekiyor."
    const gecti = ilerle(yol, me) ?? 0
    const kalan = yol.nok.slice(1, -1).filter((_, i) => yol.kum[yol.ara[i]] > gecti + 2000)
    const y = await yolHazirla([{ ad: "Konumum", ...me }, ...kalan, yol.nok[yol.nok.length - 1]], veri)
    if (typeof y === "string") return y
    yolKoy(y, true)
    notTemizle()
    g.setA(null)
    g.ara.koy(kalan)
    // Mola yeri geride kaldıysa ya da saati geçtiyse mola verilmiş sayılır
    const simdi = new Date()
    const saatGecti = (kosul.saat ?? Infinity) < simdi.getHours() * 60 + simdi.getMinutes()
    if (saatGecti || (kosul.yer && !kalan.includes(kosul.yer))) kosulSec({ ...KOSULSUZ, her: kosul.her })
    set({ s0: Math.max(5, sarj), t0: Date.now() })
    return ""
  }
}

function PlanUst({
  kapat,
  tur,
  turSec,
  tercihAc,
  yoldayim,
  hal,
}: {
  kapat: () => void
  tur: Tur
  turSec: (t: Tur) => void
  tercihAc: () => void
  yoldayim: (sarj: number) => Promise<string>
  hal: PlanHali | null
}) {
  return (
    <>
      <Button variant="secondary" className="h-10 rounded-full bg-card shadow-md" onClick={kapat}>
        <U id="c-duzenle" />
        Düzenle
      </Button>
      <SecimGrubu
        ad="Plan türü"
        gizliBaslik
        className="flex-1 md:flex-none"
        l={TURLER}
        deger={tur}
        degis={turSec}
        yaz={turYazisi}
        hap
      />
      <Button
        variant="secondary"
        size="icon"
        className="size-10 shrink-0 rounded-full bg-card shadow-md"
        aria-label="Tercihler"
        aria-haspopup="dialog"
        onClick={acan(tercihAc)}
      >
        <U id="c-ayar" />
      </Button>
      <Yoldayim calistir={yoldayim} />
      {hal && <PlanAsistan hal={hal} />}
    </>
  )
}

type PlanOz = KosulOz & {
  veri: Veri
  yol: Yol
  D: Durum
  arac: Arac
  ay: Ayar
  P: ReturnType<typeof usePlan>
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
  const { not, notTemizle, veri, yol, D, arac, ay, P, guzergahSec, kapat, tercihAc, yoldayim, hal, ...kosul } = o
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
  const notTemizle = () => notYaz(undefined)
  const yoldayim = useYoldayim({ veri, yol, g, yolKoy: P.eylem.yolKoy, set, kosul, kosulSec, notTemizle })
  const hal = usePlanHali({ veri, P, g, ay, gecici, kosul, kosulSec, yoldayim, not: notYaz })
  const guzergahSec = useGuzergahSec(veri, yol, P.eylem.yolKoy)
  const tercihAc = () => setTercih(true)
  return (
    <div className="flex h-full flex-col bg-background text-foreground">
      <UstCubuk />
      {!ekran.plan && <AsistanNotu not={not} />}
      <RotaFormu
        {...{ veri, g, arac, benim, aracSec, ay, set, hata, mesaj, yuk, planla, kosul, kosulSec }}
        agOzet={P.agOzet}
        gizli={ekran.plan}
      />
      {ekran.plan && veri && yol && arac && D && (
        <PlanGorunumu
          {...{ veri, yol, D, arac, ay, P, guzergahSec, tercihAc, yoldayim, hal, kosul, kosulSec, not, notTemizle }}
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
