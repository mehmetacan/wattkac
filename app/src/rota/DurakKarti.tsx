// Plandaki şarj durağının kartı: görünen kısımda ad, varış ve çıkış şarjı, yakındaki olanaklar; dokununca ayrıntısı açılır.
import { useState, useSyncExternalStore } from "react"
import { U } from "@/components/simge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { adet, saat, sayi, tl, uzaklik, vg } from "@/lib/bicim"
import { ZINCIR, cevreEmoji } from "@/lib/cevre"
import { pretty } from "@/lib/metin"
import { cn } from "@/lib/utils"
import { DURUM_YAZI, durum, durumAg, durumDinle, durumSurumu } from "@/motor/durum"
import { at, avmKapali, avmTxt } from "@/motor/plan"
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
      Önceki noktadan {adet((m1 - m0) / 1000)} km · {vg(ort)} kWh/100 km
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
      <span aria-label={`Varışta şarj %${Math.round(z.var)}`}>%{Math.round(z.var)}</span>
      <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-secondary">
        <div className="absolute inset-y-0 left-0 bg-muted-foreground/50" style={{ width: `${z.var}%` }} />
        <div className="absolute inset-y-0 bg-ok" style={{ left: `${z.var}%`, width: `${z.cik - z.var}%` }} />
      </div>
      <span aria-label={`Çıkışta şarj %${z.cik}`}>%{z.cik}</span>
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
          <span className="block text-sm leading-snug font-semibold">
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
  const avm = avmTxt(s, z.var_t)
  return (
    <>
      {avm && (
        <Badge variant="secondary" className={cn("w-fit", avmKapali(s, z.var_t, z.cik_t) && "bg-warn-soft text-warn")}>
          {avm}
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

/** "Değiştir" (yerine seçilebilecek istasyonları açar) ve "Durağı çıkar". */
function Eylemler({ id, alts, t0, eylem }: { id: string; alts: Alt[]; t0: number; eylem: DurakEylem }) {
  const [deg, setDeg] = useState(false)
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={deg ? "default" : "outline"} aria-expanded={deg} onClick={() => setDeg(!deg)}>
          <U id="c-degis" />
          Değiştir
        </Button>
        <Button size="sm" variant="outline" onClick={() => eylem.durakCikar(id)}>
          <U id="c-sil" />
          Durağı çıkar
        </Button>
      </div>
      {deg && (
        <div className="-mx-1 divide-y divide-border border-t border-border pt-1">
          <Alternatifler alts={alts} eski={id} t0={t0} sec={eylem.degistir} />
        </div>
      )}
    </>
  )
}

const ZINCIR_EN_COK = 4
/** Yakındaki zincirler adıyla ve uzaklığıyla: istenenler (koşulda olanlar) önce, sonra en yakınlar. */
function Zincirler({ s, istenen }: { s: Istasyon; istenen: readonly string[] }) {
  const once = (k: string) => (istenen.includes(k) ? 0 : 1)
  const l = (s.z ?? []).filter(([k]) => ZINCIR[k]).toSorted((a, b) => once(a[0]) - once(b[0]) || a[1] - b[1])
  if (!l.length) return null
  return (
    <p className="text-[13px] leading-snug">
      Yakınında{" "}
      {l
        .slice(0, ZINCIR_EN_COK)
        .map(([k, m]) => `${ZINCIR[k][1]} (${uzaklik(m)})`)
        .join(", ")}
    </p>
  )
}

/** Yakındaki olanakların simgeleri. */
function Olanaklar({ y }: { y: number }) {
  const l = cevreEmoji(y)
  if (!l.length) return null
  return (
    <span
      role="img"
      aria-label={"Yakınında: " + l.map(x => x[2]).join(", ")}
      className="block text-[15px] leading-none"
    >
      {l.map(x => x[1]).join(" ")}
    </span>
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
  /** Takipte geride kaldı. */
  gecildi: boolean
  /** Koşulda istenen zincirler. */
  istenen: readonly string[]
}

/** Karta dokununca açılan bölüm: yol, güç, saatler, ücret, anlık durum ve eylemler. */
function Ayrinti({ z, m0, alts, en, t0, sm, eylem }: Omit<Oz, "i" | "acik" | "istenen" | "gecildi">) {
  return (
    <div className="space-y-2.5 border-t border-border pt-2.5">
      <div>
        <p className="text-[13px] leading-snug text-muted-foreground">
          {adet(z.x.pos / 1000)}. km · {z.x.kwYok ? "DC, gücü bilinmiyor" : gucYazisi(z.x)} · {sapmaYazisi(z.x)}
        </p>
        <Ayak en={en} m0={m0} m1={z.x.pos} />
      </div>
      <Uyarilar z={z} />
      <div className="flex gap-3 text-[13px] font-semibold text-gold">
        <span>Varış {saat(z.var_t, t0)}</span>
        <span>Çıkış {saat(z.cik_t, t0)}</span>
      </div>
      <Maliyet z={z} />
      {z.cik > Math.max(sm, Math.ceil(z.var / 5) * 5) && (
        <p className="text-xs text-muted-foreground">Bir durak azalsın diye sınırın (%{sm}) üstünde şarj edilir.</p>
      )}
      <Eylemler id={z.x.s.id} alts={alts} t0={t0} eylem={eylem} />
    </div>
  )
}

export function DurakKarti({ i, acik, istenen, gecildi, ...o }: Oz) {
  const s = o.z.x.s
  return (
    <li data-durak={i} className={cn("relative pl-10", gecildi && "opacity-55")}>
      <span
        className={cn(
          "absolute top-3 left-0 grid size-7 place-items-center rounded-full text-[13px] font-extrabold ring-4 ring-card",
          acik ? "bg-foreground text-primary" : "bg-primary text-primary-foreground",
        )}
      >
        {i + 1}
      </span>
      <Card className={cn("gap-2.5 rounded-2xl p-3.5 transition-shadow", acik && "ring-2 ring-primary")}>
        {/* Düğmenin dokunma alanı kartın görünen kısmının tamamı */}
        <div className="relative space-y-2">
          <h3 className="text-[15px] leading-snug font-bold">
            <button
              type="button"
              aria-expanded={acik}
              className="min-h-0 text-left after:absolute after:inset-0"
              onClick={() => o.eylem.durakAc(i)}
            >
              {pretty(s.brand)} · {s.name}
              {gecildi && " (geçildi)"}
            </button>
          </h3>
          <SarjCubugu z={o.z} />
          <Zincirler s={s} istenen={istenen} />
          <Olanaklar y={s.y} />
        </div>
        {acik && <Ayrinti {...o} />}
      </Card>
    </li>
  )
}
