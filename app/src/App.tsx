import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ArrowLeft, Loader2, Plus, SlidersHorizontal, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { TooltipProvider } from "@/components/ui/tooltip"
import { AracSec } from "@/components/AracSec"
import { YerSec } from "@/components/YerSec"
import { Kaydirici, Tercihler } from "@/components/Tercihler"
import { PlanHarita } from "@/components/PlanHarita"
import { PlanPanel } from "@/components/PlanPanel"
import { adaylar, alternatif, coz, enerji, profil, yolAl } from "@/motor/plan"
import type { Ayar, Durum, Tur, Yol } from "@/motor/plan"
import { veriYukle } from "@/motor/veri"
import type { Arac, Veri, Yer } from "@/motor/veri"
import { cn } from "@/lib/utils"

const VARSAYILAN: Ayar = { s0: 80, sv: 15, si: 15, sx: 30, sa: 65, sm: 85, es: true, guc: 100, sap: 1, hz: 130, tk: null, t0: Date.now() }
const oku = <T,>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) || "null") } catch { return null } }
const yaz = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* gizli pencere */ } }
const yerelZaman = (ms: number) => { const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16) }

// Masaüstü mü? (md: 768px) — panel solda sabit, mobilde alttan sürüklenir
function useGenis() {
  const q = "(min-width: 768px)", [g, setG] = useState(() => matchMedia(q).matches)
  useEffect(() => { const m = matchMedia(q), f = () => setG(m.matches); m.addEventListener("change", f); return () => m.removeEventListener("change", f) }, [])
  return g
}

