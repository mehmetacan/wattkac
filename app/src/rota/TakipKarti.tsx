// Yolda takip kartı: sıradaki şarj durağına kalan yol, hangi yanda ve neyin içinde olduğu, varışa kalan. Yaklaşınca uyarır.
import { useEffect, useEffectEvent, useRef, useState } from "react"
import { U } from "@/components/simge"
import { oku, yaz } from "@/lib/depo"
import { saat, sure, uzaklik } from "@/lib/bicim"
import { pretty } from "@/lib/metin"
import { cn } from "@/lib/utils"
import { yanYer } from "@/lib/yanYer"
import { YANINDA_M, type Plan, type Siradaki, type TakipHali, type Yol } from "@/motor/plan"
import { duyur, sustur } from "./sesliUyari"
import type { TakipKonum } from "./useTakip"

/** Uyarı uzaklıkları, metre; küçükten büyüğe. */
const UYARI_M = [1000, 5000]
const SES = "wk.takip.ses"

const adi = ({ z }: Siradaki) => `${pretty(z.x.s.brand)} · ${z.x.s.name}`
const uyariMetni = (s: Siradaki, yan: string) =>
  `${uzaklik(s.m)} sonra şarj durağın: ${pretty(s.z.x.s.brand)}, ${s.z.x.s.name}. ${yan && `${yan}.`}`

/** Her durak için her uzaklıkta bir kez duyurulur; yakından başlanırsa uzak uyarı atlanır. */
function useDuyuru(s: Siradaki | null, yan: string, sesli: boolean) {
  const soylenen = useRef(new Set<string>())
  const esik = s && s.m > YANINDA_M ? UYARI_M.find(m => s.m <= m) : undefined
  const anahtar = s && esik ? `${s.z.x.s.id}:${esik}` : ""
  const soyle = useEffectEvent(() => {
    if (sesli && s) duyur(uyariMetni(s, yan))
  })
  useEffect(() => {
    if (!anahtar || soylenen.current.has(anahtar)) return
    soylenen.current.add(anahtar)
    soyle()
  }, [anahtar])
}

function useSes() {
  const [sesli, setSesli] = useState(() => oku(SES) !== "0")
  const degis = () => {
    setSesli(!sesli)
    yaz(SES, sesli ? "0" : "1")
    if (sesli) sustur()
  }
  return [sesli, degis] as const
}

function SesDugmesi({ sesli, degis }: { sesli: boolean; degis: () => void }) {
  return (
    <button
      type="button"
      className={cn("wk-ikon size-11 shrink-0", !sesli && "opacity-45")}
      aria-label="Sesli uyarı"
      aria-pressed={sesli}
      title={sesli ? "Sesli uyarı açık" : "Sesli uyarı kapalı"}
      onClick={degis}
    >
      <U id={sesli ? "c-ses" : "c-sessiz"} />
    </button>
  )
}

/** Sıradaki durak: kalan yol büyük, altında adı ve yeri. */
function Durak({ s, yan, t0, n, t }: { s: Siradaki; yan: string; t0: number; n: number; t: number }) {
  const yaninda = s.m <= YANINDA_M
  return (
    <>
      <p className="text-xs font-semibold opacity-80">
        Sıradaki durak · {s.i + 1}/{n}
      </p>
      <p className="text-[26px] leading-tight font-extrabold">
        {yaninda ? "Durağa geldin" : uzaklik(s.m)}
        {!yaninda && (
          <span className="ml-2 text-sm font-semibold opacity-80">
            {sure(Math.max(1, s.dk))} · {saat(t + s.dk * 60_000, t0)}
          </span>
        )}
      </p>
      <p className="text-[15px] leading-snug font-bold">{adi(s)}</p>
      {yan && <p className="text-sm font-semibold">{yan}</p>}
    </>
  )
}

const Bitti = ({ vardi }: { vardi: boolean }) => (
  <>
    <p className="text-xs font-semibold opacity-80">{vardi ? "Yolculuk bitti" : "Şarj duraklarını geçtin"}</p>
    <p className="text-lg leading-tight font-extrabold">{vardi ? "Vardın" : "Başka şarj durağı yok"}</p>
  </>
)

/** Varışa kalan yol ve varış saati. */
const Varis = ({ ad, hal, t0 }: { ad: string; hal: TakipHali; t0: number }) => (
  <p className="mt-1.5 border-t border-current/15 pt-1.5 text-[13px]">
    {ad}: <b>{uzaklik(hal.m)}</b> · varış ≈ <b>{saat(hal.varis_t, t0)}</b>
  </p>
)

const Bekle = ({ hata }: { hata: string }) => (
  <p role="status" className="flex items-center gap-2 text-sm font-semibold">
    <U id={hata ? "c-uyari" : "c-bekle"} className={cn("size-5 shrink-0", !hata && "animate-spin")} />
    {hata || "Konumun alınıyor…"}
  </p>
)

export type TakipOz = { konum: TakipKonum | null; hata: string; hal: TakipHali | null }

function icerik({ konum, hata, hal }: TakipOz, d: { yan: string; t0: number; n: number }) {
  if (!konum || !hal || hata) return <Bekle hata={hata} />
  if (konum.disari)
    return (
      <p role="status" className="text-sm font-semibold">
        Rotanın uzağındasın. Yola girince takip sürer; başka yoldan gidiyorsan sağ üstteki “Yoldayım” ile kalan yolu
        yeniden planla.
      </p>
    )
  return hal.siradaki ? <Durak s={hal.siradaki} t={konum.t} {...d} /> : <Bitti vardi={hal.vardi} />
}

export function TakipKarti({ yol, plan, t0, ...o }: TakipOz & { yol: Yol; plan: Plan; t0: number }) {
  const hal = o.konum && !o.konum.disari ? o.hal : null
  const [sesli, sesDegis] = useSes()
  const s = hal?.siradaki ?? null
  const yan = s ? yanYer(yol, s.z.x.s, s.z.x.pos) : ""
  useDuyuru(s, yan, sesli)
  const yakin = !!s && s.m <= UYARI_M[1]
  return (
    <section
      aria-label="Yolda takip"
      className={cn("rounded-2xl p-3.5", yakin ? "bg-primary text-primary-foreground" : "bg-secondary")}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">{icerik(o, { yan, t0, n: plan.dur.length })}</div>
        <SesDugmesi sesli={sesli} degis={sesDegis} />
      </div>
      {hal && <Varis ad={yol.nok[yol.nok.length - 1].ad} hal={hal} t0={t0} />}
    </section>
  )
}
