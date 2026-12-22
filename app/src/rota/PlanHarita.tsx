// Plan haritası: yol, uç noktalar, ara duraklar, şarj durakları, açık durağın alternatifleri ve yol yakınındaki istasyonlar.
import { memo, use, useCallback, useEffect, useMemo, useRef, useState } from "react"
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
import { saat, sayi } from "@/lib/bicim"
import { balonYerleri } from "@/lib/balonYeri"
import { GUZ_ALT, GUZ_KENAR, balonAdi, balonIkon, yakinGuzergah } from "@/lib/guzergahBalon"
import { pretty } from "@/lib/metin"
import type { Alt, Plan, Yol } from "@/motor/plan"
import type { Fiyat, Istasyon } from "@/motor/veri"
import { BAS_IKON, SON_IKON, adIkon, altIkon, araIkon, durakIkon } from "./ikonlar"
import { farkYazisi, gucYazisi } from "./metin"
import { PlanPad, type Pad } from "./PlanEkrani"

/** Haritadaki eylemler (usePlan'dan; kimliği sabit). */
type HaritaEylem = {
  durakAc: (i: number) => void
  degistir: (eski: string, yeni: string) => void
  durakEkle: (id: string) => void
}

/** Bu yakınlıktan itibaren yol üstü istasyonların adı yazılır (uzakta üst üste biner). */
const AD_ZOOM = 12
const AD_EN_COK = 60
const YOL_ALT = { color: "#fff", weight: 8, opacity: 0.9 }
const YOL_UST = { color: "#2563EB", weight: 5, opacity: 0.85 }
const NOKTA = {
  color: "#fff",
  weight: 1.2,
  fillColor: "#16A34A",
  fillOpacity: 1,
}
const OSM = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'

type Gorunum = { z: number; b: L.LatLngBounds }

/** Ekrandaki noktalardan adı yazılacaklar: birbirine binenlerden ilki kalır. */
function gorunenAdlar(map: L.Map, g: Gorunum, noktalar: Istasyon[], haric: Set<string>) {
  if (g.z < AD_ZOOM) return []
  const b = g.b.pad(0.1)
  const kutu: L.Point[] = []
  const out: Istasyon[] = []
  for (const s of noktalar) {
    if (out.length >= AD_EN_COK) break
    if (haric.has(s.id) || !b.contains([s.lat, s.lon])) continue
    const p = map.latLngToLayerPoint([s.lat, s.lon])
    if (kutu.some(k => Math.abs(p.x - k.x) < 58 && Math.abs(p.y - k.y) < 32)) continue
    kutu.push(p)
    out.push(s)
  }
  return out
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
  const map = useMap()
  const [g, setG] = useState<Gorunum>(() => ({
    z: map.getZoom(),
    b: map.getBounds(),
  }))
  useMapEvents({
    moveend: () => setG({ z: map.getZoom(), b: map.getBounds() }),
  })
  const l = useMemo(() => gorunenAdlar(map, g, noktalar, haric), [map, g, noktalar, haric])
  return l.map(s => (
    <Marker
      key={s.id}
      position={[s.lat, s.lon]}
      icon={adIkon(s.brand)}
      keyboard={false}
      title={`${pretty(s.brand)} · ${s.name}`}
      eventHandlers={{ click: () => sec(s) }}
    />
  ))
}

const ayniPad = (a: Pad, b: Pad) => a.tl.join() === b.tl.join() && a.br.join() === b.br.join()

/**
 * Haritayı plana ya da açık durağın alternatiflerine sığdırır; üst çubuk ve panel boşluk sayılır.
 * Gerçek sapmalar geldikçe plan yeniden hesaplanır ve sınır yeni nesne olur; sınır ya da boşluk gerçekten
 * değişmediyse yeniden sığdırılmaz (kullanıcının yakınlaştırması geri alınmasın).
 */
