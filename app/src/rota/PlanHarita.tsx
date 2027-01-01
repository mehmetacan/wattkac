// Plan haritası (MapLibre GL + OpenFreeMap Liberty): yol, duraklar, alternatifler ve yol yakınındaki istasyonlar.
import { memo, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"
import "maplibre-gl/dist/maplibre-gl.css"
import { Button } from "@/components/ui/button"
import { saat, sayi } from "@/lib/bicim"
import { yakinGuzergah } from "@/lib/guzergahBalon"
import { pretty } from "@/lib/metin"
import { haritaOlustur } from "@/lib/haritasiz"
import { KatmanGrubu, type VektorHarita, sinirKutusu, type Piksel, type Sinir } from "@/lib/vektorHarita"
import type { Alt, Plan, Yol } from "@/motor/plan"
import type { Fiyat, Istasyon } from "@/motor/veri"
import { useBalonlar, useGriGuzergahlar } from "./Guzergahlar"
import { BAS_IKON, SON_IKON, adIkon, altIkon, araIkon, durakIkon } from "./ikonlar"
import { farkYazisi, gucYazisi } from "./metin"
import { PlanPad, type Pad } from "./PlanEkrani"
import type { TakipKonum } from "./useTakip"
import { useTakipHaritasi } from "./useTakipHaritasi"

type HaritaEylem = {
  durakAc: (i: number) => void
  degistir: (eski: string, yeni: string) => void
  durakEkle: (id: string) => void
}

const AD_ZOOM = 12
const AD_EN_COK = 60
const YOL_ALT = { color: "#fff", weight: 8, opacity: 0.9 }
const YOL_UST = { color: "#2563EB", weight: 5, opacity: 0.85 }

type Gorunum = { z: number; b: Sinir }
const ayniPad = (a: Pad, b: Pad) => a.tl.join() === b.tl.join() && a.br.join() === b.br.join()

/** Ekrandaki noktalardan adı yazılacaklar: birbirine binenlerden ilki kalır. */
function gorunenAdlar(map: VektorHarita, g: Gorunum, noktalar: Istasyon[], haric: Set<string>) {
  if (g.z < AD_ZOOM) return []
  const b = g.b.pad(0.1)
  const kutu: Piksel[] = []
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

/** React içeriğini MapLibre açılır penceresine (Popup) bağlar. */
function HaritaAcilir({
  map,
  konum,
  kapat,
  children,
}: {
  map: VektorHarita
  konum: [number, number]
  kapat: () => void
  children: ReactNode
}) {
  const [kap] = useState(() => document.createElement("div"))
  useEffect(() => {
    const p = map.acilirAc(konum, kap, kapat)
    return () => p.remove()
  }, [map, konum, kap, kapat])
  return createPortal(children, kap)
}

function NoktaIcerik(p: {
  s: Istasyon
  durakNo: number
  fiyat: Fiyat | null
  kapat: () => void
  ekle: (id: string) => void
}) {
  const { s } = p
  return (
    <div className="wk-nokta w-56 space-y-1 font-sans">
      <div className="text-sm leading-tight font-bold">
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
          className="mt-1.5 w-full"
          onClick={() => {
            p.ekle(s.id)
            p.kapat()
          }}
        >
          Durak olarak ekle
        </Button>
      )}
    </div>
  )
}

function AltIcerik(p: { o: Alt; eski: string; acik: number; t0: number; sec: (eski: string, yeni: string) => void }) {
  const { o, eski, acik, t0, sec } = p
  return (
    <div className="w-56 space-y-1 font-sans">
      <div className="text-sm leading-tight font-bold">
        {pretty(o.x.s.brand)} · {o.x.s.name}
      </div>
      <div className="text-xs text-muted-foreground">
        {gucYazisi(o.x)} · {o.x.f ? `${sayi(o.x.f.v)} TL/kWh` : "fiyat ?"}
      </div>
      <div className="text-xs text-muted-foreground">
        Varış ≈ {saat(o.t, t0)}, <b className="text-foreground">%{Math.round(o.v)}</b> şarjla · {farkYazisi(o.fark)}
      </div>
      <Button size="sm" className="mt-1.5 w-full" onClick={() => sec(eski, o.x.s.id)}>
        {acik + 1}. durak yerine bunu seç
      </Button>
    </div>
  )
}