export default function App() {
  const [veri, setVeri] = useState<Veri | null>(null), [hata, setHata] = useState("")
  const [a, setA] = useState<Yer | null>(null), [b, setB] = useState<Yer | null>(null), [ara, setAra] = useState<(Yer | null)[]>([])
  const [arac, setArac] = useState<Arac | null>(null)
  const [ay, setAy] = useState<Ayar>(() => ({ ...VARSAYILAN, ...oku<Partial<Ayar>>("wk.proto.rota"), t0: Date.now() }))
  const [yol, setYol] = useState<Yol | null>(null), [tur, setTur] = useState<Tur>("ucuz"), [acik, setAcik] = useState(-1)
  const [zorla, setZorla] = useState<Set<string>>(new Set()), [haric, setHaric] = useState<Set<string>>(new Set())
  const [ekran, setEkran] = useState<"form" | "plan">("form"), [tercih, setTercih] = useState(false), [mesaj, setMesaj] = useState(""), [yuk, setYuk] = useState(false)
  const genis = useGenis()

  useEffect(() => {
    veriYukle().then(v => {
      setVeri(v)
      const id = oku<string>("wk.proto.arac") ?? oku<{ araclar?: { id: string }[] }>("wattkac.profil.v1")?.araclar?.[0]?.id
      const x = v.araclar.find(r => r.id === id); if (x) setArac(x)
    }).catch(() => setHata("Veri yüklenemedi. Bağlantını kontrol et."))
  }, [])
  const set = useCallback((p: Partial<Ayar>) => setAy(o => { const n = { ...o, ...p }; const { t0: _, ...k } = n; void _; yaz("wk.proto.rota", k); return n }), [])

  // Plan: ayarlar, araç, zorunlu/çıkarılan duraklar değişince yeniden hesaplanır
  const D = useMemo<Durum | null>(() => {
    if (!veri || !yol || !arac) return null
    const en = enerji(arac, yol, ay)
    return { a: arac, y: yol, en, ad: adaylar(yol, veri.st, veri.fiyat, ay), ay, zorla, haric }
  }, [veri, yol, arac, ay, zorla, haric])
  const plan = useMemo(() => D ? coz(D, tur) : null, [D, tur])
  const alts = useMemo(() => D && plan && acik >= 0 && plan.dur[acik] ? alternatif(D, acik, plan, tur) : [], [D, plan, acik, tur])
  useEffect(() => { if (plan && acik >= plan.dur.length) setAcik(-1) }, [plan, acik])

  // Geri tuşu planı kapatır (sitedeki gibi)
  useEffect(() => { const f = () => setEkran("form"); addEventListener("popstate", f); return () => removeEventListener("popstate", f) }, [])
  const kapat = () => { if (history.state?.rp) history.back(); else setEkran("form") }

  async function planla() {
    if (!veri) return
    if (!b) return setMesaj("Nereye gideceğini seç.")
    if (!arac) return setMesaj("Aracını seç.")
    setMesaj(""); setYuk(true)
    try {
      let bas = a
      if (!bas) {
        const p = await new Promise<GeolocationPosition>((ok, no) => navigator.geolocation.getCurrentPosition(ok, no, { timeout: 10000, maximumAge: 300000 })).catch(() => null)
        if (!p) { setMesaj("Konumun alınamadı. Başlangıç noktası seç."); return }
        bas = { ad: "Konumum", lat: p.coords.latitude, lon: p.coords.longitude }
      }
      const nok = [bas, ...ara.filter((y): y is Yer => !!y), b]
      const y0 = await yolAl(nok, veri.st)
      if (!y0) { setMesaj("Rota alınamadı. Biraz sonra yeniden dene."); return }
      const y = { ...y0, pr: await profil(y0) }
      setZorla(new Set()); setHaric(new Set()); setAcik(-1); setYol(y); set({ t0: ay.t0 })
      setEkran("plan"); history.pushState({ rp: 1 }, "")
    } finally { setYuk(false) }
  }

  const durakCikar = (i: number) => { if (!plan) return; const id = plan.dur[i].x.s.id; setHaric(h => new Set(h).add(id)); setZorla(z => { const n = new Set(z); n.delete(id); return n }); setAcik(-1) }
  const altSec = (id: string, i: number) => { if (!plan) return; const eski = plan.dur[i].x.s.id; setHaric(h => { const n = new Set(h).add(eski); n.delete(id); return n }); setZorla(z => { const n = new Set(z); n.delete(eski); n.add(id); return n }) }

  if (hata) return <div className="grid h-full place-items-center p-6 text-center text-muted-foreground">{hata}</div>
  return (
    <TooltipProvider delayDuration={200}>
      <div className="h-full bg-background text-foreground">
        {/* ---- Form: tek ekran ---- */}
        <main className={cn("mx-auto flex h-full max-w-lg flex-col gap-3 p-4", ekran === "plan" && "hidden")}>
          <header className="flex items-center justify-between pt-1">
            <h1 className="text-xl font-extrabold tracking-tight">Rota planla</h1>
            <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-gold">React prototipi</span>
          </header>
          <Card className="gap-3 rounded-3xl p-4">
            <div className="relative space-y-2 before:absolute before:top-5 before:bottom-5 before:left-[19px] before:w-0.5 before:border-l-2 before:border-dotted before:border-border">
              <YerSec nokta="bas" deger={a} yerler={veri?.yerler ?? []} yerTutucu="Konumum" konumum sec={setA} />
              {ara.map((y, i) => <YerSec key={i} nokta="ara" deger={y} yerler={veri?.yerler ?? []} yerTutucu="Ara durak" sec={v => setAra(l => l.map((o, k) => k === i ? v : o))} temizle={() => setAra(l => l.filter((_, k) => k !== i))} />)}
              <YerSec nokta="son" deger={b} yerler={veri?.yerler ?? []} yerTutucu="Nereye?" sec={setB} />
            </div>
            {ara.length < 3 && <Button variant="ghost" size="sm" className="w-fit rounded-full text-gold" onClick={() => setAra(l => [...l, null])}><Plus />Ara durak ekle</Button>}
            <div className="grid gap-1.5"><Label htmlFor="cikis" className="text-xs text-muted-foreground">Yola çıkış</Label>
              <Input id="cikis" type="datetime-local" className="h-11 rounded-xl" value={yerelZaman(ay.t0)} onChange={e => { const t = new Date(e.target.value).getTime(); if (t) setAy(o => ({ ...o, t0: t })) }} /></div>
            <div className="grid gap-1.5"><Label className="text-xs text-muted-foreground">Araç</Label>
              <AracSec araclar={veri?.araclar ?? []} secili={arac} sec={x => { setArac(x); yaz("wk.proto.arac", x.id) }} /></div>
            <div className="grid grid-cols-2 gap-3">
              <Kaydirici ad="Başlangıçta şarjım" deger={ay.s0} degis={v => set({ s0: v })} />
              <Kaydirici ad="Varışta en az" deger={ay.sv} degis={v => set({ sv: v })} min={5} max={60} />
            </div>
          </Card>
          <div className="flex-1" />
          {mesaj && <p className="text-center text-sm font-semibold text-warn" role="alert">{mesaj}</p>}
          <Button size="lg" className="h-13 rounded-full text-base font-extrabold shadow-sm" disabled={!veri || yuk} onClick={planla}>
            {yuk || !veri ? <Loader2 className="animate-spin" /> : null}{!veri ? "Veri yükleniyor…" : yuk ? "Hesaplanıyor…" : "Planla"}
          </Button>
        </main>

        {/* ---- Plan: tam ekran harita + panel ---- */}
        {ekran === "plan" && yol && arac && D && (
          <PlanEkrani genis={genis}
            harita={pad => <PlanHarita yol={yol} plan={plan} acik={acik} alts={alts} durakAc={setAcik} altSec={altSec} t0={ay.t0} pad={pad} />}
            ust={<>
              <Button variant="secondary" className="h-10 rounded-full bg-card shadow-md" onClick={kapat}><ArrowLeft />Düzenle</Button>
              <Tabs value={tur} onValueChange={v => { setTur(v as Tur); setAcik(-1) }} className="flex-1 md:flex-none">
                <TabsList className="h-10 w-full rounded-full bg-card p-1 shadow-md"><TabsTrigger value="ucuz" className="rounded-full data-[state=active]:bg-primary">En ucuz</TabsTrigger><TabsTrigger value="hizli" className="rounded-full data-[state=active]:bg-primary">En hızlı</TabsTrigger></TabsList>
              </Tabs>
              <Button variant="secondary" size="icon" className="size-10 rounded-full bg-card shadow-md" aria-label="Tercihler" onClick={() => setTercih(true)}><SlidersHorizontal /></Button>
            </>}
            acik={acik}
          >
            <PlanPanel yol={yol} plan={plan} en={D.en} arac={arac} t0={ay.t0} s0={ay.s0} si={ay.si} sm={ay.sm} hz={ay.hz} acik={acik} alts={alts}
              durakAc={setAcik} durakCikar={durakCikar} altSec={altSec} tercihAc={() => setTercih(true)}
              sifirla={zorla.size || haric.size ? () => { setZorla(new Set()); setHaric(new Set()) } : null} />
          </PlanEkrani>
        )}
        <Tercihler acik={tercih} kapat={() => setTercih(false)} ay={ay} set={set} />
      </div>
    </TooltipProvider>
  )
}