function Sigdir({ sinir }: { sinir: L.LatLngBounds }) {
  const map = useMap()
  const pad = use(PlanPad)
  const son = useRef<{ sinir: L.LatLngBounds; pad: Pad } | null>(null)
  useEffect(() => {
    const o = son.current
    if (o && o.sinir.equals(sinir) && ayniPad(o.pad, pad)) return
    const t = setTimeout(() => {
      son.current = { sinir, pad }
      map.invalidateSize()
      map.fitBounds(sinir, {
        paddingTopLeft: pad.tl,
        paddingBottomRight: pad.br,
      })
    }, 60)
    return () => clearTimeout(t)
  }, [map, sinir, pad])
  return null
}

function NoktaPenceresi(p: {
  s: Istasyon
  durakNo: number
  fiyat: Fiyat | null
  kapat: () => void
  ekle: (id: string) => void
}) {
  const pad = use(PlanPad)
  const { s } = p
  return (
    <Popup
      position={[s.lat, s.lon]}
      autoPanPaddingTopLeft={pad.tl}
      autoPanPaddingBottomRight={pad.br}
      closeOnClick={false}
      eventHandlers={{ remove: p.kapat }}
    >
      <div className="wk-nokta w-56 space-y-1 font-sans">
        <div className="text-[13.5px] leading-tight font-bold">
          {pretty(s.brand)} · {s.name}
        </div>
        <div className="text-xs text-muted-foreground">
          {s.kw ? `DC ${Math.round(s.kw)} kW` : "gücü bilinmiyor"} · {p.fiyat ? `${sayi(p.fiyat.v)} TL/kWh` : "fiyat ?"}
        </div>
        {p.durakNo >= 0 ? (
          <div className="text-xs font-semibold text-foreground">Planda {p.durakNo + 1}. durak</div>
        ) : (
          <Button
            size="sm"
            className="mt-1.5 w-full rounded-full font-bold"
            onClick={() => {
              p.ekle(s.id)
              p.kapat()
            }}
          >
            Durak olarak ekle
          </Button>
        )}
      </div>
    </Popup>
  )
}

/** Tek nokta; dinleyicisi yalnızca istasyon değişince yeniden bağlanır. */
const Nokta = memo(function Nokta({ s, tuval, sec }: { s: Istasyon; tuval: L.Canvas; sec: (s: Istasyon) => void }) {
  const olay = useMemo(() => ({ click: () => sec(s) }), [s, sec])
  return (
    <CircleMarker
      center={[s.lat, s.lon]}
      radius={3.5}
      renderer={tuval}
      pathOptions={NOKTA}
      bubblingMouseEvents={false}
      eventHandlers={olay}
    />
  )
})

type NoktaOz = {
  noktalar: Istasyon[]
  plan: Plan | null
  fiyat: (s: Istasyon) => Fiyat | null
  ekle: (id: string) => void
}

/** Yol yakınındaki istasyonlar: tuvalde küçük yeşil nokta (dokunma payı geniş); dokununca durak olarak eklenebilir. */
const Noktalar = memo(function Noktalar({ noktalar, plan, fiyat, ekle }: NoktaOz) {
  const tuval = useMemo(() => L.canvas({ padding: 0.5, tolerance: 10, pane: "noktalar" }), [])
  const [sec, setSec] = useState<Istasyon | null>(null)
  // Aynı noktaya ya da haritanın boş yerine dokununca pencere kapanır
  const tik = useCallback((s: Istasyon) => setSec(o => (o?.id === s.id ? null : s)), [])
  useMapEvents({ click: () => setSec(null) })
  const duraklar = useMemo(() => new Set((plan?.dur ?? []).map(z => z.x.s.id)), [plan])
  const durakNo = sec && plan ? plan.dur.findIndex(z => z.x.s.id === sec.id) : -1
  return (
    <>
      {/* Noktalar rota çizgisinin üstünde, durak ve alternatif işaretlerinin altında */}
      <Pane name="noktalar" style={{ zIndex: 450 }}>
        {noktalar.map(s => (
          <Nokta key={s.id} s={s} tuval={tuval} sec={tik} />
        ))}
      </Pane>
      {/* Adlar tuvalin üstünde ayrı katmanda (tuval dokunmayı yutmasın) */}
      <Pane name="noktaadlari" style={{ zIndex: 460 }}>
        <NoktaAdlari noktalar={noktalar} haric={duraklar} sec={tik} />
      </Pane>
      {sec && <NoktaPenceresi s={sec} durakNo={durakNo} fiyat={fiyat(sec)} kapat={() => setSec(null)} ekle={ekle} />}
    </>
  )
})

