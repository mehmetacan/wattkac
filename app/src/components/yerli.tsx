// Yerli HTML denetimleri, shadcn görünümünde (modern-web-guidance: native dialog, range, switch, radio).
// Radix'in div tabanlı Dialog/Sheet/Slider/Switch/ToggleGroup bileşenleri yerine bunlar kullanılır.
import { useEffect, useEffectEvent, useId, useState, useRef } from "react"
import type { ComponentProps, ReactNode } from "react"
import { useAsagiCek } from "@/components/asagiCek"
import { IC } from "@/components/simge"
import { cn } from "@/lib/utils"

/** Son işlem dokunma mı (klavye değil). */
let dokundu = false
addEventListener("pointerdown", () => (dokundu = true), true)
addEventListener("keydown", () => (dokundu = false), true)

/** Dokunarak kapanan pencereden dönen odak: açan düğmede odak halkası çizilmez. */
function sessizOdak() {
  const el = document.activeElement
  if (!dokundu || !(el instanceof HTMLElement) || el === document.body) return
  el.dataset.sessiz = ""
  el.addEventListener("blur", () => delete el.dataset.sessiz, { once: true })
}

/**
 * Yerli <dialog> penceresi: `acik` olunca showModal ile açılır. Esc, Android geri hareketi ve arka plana dokunma
 * (closedby="any") tarayıcıdan gelir; odak tuzağı ve body kilidi yazılmaz. Kapanınca odak açan düğmeye döner.
 */
export function usePencere(acik: boolean, kapat: () => void, o: { ilkOdak?: string; arkaKapatir?: boolean } = {}) {
  const { ilkOdak, arkaKapatir = true } = o
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (acik && !d.open) {
      d.showModal()
      if (ilkOdak) d.querySelector<HTMLElement>(ilkOdak)?.focus()
    } else if (!acik && d.open) d.close()
    return () => {
      if (d.open) d.close()
    }
  }, [acik, ilkOdak])
  const kapandi = useEffectEvent(kapat)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    const f = () => {
      sessizOdak()
      kapandi()
    }
    // closedby desteklemeyen tarayıcılarda (Safari) arka plana dokunma: tıklama dialog'un kendisine (::backdrop) düşer
    const t = (e: MouseEvent) => {
      if (arkaKapatir && e.target === d && !("closedBy" in HTMLDialogElement.prototype)) d.close()
    }
    d.addEventListener("close", f)
    d.addEventListener("click", t)
    return () => {
      d.removeEventListener("close", f)
      d.removeEventListener("click", t)
    }
  }, [arkaKapatir])
  return ref
}

const BilgiDugmesi = ({ id, acik, degis }: { id: string; acik: boolean; degis: (v: boolean) => void }) => (
  <button
    type="button"
    className="wk-ikon -mt-1"
    aria-label="Bilgi"
    aria-expanded={acik}
    aria-controls={id}
    onClick={() => degis(!acik)}
  >
    {IC.bilgi}
  </button>
)

/* Alttan açılan pencere: başlık, kaydırılan içerik ve alt satır. */
export function AltPencere({
  acik,
  kapat,
  baslik,
  aciklama,
  children,
  alt,
  ilkOdak,
  bilgi,
  cekilir = false,
}: {
  acik: boolean
  kapat: () => void
  baslik: string
  aciklama?: string
  children: ReactNode
  alt?: ReactNode
  ilkOdak?: string
  /** ⓘ düğmesine dokununca başlığın altında açılan açıklama. */
  bilgi?: string
  /** Telefonda aşağı çekilerek kapanır; üstünde tutamağı olur. */
  cekilir?: boolean
}) {
  const ref = usePencere(acik, kapat, { ilkOdak }),
    id = useId()
  const [bilgiAcik, setBilgiAcik] = useState(false)
  const govde = useAsagiCek(ref, cekilir)
  return (
    <dialog ref={ref} className="wk-alt" aria-labelledby={id} {...({ closedby: "any" } as object)}>
      <div className="wk-alt-ic">
        {cekilir && <div className="wk-tutamak" data-tutamak aria-hidden="true" />}
        <header className="flex items-start gap-3 px-5 pt-5 pb-3">
          <div className="min-w-0 flex-1">
            <h1 id={id} className="text-lg font-extrabold">
              {baslik}
            </h1>
            {aciklama && <p className="text-sm text-muted-foreground">{aciklama}</p>}
          </div>
          {bilgi && <BilgiDugmesi id={`${id}-b`} acik={bilgiAcik} degis={setBilgiAcik} />}
          <button type="button" className="wk-ikon -mt-1 -mr-1" aria-label="Kapat" onClick={() => ref.current?.close()}>
            {IC.x}
          </button>
        </header>
        {bilgi && (
          <p
            id={`${id}-b`}
            hidden={!bilgiAcik}
            className="mx-5 mb-3 rounded-xl bg-secondary p-3 text-[13px] leading-relaxed"
          >
            {bilgi}
          </p>
        )}
        <div ref={govde} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-3">
          {children}
        </div>
        {alt && <footer className="px-5 pt-2 pb-[max(16px,env(safe-area-inset-bottom))]">{alt}</footer>}
      </div>
    </dialog>
  )
}