// Tam ekran plan sayfası: üst çubuk, harita, mobilde sürüklenen alt panel (üç konum), masaüstünde sol panel
type Konum = "dar" | "yari" | "tam"
function PlanEkrani({ genis, harita, ust, acik, children }: { genis: boolean; harita: (pad: { tl: [number, number]; br: [number, number] }) => React.ReactNode; ust: React.ReactNode; acik: number; children: React.ReactNode }) {
  const [k, setK] = useState<Konum>("yari"), [H, setH] = useState(innerHeight), govde = useRef<HTMLDivElement>(null), sur = useRef<{ y: number; h: number } | null>(null), [cek, setCek] = useState<number | null>(null)
  useEffect(() => { const f = () => setH(innerHeight); addEventListener("resize", f); return () => removeEventListener("resize", f) }, [])
  const yuk = { dar: 150, yari: Math.round(H * .48), tam: H - 70 }
  const h = cek ?? yuk[k]
  // Haritada durağa dokununca panel açılır ve kart görünür olur
  useEffect(() => {
    if (acik < 0) return
    if (!genis && k === "dar") setK("yari")
    const t = setTimeout(() => govde.current?.querySelector(`[data-durak="${acik}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 80)
    return () => clearTimeout(t)
  }, [acik, genis]) // eslint-disable-line react-hooks/exhaustive-deps
  const pad = useMemo(() => genis ? { tl: [440, 110] as [number, number], br: [40, 40] as [number, number] } : { tl: [24, 120] as [number, number], br: [24, Math.min(yuk[k], yuk.yari) + 16] as [number, number] }, [genis, k, H]) // eslint-disable-line react-hooks/exhaustive-deps
  const bas = (e: React.PointerEvent) => { sur.current = { y: e.clientY, h }; (e.target as HTMLElement).setPointerCapture(e.pointerId) }
  const git = (e: React.PointerEvent) => { if (sur.current) setCek(Math.max(100, Math.min(yuk.tam, sur.current.h + sur.current.y - e.clientY))) }
  const bit = (e: React.PointerEvent) => {
    if (!sur.current) return
    const d = sur.current.y - e.clientY, son = sur.current.h + d; sur.current = null; setCek(null)
    if (Math.abs(d) < 6) { setK(k === "dar" ? "yari" : k === "yari" ? "tam" : "dar"); return }
    setK((Object.entries(yuk) as [Konum, number][]).reduce((p, q) => Math.abs(q[1] - son) < Math.abs(p[1] - son) ? q : p)[0])
  }
  return (
    <div className="fixed inset-0 z-10 overflow-hidden bg-[#E3E6E9]">
      {harita(pad)}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[500] flex items-center gap-2 p-3 md:left-[436px] [&>*]:pointer-events-auto">{ust}</div>
      {genis ? (
        <aside className="absolute top-3 bottom-3 left-3 z-[500] w-[420px] overflow-y-auto overscroll-contain rounded-3xl bg-card p-4 shadow-xl" ref={govde}>{children}</aside>
      ) : (
        <section className={cn("absolute inset-x-0 bottom-0 z-[500] flex flex-col rounded-t-3xl bg-card shadow-[0_-6px_24px_rgba(33,30,25,.18)]", cek == null && "transition-[height] duration-300 ease-out")} style={{ height: h }} aria-label="Plan">
          <div className="grid h-7 shrink-0 cursor-grab touch-none place-items-center" onPointerDown={bas} onPointerMove={git} onPointerUp={bit} onPointerCancel={bit} role="button" aria-label="Paneli büyüt/küçült">
            <span className="h-1.5 w-11 rounded-full bg-border" />
          </div>
          <div ref={govde} className={cn("min-h-0 flex-1 overscroll-contain px-4 pb-[max(16px,env(safe-area-inset-bottom))]", k === "dar" && cek == null ? "overflow-hidden" : "overflow-y-auto")}>{children}</div>
        </section>
      )}
      {!genis && k === "tam" && <Button variant="secondary" size="icon" className="absolute top-3 right-3 z-[600] size-10 rounded-full bg-card shadow-md" aria-label="Paneli küçült" onClick={() => setK("yari")}><X /></Button>}
    </div>
  )
}