type AltOz = {
  o: Alt
  eski: string
  acik: number
  t0: number
  sec: (eski: string, yeni: string) => void
}

function Alternatif({ o, eski, acik, t0, sec }: AltOz) {
  const pad = use(PlanPad)
  return (
    <Marker
      position={[o.x.s.lat, o.x.s.lon]}
      icon={altIkon(o)}
      title={`${pretty(o.x.s.brand)} · varışta ≈ %${Math.round(o.v)}`}
    >
      <Popup autoPanPaddingTopLeft={pad.tl} autoPanPaddingBottomRight={pad.br}>
        <div className="w-56 space-y-1 font-sans">
          <div className="text-[13.5px] leading-tight font-bold">
            {pretty(o.x.s.brand)} · {o.x.s.name}
          </div>
          <div className="text-xs text-muted-foreground">
            {gucYazisi(o.x)} · {o.x.f ? `${sayi(o.x.f.v)} TL/kWh` : "fiyat ?"}
          </div>
          <div className="text-xs text-muted-foreground">
            Varış ≈ {saat(o.t, t0)}, <b className="text-foreground">%{Math.round(o.v)}</b> şarjla · {farkYazisi(o.fark)}
          </div>
          <Button size="sm" className="mt-1.5 w-full rounded-full font-bold" onClick={() => sec(eski, o.x.s.id)}>
            {acik + 1}. durak yerine bunu seç
          </Button>
        </div>
      </Popup>
    </Marker>
  )
}

/** Seçili olmayan güzergâhlar (gri; dokunuş: BosTik) ve her güzergâhın süresini yazan balon. */
function Guzergahlar({ yol, sec }: { yol: Yol; sec: (i: number) => void }) {
  const alt = yol.alt
  const yerler = useMemo(() => (alt ? balonYerleri(alt) : []), [alt])
  if (!alt) return null
  return (
    <>
      {/* Gri güzergâhlar seçili yolun altında kalsın diye ayrı katmanda (seçim değişince sıra bozulmaz) */}
      <Pane name="guzergahlar" style={{ zIndex: 390 }}>
        {alt.flatMap((a, i) =>
          i === yol.ai
            ? []
            : [
                <Polyline key={`k${a.km}|${a.dk}`} positions={a.p} pathOptions={GUZ_KENAR} />,
                <Polyline key={`c${a.km}|${a.dk}`} positions={a.p} pathOptions={GUZ_ALT} />,
              ],
        )}
      </Pane>
      {alt.map((a, i) => (
        <Marker
          key={`b${a.km}|${a.dk}`}
          position={yerler[i]}
          icon={balonIkon(a, i === yol.ai)}
          title={balonAdi(a, i === yol.ai)}
          zIndexOffset={i === yol.ai ? 1600 : 1500}
          eventHandlers={{ click: () => sec(i) }}
        />
      ))}
    </>
  )
}

/** Yol, başlangıç, varış ve ara duraklar (yalnızca yol değişince çizilir). */
const YolKatmani = memo(function YolKatmani({ yol, sec }: { yol: Yol; sec: (i: number) => void }) {
  return (
    <>
      <Guzergahlar yol={yol} sec={sec} />
      <Polyline positions={yol.p} pathOptions={YOL_ALT} />
      <Polyline positions={yol.p} pathOptions={YOL_UST} />
      <Marker position={yol.p[0]} icon={BAS_IKON} keyboard={false} />
      <Marker position={yol.p[yol.p.length - 1]} icon={SON_IKON} keyboard={false} />
      {yol.nok.slice(1, -1).map((y, i) => (
        <Marker
          key={yol.ara[i]}
          position={[y.lat, y.lon]}
          icon={araIkon(y.ad)}
          zIndexOffset={900}
          keyboard={false}
          title={`Ara durak: ${y.ad}`}
        />
      ))}
    </>
  )
})