/** Açık durak varsa önceki noktası, kendisi ve alternatifleri; yoksa bütün yol. */
function sinirlar(yol: Yol, plan: Plan | null, acik: number, alts: Alt[]) {
  const z = plan && acik >= 0 ? plan.dur[acik] : undefined
  if (!plan || !z) return sinirKutusu([...yol.p, ...(yol.alt ?? []).flatMap(a => a.p)])
  const on = acik ? plan.dur[acik - 1].x.s : null
  return sinirKutusu([
    on ? [on.lat, on.lon] : yol.p[0],
    [z.x.s.lat, z.x.s.lon],
    ...alts.map(o => [o.x.s.lat, o.x.s.lon] as [number, number]),
  ])
}

function useYolKatmani(map: VektorHarita | null, yol: Yol) {
  useGriGuzergahlar(map, yol)
  useEffect(() => {
    if (!map) return
    const g = new KatmanGrubu()
    g.add(map.cizgiEkle(yol.p, YOL_ALT))
    g.add(map.cizgiEkle(yol.p, YOL_UST))
    g.add(map.isaretEkle(yol.p[0], { icon: BAS_IKON }))
    g.add(map.isaretEkle(yol.p[yol.p.length - 1], { icon: SON_IKON }))
    yol.nok.slice(1, -1).forEach(y => {
      g.add(
        map.isaretEkle([y.lat, y.lon], {
          icon: araIkon(y.ad),
          zIndexOffset: 900,
          title: `Ara durak: ${y.ad}`,
        }),
      )
    })
    return () => g.remove()
  }, [map, yol])
}

function useNoktaKatmani(
  map: VektorHarita | null,
  noktalar: Istasyon[],
  duraklar: Set<string>,
  sec: (s: Istasyon) => void,
) {
  const [g, setG] = useState<Gorunum | null>(null)
  useEffect(() => {
    if (!map) return
    const guncelle = () => setG({ z: map.getZoom(), b: map.getBounds() })
    guncelle()
    return map.on("moveend", guncelle)
  }, [map])
  useEffect(() => {
    if (!map) return
    const harita = new Map(noktalar.map(s => [s.id, s]))
    const katman = map.noktalarEkle(noktalar, id => {
      const s = harita.get(id)
      if (s) sec(s)
    })
    return () => katman.remove()
  }, [map, noktalar, sec])
  useEffect(() => {
    if (!map || !g) return
    const grup = new KatmanGrubu()
    for (const s of gorunenAdlar(map, g, noktalar, duraklar))
      grup.add(
        map.isaretEkle([s.lat, s.lon], {
          icon: adIkon(s.brand),
          title: `${pretty(s.brand)} · ${s.name}`,
          onClick: () => sec(s),
        }),
      )
    return () => grup.remove()
  }, [map, g, noktalar, duraklar, sec])
}

/** sinir null ise (takipte) harita sığdırılmaz. */
function useSigdir(map: VektorHarita | null, sinir: Sinir | null, pad: Pad) {
  const son = useRef<{ sinir: Sinir; pad: Pad; w: number; h: number } | null>(null)
  useEffect(() => {
    if (!map || !sinir) return
    const el = map.getContainer()
    const uygula = () => {
      const w = el.clientWidth
      const h = el.clientHeight
      const o = son.current
      if (o && o.sinir.equals(sinir) && ayniPad(o.pad, pad) && o.w === w && o.h === h) return
      son.current = { sinir, pad, w, h }
      map.invalidateSize()
      map.fitBounds(sinir, {
        paddingTopLeft: pad.tl,
        paddingBottomRight: pad.br,
      })
    }
    const t = setTimeout(uygula, 60)
    const ro = new ResizeObserver(() => uygula())
    ro.observe(el)
    return () => {
      clearTimeout(t)
      ro.disconnect()
    }
  }, [map, sinir, pad])
}

function useDurakVeAltlar(
  map: VektorHarita | null,
  o: { plan: Plan | null; acik: number; eski?: string; alts: Alt[] },
  durakAc: (i: number) => void,
  altSec: (a: Alt) => void,
) {
  const { plan, acik, eski, alts } = o
  useEffect(() => {
    if (!map) return
    const g = new KatmanGrubu()
    plan?.dur.forEach((z, i) => {
      g.add(
        map.isaretEkle([z.x.s.lat, z.x.s.lon], {
          icon: durakIkon(i + 1, acik === i),
          zIndexOffset: 1000,
          title: `${i + 1}. ${pretty(z.x.s.brand)}`,
          onClick: () => durakAc(i),
        }),
      )
    })
    if (eski)
      alts.forEach(a => {
        g.add(
          map.isaretEkle([a.x.s.lat, a.x.s.lon], {
            icon: altIkon(a),
            zIndexOffset: 1100,
            title: `${pretty(a.x.s.brand)} · varışta ≈ %${Math.round(a.v)}`,
            onClick: () => altSec(a),
          }),
        )
      })
    return () => g.remove()
  }, [map, plan, acik, eski, alts, durakAc, altSec])
}

