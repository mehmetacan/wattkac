import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react"
import { ArrowLeft, Loader2, Plus, SlidersHorizontal, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { AracSec } from "@/components/AracSec"
import { YerSec } from "@/components/YerSec"
import { Tercihler } from "@/components/Tercihler"
import { PlanHarita } from "@/components/PlanHarita"
import { PlanPanel } from "@/components/PlanPanel"
import { BolumCubugu, UstCubuk } from "@/components/Kabuk"
import { Aralik, SecimGrubu, acan } from "@/components/yerli"
import { adaylar, alternatif, at, coz, enerji, ilerle, net, profil, sapmaAl, yolAl } from "@/motor/plan"
import { durumAg, durumDinle, durumIste, durum, DURUM_YAZI } from "@/motor/durum"
import type { Ayar, Durum, SapC, Tur, Yol } from "@/motor/plan"
import { AgSecimi } from "@/components/AgSecimi"
import { veriYukle } from "@/motor/veri"
import type { Arac, Istasyon, Veri, Yer } from "@/motor/veri"
import { cn } from "@/lib/utils"

const VARSAYILAN: Ayar = {
  s0: 80,
  sv: 15,
  si: 15,
  sx: 30,
  sa: 65,
  sm: 85,
  es: true,
  guc: 100,
  sap: 1,
  hz: 130,
  tk: null,
  t0: Date.now(),
  ag: false,
}
// Ayarlar: bu sayfanın kaydı; yoksa ana sitedeki eski rota planlamanın kaydı ("wk.rota", v2) taşınır
function ayarOku(): Partial<Ayar> {
  const y = oku<Partial<Ayar>>("wk.rota.ayar")
  if (y) return y
  const e = oku<Record<string, unknown>>("wk.rota")
  if (!e || e.v !== 2) return {}
  const o: Partial<Ayar> = {}
  for (const k of ["s0", "sv", "si", "sx", "sa", "sm", "guc", "sap", "hz"] as const)
    if (typeof e[k] === "number") o[k] = e[k] as number
  if (typeof e.es === "boolean") o.es = e.es
  if (typeof e.ag === "boolean") o.ag = e.ag
  return o
}
// localStorage gizli pencerede ya da kapalıyken hata verebilir; sayfa onsuz da çalışır
const oku = <T,>(k: string): T | null => {
  try {
    return JSON.parse(localStorage.getItem(k) || "null")
  } catch {
    return null
  }
}
const yaz = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v))
  } catch {
    /* depolama yok */
  }
}
const yerelZaman = (ms: number) => new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 16)

// Araç: araclar.json'daki güncel kayıt; yoksa profildeki kopya (ana site araclar.json değişse de aracı saklar). Profildeki takma ad korunur.
function aracBul(v: Veri, id: string): Arac | null {
  const p = v.motor.profil.araclar.find(x => x.id === id),
    x = v.araclar.find(r => r.id === id)
  if (x) return p?.ad ? { ...x, ad: p.ad } : x
  return p && p.wh ? { ...p, wh: p.wh } : null
}

function useGenis() {
  const q = "(min-width: 768px)",
    [g, setG] = useState(() => matchMedia(q).matches)
  useEffect(() => {
    const m = matchMedia(q),
      f = () => setG(m.matches)
    m.addEventListener("change", f)
    return () => m.removeEventListener("change", f)
  }, [])
  return g
}

// taze: yolda yeniden planlarken en çok 15 sn eski, yüksek doğruluklu konum
function konumAl(taze = false): Promise<GeolocationPosition | string> {
  if (!("geolocation" in navigator)) return Promise.resolve("Tarayıcın konum desteklemiyor. Başlangıç noktası seç.")
  return new Promise(ok =>
    navigator.geolocation.getCurrentPosition(
      ok,
      e =>
        ok(
          e.code === 1
            ? "Konum izni verilmedi. Başlangıç noktası seç ya da tarayıcı ayarlarından izin ver."
            : "Konumun alınamadı. Başlangıç noktası seç.",
        ),
      taze ? { enableHighAccuracy: true, maximumAge: 15000, timeout: 10000 } : { timeout: 10000, maximumAge: 300000 },
    ),
  )
}

