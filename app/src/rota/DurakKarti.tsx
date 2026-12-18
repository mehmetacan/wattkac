// Plandaki şarj durağının kartı: istasyon, varış ve çıkış, şarj, maliyet, anlık durum ve "Değiştir" alternatifleri.
import { useSyncExternalStore } from "react"
import { Repeat2, Trash2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { adet, saat, sayi, tl, vg } from "@/lib/bicim"
import { cevreEmoji } from "@/lib/cevre"
import { pretty } from "@/lib/metin"
import { cn } from "@/lib/utils"
import { DURUM_YAZI, durum, durumAg, durumDinle, durumSurumu } from "@/motor/durum"
import { at, avmAcik, avmMi, avmTxt } from "@/motor/plan"
import type { Alt, Durak, Enerji } from "@/motor/plan"
import type { Istasyon } from "@/motor/veri"
import { farkYazisi, gucYazisi, sapmaYazisi } from "./metin"

/** Durak kartındaki eylemler (usePlan'dan; kimliği sabit). */
export type DurakEylem = {
  durakAc: (i: number) => void
  durakCikar: (id: string) => void
  degistir: (eski: string, yeni: string) => void
}

/** Önceki noktadan bu yana yol ve ortalama tüketim (1 km'den kısaysa yazılmaz). */
export function Ayak({ en, m0, m1 }: { en: Enerji; m0: number; m1: number }) {
  if (m1 - m0 < 1000) return null
  const ort = ((at(en.E, m1) - at(en.E, m0)) / (m1 - m0)) * 1e5
  return (
    <p className="text-xs text-muted-foreground">
      Önceki noktadan {adet((m1 - m0) / 1000)} km · ort. {vg(ort)} kWh/100 km
    </p>
  )
}

/** Ağın sistemi ya da EPDK'den anlık durum (planlama anındaki bilgi); yeni bilgi gelince kendiliğinden güncellenir. */
function AnlikDurum({ s, kucuk }: { s: Istasyon; kucuk?: boolean }) {
  useSyncExternalStore(durumDinle, durumSurumu)
  const v = durumAg(s) ? durum(s) : null
  if (!v) return null
  const iyi = v === "bos"
  return (
    <span
      className={cn(
        "block w-fit rounded-md text-xs font-semibold",
        kucuk ? "mt-0.5" : "px-2 py-0.5",
        iyi ? "text-ok" : "text-warn",
        !kucuk && (iyi ? "bg-ok/10" : "bg-warn-soft"),
      )}
    >
      {DURUM_YAZI[v]} (planlama anı)
    </span>
  )
}

/** Varış ve çıkış şarjı çubuğu. */
function SarjCubugu({ z }: { z: Durak }) {
  return (
    <div className="flex items-center gap-2 text-[13px] font-bold">
      <span>%{Math.round(z.var)}</span>
      <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-secondary">
        <div className="absolute inset-y-0 left-0 bg-muted-foreground/50" style={{ width: `${z.var}%` }} />
        <div className="absolute inset-y-0 bg-ok" style={{ left: `${z.var}%`, width: `${z.cik - z.var}%` }} />
      </div>
      <span>%{z.cik}</span>
    </div>
  )
}

function Maliyet({ z }: { z: Durak }) {
  const f = z.x.f
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[13px]">
      <span>{vg(z.kwh)} kWh</span>
      <span>~{Math.round(z.sarjDk)} dk şarj</span>
      <span>{f ? `≈ ${tl(z.tl)}` : "fiyat bilinmiyor"}</span>
      {f && (
        <span>
          {sayi(f.v)} TL/kWh
          {f.c && <em className="text-ok not-italic"> · {f.c.kurum} indirimi</em>}
        </span>
      )}
    </div>
  )
}

/** Durağın yerine gidilebilecek istasyonlar, ucuzdan pahalıya. */
function Alternatifler({
  alts,
  eski,
  t0,
  sec,
}: {
  alts: Alt[]
  eski: string
  t0: number
  sec: DurakEylem["degistir"]
}) {
  if (!alts.length) return <p className="px-1 py-2 text-sm text-muted-foreground">Yakında başka uygun istasyon yok.</p>
  return alts
    .toSorted((a, b) => a.x.v - b.x.v)
    .map(o => (
      <button
        type="button"
        key={o.x.s.id}
        className="flex w-full items-start justify-between gap-3 px-1 py-2.5 text-left hover:bg-secondary/60"
        onClick={() => sec(eski, o.x.s.id)}
      >
        <span className="min-w-0">
          <span className="block text-[13.5px] leading-snug font-semibold">
            {pretty(o.x.s.brand)} · {o.x.s.name}
          </span>
          <span className="block text-xs text-muted-foreground">
            {farkYazisi(o.fark)} · {o.x.kwYok ? "gücü bilinmiyor" : `${Math.round(o.x.kw)} kW`} · varış ≈{" "}
            {saat(o.t, t0)}, <b className="text-foreground">%{Math.round(o.v)}</b> · {sapmaYazisi(o.x)}
          </span>
          <AnlikDurum s={o.x.s} kucuk />
        </span>
        <span className="shrink-0 text-[13px] font-extrabold">{o.x.f ? `${sayi(o.x.f.v)} TL` : "fiyat ?"}</span>
      </button>
    ))
}

