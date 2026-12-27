// Tam ekran plan: harita, üst çubuk ve plan paneli. Telefonda panel üç konumlu, sürüklenen bir alt penceredir; masaüstünde solda sabit.
import { createContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from "react"
import { IC } from "@/components/simge"
import { Button } from "@/components/ui/button"
import { hedefKonum, surBasla, surIlerle, type Surukleme } from "@/lib/sheet"
import { cn } from "@/lib/utils"

type Konum = "dar" | "yari" | "tam"
const SIRA: readonly Konum[] = ["dar", "yari", "tam"]
const SONRAKI: Record<Konum, Konum> = { dar: "yari", yari: "tam", tam: "dar" }
/** Sürüklerken panelin en az yüksekliği, px. */
const EN_AZ = 100

/** Haritanın panel ve üst çubukla örtülen kenar boşlukları (sığdırma ve açılır pencere kaydırması için). */
export type Pad = { tl: [number, number]; br: [number, number] }
export const PlanPad = createContext<Pad>({ tl: [24, 120], br: [24, 24] })

/** Telefonun alt tuş ya da hareket çubuğunun yüksekliği, px (index.css: html). */
const altBosluk = () => parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom) || 0
/** Dar panelde not, özet ve Google Haritalar düğmesi alt çubuğun üstünde kalır; bas: bunların yüksekliği (tutamak 44, altta pay 6 px). */
const yukseklikler = (H: number, bas: number): Record<Konum, number> => ({
  dar: Math.max(168, bas + 50) + altBosluk(),
  yari: Math.round(H * 0.48),
  tam: H - 70,
})

/** Panelin başının (PlanPanel: data-bas) yüksekliği; not eklenince ya da yazı büyüyünce değişir. */
function useBas(govde: RefObject<HTMLElement | null>, genis: boolean) {
  const [bas, setBas] = useState(0)
  useEffect(() => {
    if (genis) return
    const o = new ResizeObserver(([e]) => setBas(e.contentRect.height))
    const b = govde.current?.querySelector("[data-bas]")
    if (b) o.observe(b)
    return () => o.disconnect()
  }, [govde, genis])
  return bas
}

const boyutDinle = (f: () => void) => {
  addEventListener("resize", f)
  return () => removeEventListener("resize", f)
}
const useEkranYuksekligi = () => useSyncExternalStore(boyutDinle, () => innerHeight)

/** Masaüstünde soldaki panel; telefonda alt pencerenin konumdaki yüksekliği (en çok yarım ekran sayılır). */
function haritaBoslugu(genis: boolean, h: number, yari: number): Pad {
  if (genis) return { tl: [440, 110], br: [40, 40] }
  return { tl: [24, 120], br: [24, Math.min(h, yari) + 16] }
}

type Hal = Surukleme & { kare: number; tam: number }

/**
 * Tutamak: sürüklenir; dokunma ve klavye (Enter, Space) sıradaki konuma geçer.
 * Sürüklerken yalnızca alt pencereye transform yazılır (kare başına bir kez, React çizimi yok); bırakınca en yakın konuma
 * (hızlı fırlatmada hareket yönündekine) geçilir ve CSS geçişi oradan devam eder.
 */
