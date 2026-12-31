// Plan listesinde uğranacak yerler: iki durağın arasında, yol sırasındaki yerinde ve geçiş saatiyle.
import { adet, saat } from "@/lib/bicim"
import { at, type Durak, type Enerji, type Yol } from "@/motor/plan"

type Oz = { yol: Yol; en: Enerji; t0: number; onceki?: Durak; sonraki?: Durak }

export function Ugraklar({ yol, en, t0, onceki, sonraki }: Oz) {
  const m0 = onceki?.x.pos ?? 0
  const m1 = sonraki?.x.pos ?? yol.L
  /** Önceki duraktan çıkış ve oradan buraya sürüş. */
  const gecis = (m: number) => (onceki?.cik_t ?? t0) + (at(en.T, m) - at(en.T, m0)) * 1000
  const l = yol.nok
    .slice(1, -1)
    .map((y, i) => ({ y, m: yol.kum[yol.ara[i]] }))
    .filter(({ m }) => m >= m0 && m < m1)
  return l.map(({ y, m }) => (
    <li key={`${y.ad}|${m}`} className="relative pl-10">
      <span className="absolute top-2 left-1.5 size-4 rounded-full border-[3px] border-fill-strong bg-card ring-4 ring-card" />
      <div className="py-1">
        <h3 className="font-bold">{y.ad}</h3>
        <p className="text-[13px] text-muted-foreground">
          Uğrak · {saat(gecis(m), t0)} gibi · {adet(m / 1000)}. km
        </p>
      </div>
    </li>
  ))
}
