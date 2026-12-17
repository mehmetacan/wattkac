import { useEffect, useMemo, useState } from "react"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import {
  CircleMarker,
  MapContainer,
  Marker,
  Pane,
  Polyline,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet"
import { Button } from "@/components/ui/button"
import type { Alt, Plan, Yol } from "@/motor/plan"
import { markaStili, shortName } from "@/lib/marka"
import type { Fiyat, Istasyon } from "@/motor/veri"
import { km, saat, sayi } from "@/lib/bicim"
import { pretty } from "@/lib/metin"

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!)
const durakIkon = (n: number, on: boolean) =>
  L.divIcon({
    className: "",
    html: `<div class="wk-durak${on ? " on" : ""}">${n}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  })
// Ara durak: yolun üstünde kaybolmasın diye koyu zeminli, bayraklı ve adı yazan iğne
const BAYRAK = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.33 2q2 0 3.67-.67V14q-1.67.67-3.67.67C13 14.67 11 12.67 8 12.67a6 6 0 0 0-4 1.33"/></svg>`
const araOnb = new Map<string, L.DivIcon>()
const araIkon = (ad: string) =>
  araOnb.get(ad) ??
  araOnb
    .set(
      ad,
      L.divIcon({
        className: "",
        iconSize: [0, 0],
        html: `<div class="wk-ara"><span>${BAYRAK}<b>${esc(ad.length > 22 ? ad.slice(0, 21) + "…" : ad)}</b></span></div>`,
      }),
    )
    .get(ad)!
const uIkon = (son: boolean) =>
  L.divIcon({
    className: "",
    html: `<div class="wk-uc${son ? " son" : ""}"></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  })
function altIkon(o: Alt) {
  const [bg, fg] = markaStili(o.x.s.brand)
  return L.divIcon({
    className: "",
    iconSize: [0, 0],
    html: `<div class="wk-mkw"><div class="wk-pin" style="--bg-b:${bg};--fg-b:${fg}"><span class="lb">${esc(shortName(o.x.s.brand))}</span><i class="pc${o.v < 15 ? " d" : ""}">%${Math.round(o.v)}</i></div></div>`,
  })
}

// Yakınlaşınca yol üstü noktalar ana haritadaki gibi ağın renginde, kısa adı yazan iğne olur.
// Uzaktayken gösterilmez (üst üste biner); AD_ZOOM'dan itibaren ekrandaki noktalara konur, birbirine binenlerden ilki kalır.
export const AD_ZOOM = 12
function adIkon(brand: string) {
  const [bg, fg] = markaStili(brand)
  return L.divIcon({
    className: "",
    iconSize: [0, 0],
    html: `<div class="wk-mkw wk-nad"><div class="wk-pin" style="--bg-b:${bg};--fg-b:${fg}"><span class="lb">${esc(shortName(brand))}</span></div></div>`,
  })
}
function NoktaAdlari({
  noktalar,
  haric,
  sec,
}: {
  noktalar: Istasyon[]
  haric: Set<string>
  sec: (s: Istasyon) => void
}) {
  const map = useMap(),
    [g, setG] = useState(0)
  useMapEvents({
    zoomend: () => setG(x => x + 1),
    moveend: () => setG(x => x + 1),
  })
  const l = useMemo(() => {
    if (map.getZoom() < AD_ZOOM) return []
    const b = map.getBounds().pad(0.1),
      kutu: [number, number][] = [],
      out: Istasyon[] = []
    for (const s of noktalar) {
      if (haric.has(s.id) || !b.contains([s.lat, s.lon])) continue
      const p = map.latLngToLayerPoint([s.lat, s.lon])
      if (kutu.some(([x, y]) => Math.abs(p.x - x) < 58 && Math.abs(p.y - y) < 32)) continue
      kutu.push([p.x, p.y])
      out.push(s)
      if (out.length >= 60) break
    }
    return out
  }, [g, noktalar, haric, map]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {l.map(s => (
        <Marker
          key={s.id}
          position={[s.lat, s.lon]}
          icon={adIkon(s.brand)}
          keyboard={false}
          title={`${pretty(s.brand)} · ${s.name}`}
          eventHandlers={{ click: () => sec(s) }}
        />
      ))}
    </>
  )
}

// Haritayı plana / açık durağın alternatiflerine sığdırır; üst çubuk ve alttaki panel boşluk sayılır
function Sigdir({ sinir, pad }: { sinir: L.LatLngBounds; pad: { tl: [number, number]; br: [number, number] } }) {
  const map = useMap()
  useEffect(() => {
    const t = setTimeout(() => {
      map.invalidateSize()
      map.fitBounds(sinir, {
        paddingTopLeft: pad.tl,
        paddingBottomRight: pad.br,
      })
    }, 60)
    return () => clearTimeout(t)
  }, [map, sinir, pad.tl[0], pad.tl[1], pad.br[0], pad.br[1]])
  return null
}

export function PlanHarita({
  yol,
  plan,
  acik,
  alts,
  durakAc,
  altSec,
  t0,
  pad,
  noktalar,
  fiyat,
  durakEkle,
}: {
  yol: Yol
  plan: Plan | null
  acik: number
  alts: Alt[]
  durakAc: (i: number) => void
  altSec: (id: string, i: number) => void
  t0: number
  pad: { tl: [number, number]; br: [number, number] }
  noktalar: Istasyon[]
  fiyat: (s: Istasyon) => Fiyat | null
  durakEkle: (id: string) => void
}) {
  // Yol yakınındaki tüm istasyonlar küçük yeşil nokta (tuval; dokunma payı geniş); dokununca durak olarak eklenebilir
  const tuval = useMemo(() => L.canvas({ padding: 0.5, tolerance: 10, pane: "noktalar" }), [])
  const [sec, setSec] = useState<Istasyon | null>(null)
  const durakNo = sec && plan ? plan.dur.findIndex(z => z.x.s.id === sec.id) : -1
  const duraklar = useMemo(() => new Set((plan?.dur || []).map(z => z.x.s.id)), [plan])
  const sinir = useMemo(() => {
    if (plan && acik >= 0 && plan.dur[acik]) {
      const on = acik ? plan.dur[acik - 1].x.s : null,
        z = plan.dur[acik].x.s
      return L.latLngBounds([
        on ? [on.lat, on.lon] : yol.p[0],
        [z.lat, z.lon],
        ...alts.map(o => [o.x.s.lat, o.x.s.lon] as [number, number]),
      ])
    }
    return L.latLngBounds(yol.p)
  }, [yol, plan, acik, alts])
  return (
    <MapContainer
      className="absolute inset-0 z-0 bg-[#E3E6E9]"
      bounds={L.latLngBounds(yol.p)}
      zoomControl={false}
      zoomSnap={0.25}
      attributionControl
    >
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
        attribution='© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      />
      <Polyline positions={yol.p} pathOptions={{ color: "#fff", weight: 8, opacity: 0.9 }} />
      <Polyline positions={yol.p} pathOptions={{ color: "#2563EB", weight: 5, opacity: 0.85 }} />
      {/* Noktalar rota çizgisinin üstünde, durak/alternatif işaretlerinin altında */}
      <Pane name="noktalar" style={{ zIndex: 450 }}>
        {noktalar.map(s => (
          <CircleMarker
            key={s.id}
            center={[s.lat, s.lon]}
            radius={3.5}
            renderer={tuval}
            pathOptions={{
              color: "#fff",
              weight: 1.2,
              fillColor: "#16A34A",
              fillOpacity: 1,
            }}
            eventHandlers={{ click: () => setSec(s) }}
          />
        ))}
      </Pane>
      {/* Adlar tuvalin üstünde ayrı katmanda (tuval dokunmayı yutmasın), durak işaretlerinin altında */}
      <Pane name="noktaadlari" style={{ zIndex: 460 }}>
        <NoktaAdlari noktalar={noktalar} haric={duraklar} sec={setSec} />
      </Pane>
      {sec && (
        <Popup
          position={[sec.lat, sec.lon]}
          autoPanPaddingTopLeft={pad.tl}
          autoPanPaddingBottomRight={pad.br}
          eventHandlers={{ remove: () => setSec(null) }}
        >
          <div className="wk-nokta w-56 space-y-1 font-sans">
            <div className="text-[13.5px] font-bold leading-tight">
              {pretty(sec.brand)} · {sec.name}
            </div>
            <div className="text-xs text-muted-foreground">
              {sec.kw ? `DC ${Math.round(sec.kw)} kW` : "gücü bilinmiyor"} ·{" "}
              {(() => {
                const f = fiyat(sec)
                return f ? `${sayi(f.v)} TL/kWh` : "fiyat ?"
              })()}
            </div>
            {durakNo >= 0 ? (
              <div className="text-xs font-semibold text-foreground">Planda {durakNo + 1}. durak</div>
            ) : (
              <Button
                size="sm"
                className="mt-1.5 w-full rounded-full font-bold"
                onClick={() => {
                  durakEkle(sec.id)
                  setSec(null)
                }}
              >
                Durak olarak ekle
              </Button>
            )}
          </div>
        </Popup>
      )}
      <Marker position={yol.p[0]} icon={uIkon(false)} keyboard={false} />
      <Marker position={yol.p[yol.p.length - 1]} icon={uIkon(true)} keyboard={false} />
      {yol.nok.slice(1, -1).map((y, i) => (
        <Marker
          key={i}
          position={[y.lat, y.lon]}
          icon={araIkon(y.ad)}
          zIndexOffset={900}
          keyboard={false}
          title={`Ara durak: ${y.ad}`}
        />
      ))}
      {acik >= 0 &&
        alts.map(o => (
          <Marker
            key={o.x.s.id}
            position={[o.x.s.lat, o.x.s.lon]}
            icon={altIkon(o)}
            title={`${pretty(o.x.s.brand)} · varışta ≈ %${Math.round(o.v)}`}
          >
            <Popup autoPanPaddingTopLeft={pad.tl} autoPanPaddingBottomRight={pad.br}>
              <div className="w-56 space-y-1 font-sans">
                <div className="text-[13.5px] font-bold leading-tight">
                  {pretty(o.x.s.brand)} · {o.x.s.name}
                </div>
                <div className="text-xs text-muted-foreground">
                  {o.x.kwYok ? "gücü bilinmiyor" : `DC ${Math.round(o.x.kw)} kW`} ·{" "}
                  {o.x.f ? `${sayi(o.x.f.v)} TL/kWh` : "fiyat ?"}
                </div>
                <div className="text-xs text-muted-foreground">
                  Varış ≈ {saat(o.t, t0)}, <b className="text-foreground">%{Math.round(o.v)}</b> şarjla ·{" "}
                  {Math.abs(o.fark) < 1000 ? "aynı yerde" : o.fark > 0 ? `${km(o.fark)} sonra` : `${km(-o.fark)} önce`}
                </div>
                <Button
                  size="sm"
                  className="mt-1.5 w-full rounded-full font-bold"
                  onClick={() => altSec(o.x.s.id, acik)}
                >
                  {acik + 1}. durak yerine bunu seç
                </Button>
              </div>
            </Popup>
          </Marker>
        ))}
      {plan?.dur.map((z, i) => (
        <Marker
          key={z.x.s.id}
          position={[z.x.s.lat, z.x.s.lon]}
          icon={durakIkon(i + 1, acik === i)}
          zIndexOffset={1000}
          eventHandlers={{ click: () => durakAc(i) }}
          title={`${i + 1}. ${pretty(z.x.s.brand)}`}
        />
      ))}
      <Sigdir sinir={sinir} pad={pad} />
    </MapContainer>
  )
}