function Tutamak({
  k,
  sec,
  yuk,
  sheet,
}: {
  k: Konum
  sec: (k: Konum) => void
  yuk: Record<Konum, number>
  sheet: RefObject<HTMLElement | null>
}) {
  const sur = useRef<Hal | null>(null)
  const surdu = useRef(false)
  const bas = (e: React.PointerEvent) => {
    sur.current = { ...surBasla(e, yuk[k]), kare: 0, tam: sheet.current?.offsetHeight ?? 0 }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const git = (e: React.PointerEvent) => {
    const x = sur.current
    if (!x) return
    if (surIlerle(x, e, EN_AZ, yuk.tam)) sheet.current?.classList.add("surukle")
    if (!x.oynadi) return
    x.kare ||= requestAnimationFrame(() => {
      x.kare = 0
      sheet.current?.style.setProperty("transform", `translate3d(0, ${x.tam - x.h}px, 0)`)
    })
  }
  const bit = () => {
    const x = sur.current
    sur.current = null
    if (!x) return
    cancelAnimationFrame(x.kare)
    sheet.current?.classList.remove("surukle")
    sheet.current?.style.removeProperty("transform")
    surdu.current = x.oynadi
    if (x.oynadi) sec(hedefKonum(SIRA, yuk, x))
  }
  const tik = () => {
    if (surdu.current) surdu.current = false
    else sec(SONRAKI[k])
  }
  return (
    <button
      type="button"
      className="grid h-8 shrink-0 cursor-grab touch-none place-items-center"
      aria-label={k === "tam" ? "Paneli küçült" : "Paneli büyüt"}
      onPointerDown={bas}
      onPointerMove={git}
      onPointerUp={bit}
      onPointerCancel={bit}
      onClick={tik}
    >
      <span aria-hidden="true" className="h-1.5 w-11 rounded-full bg-border" />
    </button>
  )
}

/** Haritada durağa dokununca dar panel yarıya açılır, seçim kalkınca (elle değiştirilmediyse) yeniden daralır. */
function useKonum(acik: number, genis: boolean) {
  const [k, setK] = useState<Konum>("yari")
  const [onceki, setOnceki] = useState(acik)
  const [acildi, setAcildi] = useState(false)
  const sec = (y: Konum) => {
    setAcildi(false)
    setK(y)
  }
  if (acik !== onceki) {
    setOnceki(acik)
    if (acik < 0 && acildi) sec("dar")
    if (acik >= 0 && !genis && k === "dar") {
      setK("yari")
      setAcildi(true)
    }
  }
  return [k, sec] as const
}

/** Açılan durağın kartı panelde görünür olur; seçim kalkınca panel önceki yerine döner. Dar panelde hep baş görünür. */
function useDurakGoster(acik: number, dar: boolean, govde: RefObject<HTMLElement | null>) {
  const once = useRef<number | null>(null)
  useEffect(() => {
    const g = govde.current
    if (!g) return
    if (acik < 0) {
      if (once.current !== null) g.scrollTo(0, once.current)
      once.current = null
      return
    }
    once.current ??= g.scrollTop
    const t = setTimeout(() => {
      const el = g.querySelector(`[data-durak="${acik}"]`)
      // scrollIntoView ekranın dışına taşan pencerenin kendisini de kaydırır; yalnızca içerik kaydırılır
      if (el)
        g.scrollBy({ top: el.getBoundingClientRect().top - g.getBoundingClientRect().top - 8, behavior: "smooth" })
    }, 80)
    return () => clearTimeout(t)
  }, [acik, govde])
  useEffect(() => {
    // Dar panel kaydırma kutusu değildir (overflow-clip): süren yumuşak kaydırma da başı gizleyemez; açılınca baştan başlar
    if (!dar) govde.current?.scrollTo(0, 0)
  }, [dar, govde])
}

type Ozellik = {
  genis: boolean
  harita: React.ReactNode
  ust: React.ReactNode
  acik: number
  children: React.ReactNode
}

function AltPencere({
  k,
  setK,
  yuk,
  H,
  govde,
  children,
}: {
  k: Konum
  setK: (k: Konum) => void
  yuk: Record<Konum, number>
  H: number
  govde: RefObject<HTMLDivElement | null>
  children: React.ReactNode
}) {
  const sheet = useRef<HTMLElement>(null)
  const stil = { "--h": `${yuk[k]}px`, "--gizli": `${H - yuk[k]}px` } as React.CSSProperties
  return (
    <section
      ref={sheet}
      aria-label="Plan"
      style={stil}
      className="wk-plan-sheet absolute inset-x-0 bottom-0 z-[500] flex flex-col rounded-t-3xl bg-card shadow-[0_-6px_24px_rgba(33,30,25,.18)]"
    >
      <Tutamak k={k} sec={setK} yuk={yuk} sheet={sheet} />
      <div
        ref={govde}
        className={cn(
          "min-h-0 flex-1 overscroll-contain px-4 pb-[calc(max(16px,var(--alt-bosluk))+var(--gizli))]",
          k === "dar" ? "overflow-clip" : "overflow-y-auto",
        )}
      >
        {children}
      </div>
    </section>
  )
}

export function PlanEkrani({ genis, harita, ust, acik, children }: Ozellik) {
  const H = useEkranYuksekligi()
  const [k, setK] = useKonum(acik, genis)
  const govde = useRef<HTMLDivElement>(null)
  useDurakGoster(acik, !genis && k === "dar", govde)
  const yuk = yukseklikler(H, useBas(govde, genis))
  const h = yuk[k]
  const pad = useMemo(() => haritaBoslugu(genis, h, yuk.yari), [genis, h, yuk.yari])
  return (
    <div className="fixed inset-0 z-50 overflow-clip bg-[#E3E6E9]">
      <PlanPad value={pad}>{harita}</PlanPad>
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
        <AltPencere k={k} setK={setK} yuk={yuk} H={H} govde={govde}>
          {children}
        </AltPencere>
      )}
      {!genis && k === "tam" && (
        <Button
          variant="secondary"
          size="icon"
          className="absolute top-[max(12px,var(--ust-bosluk))] right-3 z-[600] size-10 rounded-full bg-card shadow-md"
          aria-label="Paneli küçült"
          onClick={() => setK("yari")}
        >
          {IC.x}
        </Button>
      )}
    </div>
  )
}
