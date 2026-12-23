// Plan haritasındaki alternatif güzergâhlar: seçili olmayanların gri çizgisi ve süresini yazan balon.
import { memo, use, useMemo, useState } from "react"
import { Marker, Pane, Polyline, useMapEvents } from "react-leaflet"
import { type Engel, type Kutu, balonAdaylari, balonDiz } from "@/lib/balonYeri"
import { GUZ_ALT, GUZ_KENAR, balonAdi, balonIkon } from "@/lib/guzergahBalon"
import type { Alt, Plan, Yol } from "@/motor/plan"
import type { Istasyon } from "@/motor/veri"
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
const NOKTA: Kutu = { x0: -5, x1: 5, y0: -5, y1: 5 }
const UC: Kutu = { x0: -12, x1: 12, y0: -12, y1: 12 }
const IGNE: Kutu = { x0: -38, x1: 38, y0: -44, y1: 0 }
const ARA: Kutu = { x0: -70, x1: 70, y0: -40, y1: 0 }

type Isaretler = { yol: Yol; plan: Plan | null; alts: Alt[]; noktalar: Istasyon[] }

const engel = (alan: Kutu, lat: number, lon: number): Engel => ({ yer: [lat, lon], alan })

/** Balonun örtmemesi gereken işaretler; yol yakınındaki istasyon noktaları yalnızca yer kalmazsa örtülür. */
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

/** Balon, sığdırma boşluğuna en çok bu kadar taşabilir, px. */
const TASMA = 12

type BalonOz = Isaretler & { sec: (i: number) => void }

/**
 * Seçili olmayan güzergâhların süresini yazan balon; dokununca o güzergâh seçilir. Seçili güzergâhın balonu yoktur
 * (23 Aralık 2026, kullanıcı kararı): yolundaki istasyonları örtüp durak değiştirmeyi zorlaştırıyordu.
 */
export const Balonlar = memo(function Balonlar({ yol, plan, alts, noktalar, sec }: BalonOz) {
  const { alt, ai } = yol
  const map = useMapEvents({ zoomend: () => setZ(map.getZoom()) })
  const [z, setZ] = useState(() => map.getZoom())
  const aday = useMemo(() => balonAdaylari(alt ?? []).filter((_, i) => i !== ai), [alt, ai])
  const pad = use(PlanPad)
  const yerler = useMemo(() => {
    const boy = map.getSize()
    const ekran = { x: boy.x - pad.tl[0] - pad.br[0] + 2 * TASMA, y: boy.y - pad.tl[1] - pad.br[1] + 2 * TASMA }
    return balonDiz(aday, engeller({ yol, plan, alts, noktalar }), { px: yer => map.project(yer, z), ekran })
  }, [aday, yol, plan, alts, noktalar, map, z, pad])
  const digerleri = (alt ?? []).map((a, i) => ({ a, i })).filter(o => o.i !== ai)
  return digerleri.map(({ a, i }, n) => (
    <Marker
      key={`b${a.km}|${a.dk}`}
      position={yerler[n].yer}
      icon={balonIkon(a, false, yerler[n].yon)}
      title={balonAdi(a, false)}
      zIndexOffset={1500}
      eventHandlers={{ click: () => sec(i) }}
    />
  ))
})