/**
 * Haritaya dokunuş: başka güzergâhın üstünde ya da yakınındaysa onu seçer (istasyon noktalarının tuvali çizgilerin
 * üstünde olduğu için çizgiler kendileri dokunuş almaz); boş yerdeyse durak seçimini kaldırır.
 */
function BosTik({ yol, sec, birak }: { yol: Yol; sec: (i: number) => void; birak: () => void }) {
  const kapandi = useRef(0)
  const map = useMapEvents({
    popupclose: () => {
      kapandi.current = Date.now()
    },
    click: e => {
      const i = yakinGuzergah(map, yol.alt, yol.ai, e.latlng)
      if (i >= 0) sec(i)
      // Yalnızca açık pencereyi kapatan dokunuş seçimi kaldırmaz
      else if (Date.now() - kapandi.current > 50) birak()
    },
  })
  return null
}

/** Açık durak varsa önceki noktası, kendisi ve alternatifleri; yoksa bütün yol. */
function sinirlar(yol: Yol, plan: Plan | null, acik: number, alts: Alt[]) {
  const z = plan && acik >= 0 ? plan.dur[acik] : undefined
  if (!plan || !z) return L.latLngBounds([...yol.p, ...(yol.alt ?? []).flatMap(a => a.p)])
  const on = acik ? plan.dur[acik - 1].x.s : null
  return L.latLngBounds([
    on ? [on.lat, on.lon] : yol.p[0],
    [z.x.s.lat, z.x.s.lon],
    ...alts.map(o => [o.x.s.lat, o.x.s.lon] as [number, number]),
  ])
}

type Oz = {
  yol: Yol
  plan: Plan | null
  acik: number
  alts: Alt[]
  t0: number
  noktalar: Istasyon[]
  fiyat: (s: Istasyon) => Fiyat | null
  eylem: HaritaEylem
  guzergahSec: (i: number) => void
}

export const PlanHarita = memo(function PlanHarita({
  yol,
  plan,
  acik,
  alts,
  t0,
  noktalar,
  fiyat,
  eylem,
  guzergahSec,
}: Oz) {
  const sinir = useMemo(() => sinirlar(yol, plan, acik, alts), [yol, plan, acik, alts])
  const ilk = useMemo(() => L.latLngBounds([...yol.p, ...(yol.alt ?? []).flatMap(a => a.p)]), [yol])
  const eski = plan && acik >= 0 ? plan.dur[acik]?.x.s.id : undefined
  return (
    <MapContainer
      className="absolute inset-0 z-0 bg-[#E3E6E9]"
      bounds={ilk}
      zoomControl={false}
      zoomSnap={0.25}
      attributionControl
    >
      <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} attribution={OSM} />
      <YolKatmani yol={yol} sec={guzergahSec} />
      <Noktalar noktalar={noktalar} plan={plan} fiyat={fiyat} ekle={eylem.durakEkle} />
      {eski && alts.map(o => <Alternatif key={o.x.s.id} o={o} eski={eski} acik={acik} t0={t0} sec={eylem.degistir} />)}
      {plan?.dur.map((z, i) => (
        <Marker
          key={z.x.s.id}
          position={[z.x.s.lat, z.x.s.lon]}
          icon={durakIkon(i + 1, acik === i)}
          zIndexOffset={1000}
          eventHandlers={{ click: () => eylem.durakAc(i) }}
          title={`${i + 1}. ${pretty(z.x.s.brand)}`}
        />
      ))}
      <BosTik yol={yol} sec={guzergahSec} birak={() => eylem.durakAc(-1)} />
      <Sigdir sinir={sinir} />
    </MapContainer>
  )
})