const yuzde = (v: number) => `%${v}`

/* Kaydırıcı: <input type="range">, değeri yanında yazılı ve aria-valuetext ile okunur */
export function Aralik({
  ad,
  deger,
  degis,
  min = 5,
  max = 100,
  adim = 5,
  bicim = yuzde,
}: {
  ad: string
  deger: number
  degis: (v: number) => void
  min?: number
  max?: number
  adim?: number
  bicim?: (v: number) => string
}) {
  const id = useId()
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-[13px] font-medium whitespace-nowrap">
          {ad}
        </label>
        <output htmlFor={id} className="text-sm font-extrabold text-gold">
          {bicim(deger)}
        </output>
      </div>
      <input
        id={id}
        type="range"
        className="wk-aralik"
        min={min}
        max={max}
        step={adim}
        value={deger}
        aria-valuetext={bicim(deger)}
        style={
          {
            "--ilerleme": `${((deger - min) / (max - min)) * 100}%`,
          } as React.CSSProperties
        }
        onChange={e => degis(Number(e.target.value))}
      />
    </div>
  )
}

type AnahtarOz = Omit<ComponentProps<"input">, "type" | "checked" | "onChange"> & {
  deger: boolean
  degis: (v: boolean) => void
}

/** Açık/kapalı anahtar: <input type="checkbox" switch> (Safari yerli; diğerlerinde role="switch" ve CSS ile aynı görünüm). */
export function AnahtarKutusu({ deger, degis, className = "wk-anahtar", ...oz }: AnahtarOz) {
  return (
    <input
      {...oz}
      type="checkbox"
      role="switch"
      aria-checked={deger}
      className={className}
      {...({ switch: "" } as object)}
      checked={deger}
      onChange={e => degis(e.target.checked)}
    />
  )
}

/** Etiketli anahtar satırı. */
export function Anahtar({ ad, deger, degis }: { ad: ReactNode; deger: boolean; degis: (v: boolean) => void }) {
  const id = useId()
  return (
    <div className="flex min-h-11 items-center justify-between gap-4 rounded-xl bg-secondary px-3 py-2">
      <label htmlFor={id} className="text-sm leading-snug">
        {ad}
      </label>
      <AnahtarKutusu id={id} deger={deger} degis={degis} />
    </div>
  )
}

/* Tek seçim: fieldset + legend + radyo düğmeleri, çip görünümünde */
export function SecimGrubu<T extends string | number>({
  ad,
  l,
  deger,
  degis,
  yaz,
  gizliBaslik,
  className,
  hap,
}: {
  ad: ReactNode
  l: T[]
  deger: T
  degis: (v: T) => void
  yaz: (v: T) => ReactNode
  gizliBaslik?: boolean
  className?: string
  hap?: boolean
}) {
  const ad2 = useId()
  return (
    <fieldset className={cn("min-w-0", !hap && "space-y-2", className)}>
      <legend className={cn("mb-2 text-sm font-medium", gizliBaslik && "sr-only")}>{ad}</legend>
      <div className={cn("wk-secim", hap && "hap")}>
        {l.map(v => (
          <label key={String(v)}>
            <input type="radio" name={ad2} value={String(v)} checked={v === deger} onChange={() => degis(v)} />
            <span>{yaz(v)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/* Arama penceresi: telefonda tam ekran <dialog>, masaüstünde ortada. Arama kutusu üstte kalır; ekran klavyesi listeyi örtmez. */
export function AramaPenceresi({
  acik,
  kapat,
  baslik,
  children,
}: {
  acik: boolean
  kapat: () => void
  baslik: string
  children: ReactNode
}) {
  // showModal() odağı ilk düğmeye (Kapat) verir; arama penceresinde odak arama kutusuna gider (klavye hemen açılır)
  const ref = usePencere(acik, kapat, { ilkOdak: "input" }),
    id = useId()
  return (
    <dialog ref={ref} className="wk-arama" aria-labelledby={id} {...({ closedby: "any" } as object)}>
      <div className="flex h-full flex-col">
        <header className="flex items-center gap-2 px-3 pt-[max(12px,env(safe-area-inset-top))] pb-1">
          <h1 id={id} className="flex-1 pl-1 text-base font-extrabold">
            {baslik}
          </h1>
          <button type="button" className="wk-ikon" aria-label="Kapat" onClick={() => ref.current?.close()}>
            {IC.x}
          </button>
        </header>
        <div className="min-h-0 flex-1">{children}</div>
      </div>
    </dialog>
  )
}

// Pencereyi açan düğme önce odağı alır: macOS/iOS Safari tıklanan düğmeye odak vermez; o zaman pencere kapanınca
// odak sayfa gövdesine düşer (VoiceOver ve klavye kullanıcısı yerini kaybeder). Yerli <dialog> kapanınca odağı buraya döndürür.
export const acan = (ac: () => void) => (e: { currentTarget: HTMLElement }) => {
  e.currentTarget.focus({ preventScroll: true })
  ac()
}