export default function App() {
  const [veri, setVeri] = useState<Veri | null>(null),
    [hata, setHata] = useState("")
  const [a, setA] = useState<Yer | null>(null),
    [b, setB] = useState<Yer | null>(null),
    [ara, setAra] = useState<(Yer | null)[]>([])
  const [arac, setArac] = useState<Arac | null>(null)
  // Ara durakların kalıcı anahtarları (ortadaki silinince diğerlerinin penceresi/odağı karışmasın)
  const araSay = useRef(0),
    [araK, setAraK] = useState<number[]>([]),
    [yeniAra, setYeniAra] = useState(-1)
  const [ay, setAy] = useState<Ayar>(() => ({
    ...VARSAYILAN,
    ...ayarOku(),
    t0: Date.now(),
  }))
  const [yol, setYol] = useState<Yol | null>(null),
    [tur, setTur] = useState<Tur>("ucuz"),
    [acik, setAcik] = useState(-1)
  const [zorla, setZorla] = useState<Set<string>>(new Set()),
    [haric, setHaric] = useState<Set<string>>(new Set())
  const [ekran, setEkran] = useState<"form" | "plan">("form"),
    [tercih, setTercih] = useState(false),
    [mesaj, setMesaj] = useState(""),
    [yuk, setYuk] = useState(false)
  const genis = useGenis(),
    cikisId = useId(),
    mesajId = useId()
  const benim = useMemo(
    () => (veri ? veri.motor.profil.araclar.map(p => aracBul(veri, p.id)).filter((x): x is Arac => !!x) : []),
    [veri],
  )

  // Haritadan "Rota planla": #b=enlem,boylam&bad=Ad&btur=Tür → varış noktası dolu gelir
  useEffect(() => {
    const h = new URLSearchParams(location.hash.slice(1)),
      k = (h.get("b") || "").split(",").map(Number)
    if (k.length === 2 && k.every(Number.isFinite) && Math.abs(k[0]) <= 90 && Math.abs(k[1]) <= 180) {
      setB({
        ad: (h.get("bad") || "Seçilen yer").slice(0, 90),
        lat: k[0],
        lon: k[1],
        ...(h.get("btur") ? { tur: h.get("btur")!.slice(0, 30) } : {}),
      })
      history.replaceState(history.state, "", location.pathname + location.search)
    }
  }, [])
  // Konum izni önceden verildiyse başlangıç bilinir: ara durak araması yol boyunca yapılır (izin sorulmaz)
  const [ben, setBen] = useState<Yer | null>(null)
  useEffect(() => {
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then(p => {
        if (p.state === "granted")
          navigator.geolocation.getCurrentPosition(
            g =>
              setBen({
                ad: "Konumum",
                lat: g.coords.latitude,
                lon: g.coords.longitude,
              }),
            () => {},
            { maximumAge: 600000, timeout: 10000 },
          )
      })
      .catch(() => {})
  }, [])
  const koridor = (haric: number) => {
    const l = [a ?? ben, ...ara.filter((_, i) => i !== haric), b]
      .filter((y): y is Yer => !!y)
      .map(y => [y.lat, y.lon] as [number, number])
    return l.length > 1 ? l : null
  }
  useEffect(() => {
    veriYukle()
      .then(v => {
        setVeri(v)
        // Ana sitedeki profil (Araçlarım): son seçilen araç, yoksa profildeki ilk araç
        const id = oku<string>("wk.rota.arac") ?? v.motor.profil.araclar[0]?.id
        const x = id ? aracBul(v, id) : null
        if (x) setArac(x)
      })
      .catch(() => setHata("Veri yüklenemedi. Bağlantını kontrol edip sayfayı yenile."))
  }, [])
  const set = useCallback(
    (p: Partial<Ayar>) =>
      setAy(o => {
        const n = { ...o, ...p }
        const k: Partial<Ayar> = { ...n }
        delete k.t0
        yaz("wk.rota.ayar", k)
        return n
      }),
    [],
  )

  // Gerçek sapmalar (/api/sapma) geldikçe adaylar ve plan yeniden kurulur
  const sapC = useRef<SapC>(new Map()),
    sapIptal = useRef<AbortController | null>(null),
    [sapSur, setSapSur] = useState(0),
    [sapBek, setSapBek] = useState(0)
  const agOzet = useMemo(() => (veri ? veri.motor.agOzet() : { bos: true, adlar: [], ek: 0 }), [veri])
  const agSuz = ay.ag && !agOzet.bos
  const suz = useMemo(() => (veri && agSuz ? veri.motor.kullandigim() : null), [veri, agSuz])
  const D = useMemo<Durum | null>(() => {
    if (!veri || !yol || !arac) return null
    return {
      a: arac,
      y: yol,
      en: enerji(arac, yol, ay),
      ad: adaylar(yol, veri.st, { fiyat: veri.fiyat, ay, sapC: sapC.current, suz, zor: zorla }),
      ay,
      zorla,
      haric,
    }
  }, [veri, yol, arac, ay, zorla, haric, suz, sapSur]) // eslint-disable-line react-hooks/exhaustive-deps
  // Sapma sınırı büyüyünce yeni adayların sapması da istenir
  useEffect(() => {
    if (!veri || !yol) return
    sapIptal.current?.abort()
    const ac = new AbortController()
    sapIptal.current = ac
    const haber = (k: number) => {
      if (ac.signal.aborted) return
      setSapBek(k)
      setSapSur(n => n + 1)
    }
    sapmaAl(yol, veri.st, { ay, sapC: sapC.current, haber, sinyal: ac.signal }).finally(() => {
      if (!ac.signal.aborted) setSapBek(0)
    })
    return () => ac.abort()
  }, [veri, yol, ay.sap]) // eslint-disable-line react-hooks/exhaustive-deps
  const plan = useMemo(() => (D ? coz(D, tur) : null), [D, tur])
  // Plan çıkmadıysa: ilk istasyona başlangıç şarjıyla ulaşılamıyor mu (km)
  const ulasmaz = useMemo(() => {
    if (!D || plan) return null
    const ilk = D.ad.find(x => !D.haric.has(x.s.id))
    if (!ilk) return null
    const v =
      D.ay.s0 - ((at(D.en.E, ilk.pos) + ((ilk.det / 1000) * D.en.taban * 0.85 * D.en.gOrt) / 2) / net(D.a)) * 100
    return v < Math.min(D.ay.si, Math.max(1, Math.floor(D.ay.s0 / 2))) ? Math.round(ilk.pos / 1000) : null
  }, [D, plan])
  const alts = useMemo(
    () => (D && plan && acik >= 0 && plan.dur[acik] ? alternatif(D, acik, plan, tur) : []),
    [D, plan, acik, tur],
  )
  useEffect(() => {
    if (plan && acik >= plan.dur.length) setAcik(-1)
  }, [plan, acik])
  // Duraklar ve açık durağın alternatifleri için anlık durum (planlama anı; 90 sn önbellek)
  const [, setDurumSur] = useState(0)
  useEffect(() => durumDinle(() => setDurumSur(n => n + 1)), [])
  useEffect(() => {
    if (plan) durumIste([...plan.dur.map(z => z.x.s), ...alts.map(o => o.x.s)])
  }, [plan, alts])
  const durumYazi = (s: Istasyon) => {
    if (!durumAg(s)) return null
    const v = durum(s)
    return v ? { metin: DURUM_YAZI[v] + " (planlama anı)", iyi: v === "bos" } : null
  }

  // Geri tuşu / hareketi planı kapatır
  useEffect(() => {
    const f = () => setEkran("form")
    addEventListener("popstate", f)
    return () => removeEventListener("popstate", f)
  }, [])
  const kapat = () => {
    if (history.state?.rp) history.back()
    else setEkran("form")
  }

  async function planla(e: React.FormEvent) {
    e.preventDefault()
    if (!veri) return
    if (!b) return setMesaj("Nereye gideceğini seç.")
    if (!arac) return setMesaj("Aracını seç.")
    setMesaj("")
    setYuk(true)
    try {
      let bas = a
      if (!bas) {
        const p = await konumAl()
        if (typeof p === "string") return setMesaj(p)
        bas = {
          ad: "Konumum",
          lat: p.coords.latitude,
          lon: p.coords.longitude,
        }
      }
      const hata = await yolKur([bas, ...ara.filter((y): y is Yer => !!y), b])
      if (hata) return setMesaj(hata)
      setEkran("plan")
      history.pushState({ rp: 1 }, "")
    } finally {
      setYuk(false)
    }
  }
  async function yolKur(nok: Yer[]) {
    const y0 = await yolAl(nok, veri!.st)
    if (!y0) return "Rota alınamadı. Bağlantını kontrol edip yeniden dene."
    const y = { ...y0, pr: await profil(y0) }
    sapC.current = new Map()
    setZorla(new Set())
    setHaric(new Set())
    setAcik(-1)
    setYol(y)
    return ""
  }
  // Yoldayım: bulunduğun yerden, girilen şarjla aynı varışa; geçilen ara duraklar çıkar, çıkış şimdi
  async function yoldayim(sarj: number) {
    if (!veri || !yol) return ""
    const p = await konumAl(true)
    if (typeof p === "string") return "Konumun alınamadı; kalan yol için konum izni gerekiyor."
    const me = { lat: p.coords.latitude, lon: p.coords.longitude },
      gecti = ilerle(yol, me) ?? 0
    const kalan = yol.nok.slice(1, -1).filter((_, i) => yol.kum[yol.ara[i]] > gecti + 2000)
    const hata = await yolKur([{ ad: "Konumum", ...me }, ...kalan, yol.nok[yol.nok.length - 1]])
    if (hata) return hata
    setA(null)
    setAra(kalan)
    setAraK(kalan.map(() => araSay.current++))
    set({ s0: Math.max(5, Math.round(sarj / 5) * 5) })
    setAy(o => ({ ...o, t0: Date.now() }))
    return ""
  }

  // Plan haritasındaki küçük noktalar: yolun 8 km yakınındaki çalışan DC istasyonlar
  const noktalar = useMemo(
    () =>
      veri && yol
        ? veri.st.filter(s => {
            const r = yol.m.get(s.id)
            return !!r && r[1] <= 8000 && s.hasDc && !s.pasif && s.known
          })
        : [],
    [veri, yol],
  )
  const durakEkle = (id: string) => {
    setHaric(h => {
      const n = new Set(h)
      n.delete(id)
      return n
    })
    setZorla(z => new Set(z).add(id))
  }
  const durakCikar = (i: number) => {
    if (!plan) return
    const id = plan.dur[i].x.s.id
    setHaric(h => new Set(h).add(id))
    setZorla(z => {
      const n = new Set(z)
      n.delete(id)
      return n
    })
    setAcik(-1)
  }
  const altSec = (id: string, i: number) => {
    if (!plan) return
    const eski = plan.dur[i].x.s.id
    setHaric(h => {
      const n = new Set(h).add(eski)
      n.delete(id)
      return n
    })
    setZorla(z => {
      const n = new Set(z)
      n.delete(eski)
      n.add(id)
      return n
    })
  }

  return (
    <div className="flex h-full flex-col bg-background text-foreground">
      <UstCubuk />
      <BolumCubugu secili="" />
      {/* ---- Form: tek ekran ---- */}
      <main
        className={cn(
          "mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col p-4 pb-[calc(72px+var(--alt-bosluk))] md:pb-4",
          ekran === "plan" && "hidden",
        )}
      >
        <form className="flex min-h-0 flex-1 flex-col gap-3" onSubmit={planla} aria-labelledby="rota-baslik" noValidate>
          <h1 id="rota-baslik" className="sr-only">
            Rota planla
          </h1>
          {/* Kart ekrana sığmazsa (ara duraklar, küçük ekran) yalnızca kart kendi içinde kayar; sayfa ve Planla düğmesi yerinde kalır */}
          {hata ? (
            <p role="alert" className="rounded-2xl bg-warn-soft p-4 text-sm font-semibold text-warn">
              {hata}
            </p>
          ) : (
            <div className="-mx-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-1">
              <Card className="gap-3 rounded-3xl p-4">
                <fieldset className="relative min-w-0 space-y-2">
                  <legend className="sr-only">Güzergâh</legend>
                  <YerSec
                    nokta="bas"
                    deger={a}
                    yerler={veri?.yerler ?? []}
                    yerTutucu="Konumum"
                    konumum
                    ref={ben}
                    sec={setA}
                  />
                  {ara.map((y, i) => (
                    <YerSec
                      key={araK[i]}
                      ilkAcik={araK[i] === yeniAra}
                      nokta="ara"
                      deger={y}
                      yerler={veri?.yerler ?? []}
                      yerTutucu="Ara durak"
                      koridor={koridor(i)}
                      sec={v => setAra(l => l.with(i, v))}
                      temizle={() => {
                        setAra(l => l.toSpliced(i, 1))
                        setAraK(l => l.toSpliced(i, 1))
                      }}
                    />
                  ))}
                  <YerSec
                    nokta="son"
                    deger={b}
                    yerler={veri?.yerler ?? []}
                    yerTutucu="Nereye?"
                    ref={a ?? ben}
                    sec={setB}
                  />
                </fieldset>
                {ara.length < 3 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-fit rounded-full text-gold"
                    onClick={() => {
                      const k = araSay.current++
                      setAra(l => [...l, null])
                      setAraK(l => [...l, k])
                      setYeniAra(k)
                    }}
                  >
                    <Plus aria-hidden="true" />
                    Ara durak ekle
                  </Button>
                )}
                <div className="grid gap-1">
                  <label htmlFor={cikisId} className="text-xs font-medium text-muted-foreground">
                    Yola çıkış
                  </label>
                  <Input
                    id={cikisId}
                    name="cikis"
                    type="datetime-local"
                    className="h-11 rounded-xl"
                    value={yerelZaman(ay.t0)}
                    onChange={e => {
                      const t = new Date(e.target.value).getTime()
                      if (t) setAy(o => ({ ...o, t0: t }))
                    }}
                  />
                </div>
                <div className="grid gap-1">
                  <span aria-hidden="true" className="text-xs font-medium text-muted-foreground">
                    Araç
                  </span>
                  <AracSec
                    araclar={veri?.araclar ?? []}
                    benim={benim}
                    secili={arac}
                    sec={x => {
                      setArac(x)
                      yaz("wk.rota.arac", x.id)
                    }}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Aralik ad="Başlangıçta şarjım" deger={ay.s0} degis={v => set({ s0: v })} />
                  <Aralik ad="Varışta en az" deger={ay.sv} degis={v => set({ sv: v })} min={5} max={60} />
                </div>
                {!agOzet.bos && <AgSecimi ay={ay} set={set} ozet={agOzet} />}
              </Card>
            </div>
          )}
          <p
            id={mesajId}
            role="alert"
            aria-live="assertive"
            className="min-h-5 text-center text-sm font-semibold text-warn"
          >
            {mesaj}
          </p>
          <Button
            type="submit"
            size="lg"
            aria-describedby={mesajId}
            className="h-13 shrink-0 rounded-full text-base font-extrabold shadow-sm"
            disabled={!veri || yuk}
          >
            {(yuk || (!veri && !hata)) && <Loader2 className="animate-spin" aria-hidden="true" />}
            {!veri && !hata ? "Veri yükleniyor…" : yuk ? "Hesaplanıyor…" : "Planla"}
          </Button>
        </form>
      </main>

      {/* ---- Plan: tam ekran harita + panel ---- */}
      {ekran === "plan" && yol && arac && D && (
        <PlanEkrani
          genis={genis}
          acik={acik}
          harita={pad => (
            <PlanHarita
              yol={yol}
              plan={plan}
              acik={acik}
              alts={alts}
              durakAc={setAcik}
              altSec={altSec}
              t0={ay.t0}
              pad={pad}
              noktalar={noktalar}
              fiyat={veri!.fiyat}
              durakEkle={durakEkle}
            />
          )}
          ust={
            <>
              <Button variant="secondary" className="h-10 rounded-full bg-card shadow-md" onClick={kapat}>
                <ArrowLeft aria-hidden="true" />
                Düzenle
              </Button>
              <SecimGrubu
                ad="Plan türü"
                gizliBaslik
                className="flex-1 md:flex-none"
                l={["ucuz", "hizli"] as Tur[]}
                deger={tur}
                degis={v => {
                  setTur(v)
                  setAcik(-1)
                }}
                yaz={v => (v === "ucuz" ? "En ucuz" : "En hızlı")}
                hap
              />
              <Button
                variant="secondary"
                size="icon"
                className="size-10 shrink-0 rounded-full bg-card shadow-md"
                aria-label="Tercihler"
                aria-haspopup="dialog"
                onClick={acan(() => setTercih(true))}
              >
                <SlidersHorizontal aria-hidden="true" />
              </Button>
            </>
          }
        >
          <PlanPanel
            yol={yol}
            plan={plan}
            en={D.en}
            arac={arac}
            t0={ay.t0}
            s0={ay.s0}
            si={ay.si}
            sm={ay.sm}
            hz={ay.hz}
            acik={acik}
            alts={alts}
            durakAc={setAcik}
            durakCikar={durakCikar}
            altSec={altSec}
            tercihAc={() => setTercih(true)}
            sifirla={
              zorla.size || haric.size
                ? () => {
                    setZorla(new Set())
                    setHaric(new Set())
                  }
                : null
            }
            yoldayim={yoldayim}
            durumYazi={durumYazi}
            tk={ay.tk}
            profilBos={veri!.motor.profileEmpty()}
            agSuz={agSuz}
            ulasmaz={ulasmaz}
            sapBek={sapBek}
          />
        </PlanEkrani>
      )}
      <Tercihler acik={tercih} kapat={() => setTercih(false)} ay={ay} set={set} agOzet={agOzet} />
    </div>
  )
}