function useHaritaTik(map: VektorHarita | null, yol: Yol, guzergahSec: (i: number) => void, bos: () => void) {
  useEffect(() => {
    if (!map) return
    return map.on("click", e => {
      const i = yakinGuzergah(map, yol.alt, yol.ai, e.latlng)
      if (i >= 0) guzergahSec(i)
      else bos()
    })
  }, [map, yol, guzergahSec, bos])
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
  /** Yol takip ediliyorsa bulunulan yer. */
  konum: TakipKonum | null
}

function PlanAcilirlar(p: {
  map: VektorHarita
  secNokta: Istasyon | null
  secAlt: Alt | null
  plan: Plan | null
  eski?: string
  acik: number
  t0: number
  fiyat: (s: Istasyon) => Fiyat | null
  eylem: HaritaEylem
  noktaKapat: () => void
  altKapat: () => void
}) {
  const durakNo = p.secNokta && p.plan ? p.plan.dur.findIndex(z => z.x.s.id === p.secNokta?.id) : -1
  return (
    <>
      {p.secNokta && (
        <HaritaAcilir map={p.map} konum={[p.secNokta.lat, p.secNokta.lon]} kapat={p.noktaKapat}>
          <NoktaIcerik
            s={p.secNokta}
            durakNo={durakNo}
            fiyat={p.fiyat(p.secNokta)}
            kapat={p.noktaKapat}
            ekle={p.eylem.durakEkle}
          />
        </HaritaAcilir>
      )}
      {p.secAlt && p.eski && (
        <HaritaAcilir map={p.map} konum={[p.secAlt.x.s.lat, p.secAlt.x.s.lon]} kapat={p.altKapat}>
          <AltIcerik
            o={p.secAlt}
            eski={p.eski}
            acik={p.acik}
            t0={p.t0}
            sec={(eId, yId) => {
              p.eylem.degistir(eId, yId)
              p.altKapat()
            }}
          />
        </HaritaAcilir>
      )}
    </>
  )
}

export const PlanHarita = memo(function PlanHarita(p: Oz) {
  const { yol, plan, acik, alts, t0, noktalar, fiyat, eylem, guzergahSec, konum } = p
  const kap = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<VektorHarita | null>(null)
  const [secNokta, setSecNokta] = useState<Istasyon | null>(null)
  const [secAlt, setSecAlt] = useState<Alt | null>(null)
  const pad = use(PlanPad)
  const sinir = useMemo(() => sinirlar(yol, plan, acik, alts), [yol, plan, acik, alts])
  const eski = plan && acik >= 0 ? plan.dur[acik]?.x.s.id : undefined
  const duraklar = useMemo(() => new Set((plan?.dur ?? []).map(z => z.x.s.id)), [plan])

  const ilkMerkez = useRef(yol.p[0])
  useEffect(() => {
    const el = kap.current
    if (!el) return
    const [la, lo] = ilkMerkez.current
    const h = haritaOlustur(el, {
      merkez: [la, lo],
      zoom: 8,
      minZoom: 3,
      atif: true,
    })
    setMap(h)
    return () => {
      h.remove()
      setMap(null)
    }
  }, [])

  useYolKatmani(map, yol)
  useBalonlar(map, { yol, plan, alts, noktalar }, pad, guzergahSec)
  const noktaTik = useCallback((s: Istasyon) => {
    setSecAlt(null)
    setSecNokta(o => (o?.id === s.id ? null : s))
  }, [])
  const altTik = useCallback((a: Alt) => {
    setSecNokta(null)
    setSecAlt(a)
  }, [])
  const bosTik = useCallback(() => {
    setSecNokta(null)
    setSecAlt(null)
    eylem.durakAc(-1)
  }, [eylem])
  useNoktaKatmani(map, noktalar, duraklar, noktaTik)
  const izle = konum !== null && !konum.disari && acik < 0
  useSigdir(map, izle ? null : sinir, pad)
  useTakipHaritasi(map, konum, { pad, izle })
  useDurakVeAltlar(map, { plan, acik, eski, alts }, eylem.durakAc, altTik)
  useHaritaTik(map, yol, guzergahSec, bosTik)
  const noktaKapat = useCallback(() => setSecNokta(null), [])
  const altKapat = useCallback(() => setSecAlt(null), [])
  const acilir = { map, secNokta, secAlt, plan, eski, acik, t0, fiyat, eylem, noktaKapat, altKapat }
  return (
    <div ref={kap} className="absolute inset-0 z-0 bg-[#E3E6E9]">
      {map && <PlanAcilirlar {...acilir} map={map} />}
    </div>
  )
})