function Uyarilar({ z }: { z: Durak }) {
  const s = z.x.s
  return (
    <>
      {avmMi(s) && (
        <Badge variant="secondary" className={cn("w-fit", !avmAcik(z.var_t, z.cik_t) && "bg-warn-soft text-warn")}>
          {avmTxt(z.var_t)}
        </Badge>
      )}
      {s.ariza > 0 && (
        <Badge className="w-fit bg-warn-soft text-warn">
          Ağın listesinde {s.ariza} soket arızalı görünüyor (sabah listesi)
        </Badge>
      )}
      <AnlikDurum s={s} />
    </>
  )
}

function Eylemler({ i, id, acik, eylem }: { i: number; id: string; acik: boolean; eylem: DurakEylem }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        size="sm"
        variant={acik ? "default" : "outline"}
        className="rounded-full"
        aria-expanded={acik}
        onClick={() => eylem.durakAc(acik ? -1 : i)}
      >
        <Repeat2 />
        Değiştir
      </Button>
      <Button size="sm" variant="outline" className="rounded-full" onClick={() => eylem.durakCikar(id)}>
        <Trash2 />
        Durağı çıkar
      </Button>
    </div>
  )
}

type Oz = {
  z: Durak
  i: number
  /** Önceki durağın (ilk durakta başlangıcın) yoldaki yeri, m. */
  m0: number
  acik: boolean
  alts: Alt[]
  en: Enerji
  t0: number
  /** Durakta en fazla şarj tercihi. */
  sm: number
  eylem: DurakEylem
}

export function DurakKarti({ z, i, m0, acik, alts, en, t0, sm, eylem }: Oz) {
  const s = z.x.s
  return (
    <li data-durak={i} className="relative scroll-mt-2 pl-10">
      <span
        className={cn(
          "absolute top-3 left-0 grid size-7 place-items-center rounded-full text-[13px] font-extrabold ring-4 ring-card",
          acik ? "bg-foreground text-primary" : "bg-primary text-primary-foreground",
        )}
      >
        {i + 1}
      </span>
      <Card className={cn("gap-2.5 rounded-2xl p-3.5 transition-shadow", acik && "ring-2 ring-primary")}>
        <div>
          <h3 className="text-[15px] leading-snug font-bold">
            {pretty(s.brand)} · {s.name}
          </h3>
          <p className="text-[13px] leading-snug text-muted-foreground">
            {adet(z.x.pos / 1000)}. km · {z.x.kwYok ? "DC, gücü bilinmiyor" : gucYazisi(z.x)} · {sapmaYazisi(z.x)}{" "}
            {cevreEmoji(s.y)
              .map(([, e]) => e)
              .join("")}
          </p>
          <Ayak en={en} m0={m0} m1={z.x.pos} />
        </div>
        <Uyarilar z={z} />
        <div className="flex gap-3 text-[13px] font-semibold text-gold">
          <span>Varış {saat(z.var_t, t0)}</span>
          <span>Çıkış {saat(z.cik_t, t0)}</span>
        </div>
        <SarjCubugu z={z} />
        <Maliyet z={z} />
        {z.cik > Math.max(sm, Math.ceil(z.var / 5) * 5) && (
          <p className="rounded-lg bg-secondary px-2.5 py-1.5 text-xs text-muted-foreground">
            Bir durağı kurtarmak için sınırın (%{sm}) üstünde şarj edilir: %{z.cik}.
          </p>
        )}
        <Eylemler i={i} id={s.id} acik={acik} eylem={eylem} />
        {acik && (
          <div className="-mx-1 divide-y divide-border border-t border-border pt-1">
            <Alternatifler alts={alts} eski={s.id} t0={t0} sec={eylem.degistir} />
          </div>
        )}
      </Card>
    </li>
  )
}
