// Plan ekranının asistana açılan hâli: ekrandaki düğmelerin işlevleri, bu plana özel tercihler ve son değişikliği geri alma.
import { useRef } from "react"
import type { Kosul } from "@/lib/rotaIstegi"
import type { PlanHali } from "@/lib/planHali"
import type { Ayar, Yol } from "@/motor/plan"
import type { Veri } from "@/motor/veri"
import type { Guzergah } from "./RotaFormu"
import type { usePlan } from "./usePlan"

type Girdi = {
  veri: Veri | null
  P: ReturnType<typeof usePlan>
  g: Guzergah
  ay: Ayar
  gecici: (p: Partial<Ayar>) => void
  kosul: Kosul
  kosulSec: (k: Kosul | ((k: Kosul) => Kosul)) => void
  yoldayim: (sarj: number) => Promise<string>
  not: (yazi: string) => void
  /** Yol takip ediliyorsa ilerlenen metre. */
  ilk: number | null
}

export function usePlanHali({ veri, P, g, ay, gecici, kosul, kosulSec, yoldayim, not, ilk }: Girdi): PlanHali | null {
  const onceki = useRef<(() => void) | null>(null)
  const { yol, secim, tur, D, plan, acik, eylem, suz, dene } = P
  if (!veri || !D || !yol) return null
  const { degistir, durakCikar: cikar, haric, turSec, durakEkle, durakAc } = eylem
  const sakla = () => {
    const ara = g.ara.l.flatMap(o => o.y ?? [])
    onceki.current = () => {
      // Aynı yol yeniden konursa yalnızca sapmalar bir daha istenir
      eylem.yolKoy(yol)
      eylem.secimKoy(secim)
      turSec(tur)
      gecici(ay)
      kosulSec(kosul)
      g.setA(g.a)
      g.ara.koy(ara)
    }
  }
  const geri = () => {
    const f = onceki.current
    onceki.current = null
    f?.()
    return !!f
  }
  const islem = {
    dene,
    yolKoy: (y: Yol) => eylem.yolKoy(y, true),
    araKoy: g.ara.koy,
    degistir,
    cikar,
    durakEkle,
    durakAc,
    haric,
    turSec,
    ayar: gecici,
    kosulSec,
    yoldayim,
    sakla,
    geri,
    not,
  }
  return { st: veri.st, K: veri.motor, fiyat: veri.fiyat, ilk, D, plan, tur, ay, kosul, acik, suz, ...islem }
}
