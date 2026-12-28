// Plan haritasındaki alternatif güzergâhlar: seçili olmayanların gri çizgisi ve süresini yazan balon.
import { useEffect, useMemo, useState } from "react"
import { type Engel, type Kutu, balonAdaylari, balonDiz } from "@/lib/balonYeri"
import { GUZ_ALT, GUZ_KENAR, balonAdi, balonIkon } from "@/lib/guzergahBalon"
import { KatmanGrubu, type VektorHarita } from "@/lib/vektorHarita"
import type { Alt, Plan, Yol } from "@/motor/plan"
import type { Istasyon } from "@/motor/veri"
import type { Pad } from "./PlanEkrani"

/** Gri güzergâhlar seçili yolun altında çizilir. */
export function useGriGuzergahlar(map: VektorHarita | null, yol: Yol) {
  useEffect(() => {
    if (!map || !yol.alt) return
    const g = new KatmanGrubu()
    yol.alt.forEach((a, i) => {
      if (i === yol.ai) return
      g.add(map.cizgiEkle(a.p, GUZ_KENAR))
      g.add(map.cizgiEkle(a.p, GUZ_ALT))
    })
    return () => g.remove()
  }, [map, yol])
}

const DURAK: Kutu = { x0: -17, x1: 17, y0: -17, y1: 17 }
const NOKTA: Kutu = { x0: -5, x1: 5, y0: -5, y1: 5 }
const UC: Kutu = { x0: -12, x1: 12, y0: -12, y1: 12 }
const IGNE: Kutu = { x0: -38, x1: 38, y0: -44, y1: 0 }
const ARA: Kutu = { x0: -70, x1: 70, y0: -40, y1: 0 }

type Isaretler = { yol: Yol; plan: Plan | null; alts: Alt[]; noktalar: Istasyon[] }
const engel = (alan: Kutu, lat: number, lon: number): Engel => ({ yer: [lat, lon], alan })

function engeller({ yol, plan, alts, noktalar }: Isaretler): Engel[] {
  return [
    ...noktalar.map(s => ({ ...engel(NOKTA, s.lat, s.lon), hafif: true })),
    ...(plan?.dur ?? []).map(z => engel(DURAK, z.x.s.lat, z.x.s.lon)),
    ...alts.map(o => engel(IGNE, o.x.s.lat, o.x.s.lon)),
    ...yol.nok.slice(1, -1).map(y => engel(ARA, y.lat, y.lon)),
    engel(UC, ...yol.p[0]),
    engel(UC, ...yol.p[yol.p.length - 1]),
  ]
}

const TASMA = 12

/** Seçili olmayan güzergâhların süresini yazan balonlar. */
export function useBalonlar(
  map: VektorHarita | null,
  { yol, plan, alts, noktalar }: Isaretler,
  pad: Pad,
  sec: (i: number) => void,
) {
  const { alt, ai } = yol
  const [z, setZ] = useState(8)
  useEffect(() => {
    if (!map) return
    return map.on("zoomend", () => setZ(Math.round(map.getZoom())))
  }, [map])
  const aktifZ = map ? Math.round(map.getZoom()) : z
  const aday = useMemo(() => balonAdaylari(alt ?? []).filter((_, i) => i !== ai), [alt, ai])
  useEffect(() => {
    if (!map || !alt?.length) return
    const boy = map.getSize()
    const ekran = { x: boy.x - pad.tl[0] - pad.br[0] + 2 * TASMA, y: boy.y - pad.tl[1] - pad.br[1] + 2 * TASMA }
    const yerler = balonDiz(aday, engeller({ yol, plan, alts, noktalar }), {
      px: yer => map.project(yer, aktifZ),
      ekran,
    })
    const g = new KatmanGrubu()
    const digerleri = alt.map((a, i) => ({ a, i })).filter(o => o.i !== ai)
    digerleri.forEach(({ a, i }, n) => {
      g.add(
        map.isaretEkle(yerler[n].yer, {
          icon: balonIkon(a, yerler[n].yon),
          title: balonAdi(a),
          zIndexOffset: 1500,
          onClick: () => sec(i),
        }),
      )
    })
    return () => g.remove()
  }, [map, alt, ai, aday, yol, plan, alts, noktalar, pad, aktifZ, sec])
}
