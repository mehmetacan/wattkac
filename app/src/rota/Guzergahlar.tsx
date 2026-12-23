// Plan haritasındaki alternatif güzergâhlar: seçili olmayanların gri çizgisi ve her güzergâhın süresini yazan balon.
import { memo, use, useMemo, useState } from "react"
import { Marker, Pane, Polyline, useMapEvents } from "react-leaflet"
import { type Engel, type Kutu, balonAdaylari, balonDiz } from "@/lib/balonYeri"
import { GUZ_ALT, GUZ_KENAR, balonAdi, balonIkon } from "@/lib/guzergahBalon"
import type { Alt, Plan, Yol } from "@/motor/plan"
import { PlanPad } from "./PlanEkrani"

/** Gri güzergâhlar seçili yolun altında kalsın diye ayrı katmanda (seçim değişince sıra bozulmaz); dokunuş: BosTik. */
export function GriGuzergahlar({ yol }: { yol: Yol }) {
  if (!yol.alt) return null
  return (
    <Pane name="guzergahlar" style={{ zIndex: 390 }}>
      {yol.alt.flatMap((a, i) =>
        i === yol.ai
          ? []
          : [
              <Polyline key={`k${a.km}|${a.dk}`} positions={a.p} pathOptions={GUZ_KENAR} />,
              <Polyline key={`c${a.km}|${a.dk}`} positions={a.p} pathOptions={GUZ_ALT} />,
            ],
      )}
    </Pane>
  )
}

// İşaretlerin kapladığı alan, px (ikonlar.ts, index.css): durak ve uç dairesi, alternatif iğnesi, adı yazan ara durak
const DURAK: Kutu = { x0: -17, x1: 17, y0: -17, y1: 17 }
const UC: Kutu = { x0: -12, x1: 12, y0: -12, y1: 12 }
const IGNE: Kutu = { x0: -38, x1: 38, y0: -44, y1: 0 }
const ARA: Kutu = { x0: -70, x1: 70, y0: -40, y1: 0 }

const engel = (alan: Kutu, lat: number, lon: number): Engel => ({ yer: [lat, lon], alan })

/** Balonun örtmemesi gereken işaretler. */
function engeller(yol: Yol, plan: Plan | null, alts: Alt[]): Engel[] {
  return [
    ...(plan?.dur ?? []).map(z => engel(DURAK, z.x.s.lat, z.x.s.lon)),
    ...alts.map(o => engel(IGNE, o.x.s.lat, o.x.s.lon)),
    ...yol.nok.slice(1, -1).map(y => engel(ARA, y.lat, y.lon)),
    engel(UC, ...yol.p[0]),
    engel(UC, ...yol.p[yol.p.length - 1]),
  ]
}

/** Balon, sığdırma boşluğuna en çok bu kadar taşabilir, px. */
const TASMA = 12

type BalonOz = { yol: Yol; plan: Plan | null; alts: Alt[]; sec: (i: number) => void }

/** Her güzergâhın süresini yazan balon; şarj duraklarının ve öbür işaretlerin üstüne gelmeyecek yere konur. */
export const Balonlar = memo(function Balonlar({ yol, plan, alts, sec }: BalonOz) {
  const { alt } = yol
  const map = useMapEvents({ zoomend: () => setZ(map.getZoom()) })
  const [z, setZ] = useState(() => map.getZoom())
  const aday = useMemo(() => balonAdaylari(alt ?? []), [alt])
  const pad = use(PlanPad)
  const yerler = useMemo(() => {
    const boy = map.getSize()
    const ekran = { x: boy.x - pad.tl[0] - pad.br[0] + 2 * TASMA, y: boy.y - pad.tl[1] - pad.br[1] + 2 * TASMA }
    return balonDiz(aday, engeller(yol, plan, alts), { px: yer => map.project(yer, z), ekran })
  }, [aday, yol, plan, alts, map, z, pad])
  return alt?.map((a, i) => (
    <Marker
      key={`b${a.km}|${a.dk}`}
      position={yerler[i].yer}
      icon={balonIkon(a, i === yol.ai, yerler[i].yon)}
      title={balonAdi(a, i === yol.ai)}
      zIndexOffset={i === yol.ai ? 1600 : 1500}
      eventHandlers={{ click: () => sec(i) }}
    />
  ))
})
