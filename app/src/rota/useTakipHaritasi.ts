// Takipte plan haritası: konum işareti ve haritanın konumu izlemesi. Kişi haritayı kaydırırsa bir süre kendi hâline bırakılır.
import { useEffect, useRef } from "react"
import type { HaritaIsareti, VektorHarita } from "@/lib/vektorHarita"
import type { Pad } from "./PlanEkrani"
import { KONUM_IKON } from "./ikonlar"
import type { TakipKonum } from "./useTakip"

const YAKINLIK = 13
const BIRAK_MS = 20_000

/** izle: harita konuma ortalanır (açık durak kartı yokken). */
export function useTakipHaritasi(
  map: VektorHarita | null,
  konum: TakipKonum | null,
  { pad, izle }: { pad: Pad; izle: boolean },
) {
  const isaret = useRef<HaritaIsareti | null>(null)
  const oynadi = useRef(0)
  const var_ = konum !== null
  useEffect(() => {
    if (!map || !var_) return
    const birak = map.on("dragstart", () => {
      oynadi.current = Date.now()
    })
    return () => {
      birak()
      isaret.current?.remove()
      isaret.current = null
    }
  }, [map, var_])
  useEffect(() => {
    if (!map || !konum) return
    const yer: [number, number] = [konum.lat, konum.lon]
    isaret.current ??= map.isaretEkle(yer, { icon: KONUM_IKON, zIndexOffset: 1200, interactive: false })
    isaret.current.setLatLng(yer)
    const ok = isaret.current.getElement().querySelector<HTMLElement>("i")
    if (ok) ok.style.rotate = `${Math.round(konum.yon)}deg`
    if (!izle || Date.now() - oynadi.current < BIRAK_MS) return
    const z = Math.max(map.getZoom(), YAKINLIK)
    const p = map.project(yer, z).add([(pad.br[0] - pad.tl[0]) / 2, (pad.br[1] - pad.tl[1]) / 2])
    map.setView(map.unproject(p, z), z, { animate: true })
  }, [map, konum, pad, izle])
}