// Tam ekran plan sayfası: üst çubuk, harita, telefonda sürüklenen alt panel (üç konum), masaüstünde sol panel
type Konum = "dar" | "yari" | "tam"
const SONRAKI: Record<Konum, Konum> = { dar: "yari", yari: "tam", tam: "dar" }
function PlanEkrani({
  genis,
  harita,
  ust,
  acik,
  children,
}: {
  genis: boolean
  harita: (pad: { tl: [number, number]; br: [number, number] }) => React.ReactNode
  ust: React.ReactNode
  acik: number
  children: React.ReactNode
}) {
  const [k, setK] = useState<Konum>("yari"),
    [H, setH] = useState(innerHeight),
    govde = useRef<HTMLDivElement>(null),
    sur = useRef<{ y: number; h: number; tasindi: boolean } | null>(null),
    surdu = useRef(false),
    [cek, setCek] = useState<number | null>(null)
  useEffect(() => {
    const f = () => setH(innerHeight)
    addEventListener("resize", f)
    return () => removeEventListener("resize", f)
  }, [])
  const yuk = { dar: 150, yari: Math.round(H * 0.48), tam: H - 70 }
  const h = cek ?? yuk[k]
  // Haritada durağa dokununca panel açılır ve kart görünür olur
  useEffect(() => {
    if (acik < 0) return
    if (!genis) setK(o => (o === "dar" ? "yari" : o))
    const t = setTimeout(
      () =>
        govde.current?.querySelector(`[data-durak="${acik}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" }),
      80,
    )
    return () => clearTimeout(t)
  }, [acik, genis])
  const pad = useMemo(
    () =>
      genis
        ? {
            tl: [440, 110] as [number, number],
            br: [40, 40] as [number, number],
          }
        : {
            tl: [24, 120] as [number, number],
            br: [24, Math.min(yuk[k], yuk.yari) + 16] as [number, number],
          },
    [genis, k, yuk.yari],
  ) // eslint-disable-line react-hooks/exhaustive-deps
  // Tutamaç: sürüklenir; dokunma/klavye (Enter, Space) sıradaki yüksekliğe geçer
  const bas = (e: React.PointerEvent) => {
    sur.current = { y: e.clientY, h, tasindi: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const git = (e: React.PointerEvent) => {
    const s = sur.current
    if (!s) return
    if (Math.abs(s.y - e.clientY) > 6) s.tasindi = true
    if (s.tasindi) setCek(Math.max(100, Math.min(yuk.tam, s.h + s.y - e.clientY)))
  }
  const bit = (e: React.PointerEvent) => {
    const s = sur.current
    if (!s) return
    sur.current = null
    setCek(null)
    surdu.current = s.tasindi
    if (!s.tasindi) return
    const son = s.h + s.y - e.clientY
    setK(
      (Object.entries(yuk) as [Konum, number][]).reduce((p, q) =>
        Math.abs(q[1] - son) < Math.abs(p[1] - son) ? q : p,
      )[0],
    )
  }
  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-[#E3E6E9]">
      {harita(pad)}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[500] flex items-center gap-2 px-3 pt-[max(12px,var(--ust-bosluk))] md:left-[436px] [&>*]:pointer-events-auto">
        {ust}
      </div>
      {genis ? (
        <aside
          ref={govde}
          aria-label="Plan"
          className="absolute top-3 bottom-3 left-3 z-[500] w-[420px] overflow-y-auto overscroll-contain rounded-3xl bg-card p-4 shadow-xl"
        >
          {children}
        </aside>
      ) : (
        <section
          aria-label="Plan"
          className={cn(
            "absolute inset-x-0 bottom-0 z-[500] flex flex-col rounded-t-3xl bg-card shadow-[0_-6px_24px_rgba(33,30,25,.18)]",
            cek == null && "transition-[height] duration-300 ease-out motion-reduce:transition-none",
          )}
          style={{ height: h }}
        >
          <button
            type="button"
            className="grid h-8 shrink-0 cursor-grab touch-none place-items-center"
            aria-label={k === "tam" ? "Paneli küçült" : "Paneli büyüt"}
            onPointerDown={bas}
            onPointerMove={git}
            onPointerUp={bit}
            onPointerCancel={bit}
            onClick={() => {
              if (surdu.current) {
                surdu.current = false
                return
              }
              setK(SONRAKI[k])
            }}
          >
            <span aria-hidden="true" className="h-1.5 w-11 rounded-full bg-border" />
          </button>
          <div
            ref={govde}
            className={cn(
              "min-h-0 flex-1 overscroll-contain px-4 pb-[max(16px,var(--alt-bosluk))]",
              k === "dar" && cek == null ? "overflow-hidden" : "overflow-y-auto",
            )}
          >
            {children}
          </div>
        </section>
      )}
      {!genis && k === "tam" && (
        <Button
          variant="secondary"
          size="icon"
          className="absolute top-[max(12px,var(--ust-bosluk))] right-3 z-[600] size-10 rounded-full bg-card shadow-md"
          aria-label="Paneli küçült"
          onClick={() => setK("yari")}
        >
          <X aria-hidden="true" />
        </Button>
      )}
    </div>
  )
}
