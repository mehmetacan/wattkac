import { forwardRef, useId, useState } from "react"
import {
  Info,
  Loader2,
  LocateFixed,
  MapPinned,
  Navigation,
  RotateCcw,
  Trash2,
  Repeat2,
  TriangleAlert,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import type { Aday, Alt, Enerji, Plan, Yol } from "@/motor/plan"
import { at, avmAcik, avmMi, avmTxt } from "@/motor/plan"
import { Aralik, acan } from "@/components/yerli"
import type { Arac, Istasyon } from "@/motor/veri"
import { adet, km, saat, sayi, sure, tl, vg } from "@/lib/bicim"
import { pretty } from "@/lib/metin"
import { cevreEmoji } from "@/lib/cevre"
import { cn } from "@/lib/utils"
import { aracAd } from "./AracSec"

type P = {
  yol: Yol
  plan: Plan | null
  en: Enerji
  arac: Arac
  t0: number
  s0: number
  si: number
  sm: number
  hz: number
  acik: number
  alts: Alt[]
  durakAc: (i: number) => void
  durakCikar: (i: number) => void
  altSec: (id: string, i: number) => void
  sifirla: (() => void) | null
  tercihAc: () => void
  yoldayim: (sarj: number) => Promise<string>
  durumYazi: (s: Istasyon) => { metin: string; iyi: boolean } | null
  tk: number | null
  profilBos: boolean
  agSuz: boolean
  ulasmaz: number | null
  sapBek: number
}

// (i) düğmesi: dokununca açıklama metni altta açılır (hover'a bağlı ipucu yerine; dokunmatikte de çalışır)
function Bilgi({ metin }: { metin: string }) {
  const [acik, setAcik] = useState(false),
    id = useId()
  return (
    <>
      <button
        type="button"
        className="wk-ikon ml-0.5 size-8 align-middle"
        aria-label="Hesap hakkında bilgi"
        aria-expanded={acik}
        aria-controls={id}
        onClick={() => setAcik(!acik)}
      >
        <Info className="size-4" aria-hidden="true" />
      </button>
      <span id={id} hidden={!acik} className="mt-1.5 block rounded-xl bg-secondary p-2.5 text-xs leading-relaxed">
        {metin}
      </span>
    </>
  )
}

function Profil({ yol, plan }: { yol: Yol; plan: Plan | null }) {
  const pr = yol.pr
  if (!pr.yk) return null
  const W = 600,
    H = 84,
    L = yol.L,
    hmax = Math.max(100, ...pr.h),
    hmin = Math.min(...pr.h),
    ust = hmax + (hmax - hmin) * 0.1
  const x = (m: number) => ((m / L) * W).toFixed(1),
    y = (h: number) => (H - 14 - ((h - hmin) / (ust - hmin || 1)) * (H - 22)).toFixed(1)
  const adim = Math.max(1, Math.floor(pr.pos.length / 300)),
    nk: string[] = []
  for (let k = 0; k < pr.pos.length; k += adim) nk.push(`${x(pr.pos[k])},${y(pr.h[k])}`)
  nk.push(`${x(L)},${y(pr.h[pr.h.length - 1])}`)
  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="block h-20 w-full"
        role="img"
        aria-label="Yükseklik profili"
      >
        <path d={`M0,${H - 14} L${nk.join(" L")} L${W},${H - 14} Z`} fill="var(--gold-soft)" />
        <polyline
          points={nk.join(" ")}
          fill="none"
          stroke="var(--fill-strong)"
          strokeWidth={1.6}
          vectorEffect="non-scaling-stroke"
        />
        {plan?.dur.map((z, i) => (
          <g key={i}>
            <line
              x1={x(z.x.pos)}
              x2={x(z.x.pos)}
              y1={4}
              y2={H - 14}
              stroke="var(--gold)"
              strokeWidth={1.4}
              strokeDasharray="3 3"
              vectorEffect="non-scaling-stroke"
            />
            <text
              x={x(z.x.pos)}
              y={H - 2}
              textAnchor="middle"
              className="fill-muted-foreground text-[10px] font-semibold"
            >
              {i + 1}
            </text>
          </g>
        ))}
      </svg>
      <div className="mt-0.5 flex justify-between text-xs text-muted-foreground">
        <span>Yükseklik: en düşük {adet(hmin)} m</span>
        <span>en yüksek {adet(hmax)} m</span>
      </div>
    </div>
  )
}

export const PlanPanel = forwardRef<HTMLDivElement, P>(function PlanPanel(p, ref) {
  const { yol, plan, en, arac, t0, acik } = p
  const sic =
    Math.round(en.sicMin) === Math.round(en.sicMax)
      ? `${Math.round(en.sicMin)} °C`
      : `${Math.round(en.sicMin)}–${Math.round(en.sicMax)} °C`
  const son = yol.nok[yol.nok.length - 1]
  const ayak = (m0: number, m1: number) =>
    m1 - m0 < 1000 ? null : (
      <p className="text-xs text-muted-foreground">
        Önceki noktadan {adet((m1 - m0) / 1000)} km · ort. {vg(((at(en.E, m1) - at(en.E, m0)) / (m1 - m0)) * 1e5)}{" "}
        kWh/100 km
      </p>
    )
  const ilk = plan?.dur[0]
  const not =
    (ilk && ilk.var < p.si
      ? `Başlangıç şarjın düşük: ilk durağa yaklaşık %${Math.max(0, Math.round(ilk.var))} şarjla varırsın. `
      : "") +
    (plan?.avmCikan ? `${plan.avmCikan} AVM istasyonu kapalı saatte olduğu için plana alınmadı. ` : "") +
    `Yaklaşık hesap. Tüketim: ${p.tk ? `bildiğin ortalama (${vg(p.tk)} kWh/100 km)` : "aracın WLTP değeri"}; yolun hızına (otoyolda ${p.hz}, duble yolda ${Math.min(p.hz - 10, 100)} km/s), eğimine (yükseklik verisi: SRTM / Mapzen Terrain Tiles) ve hava sıcaklığına göre düzeltildi. Trafik, rüzgâr ve yük hesaba katılmaz; soğukta şarj gücü de düşebilir. Fiyatlar ağların liste fiyatı ve ${p.profilBos ? "herkese açık ağ indirimleriyle hesaplanır; kartını ve uygulamalarını Profilim'de seçersen onların kampanyaları da katılır" : "profilindeki kart ve uygulamaların kampanyalarıyla hesaplanır"}. Yola çıkmadan istasyonların çalıştığını kontrol et.`
  return (
    <div ref={ref} className="space-y-3">
      {plan && (
        <div className="grid grid-cols-4 gap-1.5">
          {[
            [`${adet(yol.km)} km`, "Mesafe"],
            [sure(plan.surusDk + plan.sarjDk), `Varış ${saat(plan.varis_t, t0)}`],
            [plan.dur.length ? sure(plan.sarjDk) : "—", `${plan.dur.length} şarj durağı`],
            [plan.dur.length ? tl(plan.tl) : "—", "Şarj maliyeti"],
          ].map(([b, t]) => (
            <Card key={t} className="gap-0 rounded-2xl px-1.5 py-2 text-center shadow-none ring-0 bg-secondary">
              <b className="text-[14px] leading-tight font-extrabold whitespace-nowrap">{b}</b>
              <span className="text-[11.5px] leading-tight text-muted-foreground">{t}</span>
            </Card>
          ))}
        </div>
      )}
      <p className="text-[12.5px] leading-relaxed text-muted-foreground">
        Bu yolda ortalama <b className="text-foreground">{vg(en.ort * 100)} kWh/100 km</b> · hava ≈ {sic} · toplam
        tırmanış {adet(Math.round(en.yuks / 10) * 10)} m · otoyolda {p.hz} km/s
        <Bilgi metin={not} />
      </p>
      {plan?.siG != null && (
        <div className="flex gap-2 rounded-xl bg-warn-soft p-3 text-[13px] leading-snug text-warn">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <span>
            Ayarlarınla plan çıkmadı: istasyonlara en az %{p.si} yerine <b>%{plan.siG}</b> şarjla varılacak şekilde
            planlandı.{" "}
            <button type="button" className="font-bold underline" onClick={acan(p.tercihAc)}>
              Tercihleri aç
            </button>
          </span>
        </div>
      )}
      {p.sapBek > 0 && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-xl bg-secondary px-3 py-2 text-[13px] text-muted-foreground"
        >
          <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />
          İstasyonlara gerçek sapmalar hesaplanıyor; plan birazdan güncellenecek…
        </p>
      )}
      <Profil yol={yol} plan={plan} />
      {!plan ? (
        <Card className="rounded-2xl p-4">
          <h3 className="font-bold">Bu ayarlarla plan bulunamadı</h3>
          <p className="text-sm text-muted-foreground">
            {p.ulasmaz != null
              ? `Başlangıç şarjınla (%${p.s0}) yol üstündeki ilk hızlı şarj istasyonuna (${adet(p.ulasmaz)}. km) güvenli şarjla ulaşılamıyor. Başlangıç şarjını yükselt ya da yola çıkmadan şarj et.`
              : `Yol üzerinde menzilin içinde uygun istasyon yok. Başlangıç şarjını ya da durakta en fazla şarj sınırını yükselt, istasyonun en düşük gücünü azalt, yoldan sapma sınırını büyüt${p.agSuz ? " veya “yalnızca kullandığım şarj ağları” seçeneğini kapat" : ""}.`}
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={acan(p.tercihAc)}>
              Tercihleri aç
            </Button>
            {p.sifirla && (
              <Button variant="ghost" onClick={p.sifirla}>
                <RotateCcw />
                Durakları sıfırla
              </Button>
            )}
          </div>
        </Card>
      ) : (
        <ol className="relative space-y-3 before:absolute before:top-4 before:bottom-4 before:left-[13px] before:w-0.5 before:bg-border">
          <li className="relative pl-10">
            <span className="absolute top-1 left-0 size-7 rounded-full border-[3px] border-fill-strong bg-card" />
            <div className="py-1">
              <h3 className="font-bold">{yol.nok[0].ad}</h3>
              <p className="text-[13px] text-muted-foreground">
                Çıkış {saat(t0, t0)} · %{p.s0} şarj · {aracAd(arac)}
              </p>
            </div>
          </li>
          {plan.dur.map((z, i) => {
            const s = z.x.s,
              f = z.x.f,
              on = acik === i
            return (
              <li key={s.id} data-durak={i} className="relative scroll-mt-2 pl-10">
                <span
                  className={cn(
                    "absolute top-3 left-0 grid size-7 place-items-center rounded-full text-[13px] font-extrabold ring-4 ring-card",
                    on ? "bg-foreground text-primary" : "bg-primary text-primary-foreground",
                  )}
                >
                  {i + 1}
                </span>
                <Card className={cn("gap-2.5 rounded-2xl p-3.5 transition-shadow", on && "ring-2 ring-primary")}>
                  <div>
                    <h3 className="text-[15px] leading-snug font-bold">
                      {pretty(s.brand)} · {s.name}
                    </h3>
                    <p className="text-[13px] leading-snug text-muted-foreground">
                      {adet(z.x.pos / 1000)}. km · {z.x.kwYok ? "DC, gücü bilinmiyor" : `DC ${Math.round(z.x.kw)} kW`} ·{" "}
                      {sapTxt(z.x)}{" "}
                      {cevreEmoji(s.y)
                        .map(([, e]) => e)
                        .join("")}
                    </p>
                    {ayak(i ? plan.dur[i - 1].x.pos : 0, z.x.pos)}
                  </div>
                  {avmMi(s) && (
                    <Badge
                      variant="secondary"
                      className={cn("w-fit", !avmAcik(z.var_t, z.cik_t) && "bg-warn-soft text-warn")}
                    >
                      {avmTxt(z.var_t)}
                    </Badge>
                  )}
                  {s.ariza > 0 && (
                    <Badge className="w-fit bg-warn-soft text-warn">
                      Ağın listesinde {s.ariza} soket arızalı görünüyor (sabah listesi)
                    </Badge>
                  )}
                  <AnlikDurum d={p.durumYazi(s)} />
                  <div className="flex gap-3 text-[13px] font-semibold text-gold">
                    <span>Varış {saat(z.var_t, t0)}</span>
                    <span>Çıkış {saat(z.cik_t, t0)}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[13px] font-bold">
                    <span>%{Math.round(z.var)}</span>
                    <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-secondary">
                      <div
                        className="absolute inset-y-0 left-0 bg-muted-foreground/50"
                        style={{ width: `${z.var}%` }}
                      />
                      <div
                        className="absolute inset-y-0 bg-ok"
                        style={{
                          left: `${z.var}%`,
                          width: `${z.cik - z.var}%`,
                        }}
                      />
                    </div>
                    <span>%{z.cik}</span>
                  </div>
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
                  {z.cik > Math.max(p.sm, Math.ceil(z.var / 5) * 5) && (
                    <p className="rounded-lg bg-secondary px-2.5 py-1.5 text-xs text-muted-foreground">
                      Bir durağı kurtarmak için sınırın (%{p.sm}) üstünde şarj edilir: %{z.cik}.
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant={on ? "default" : "outline"}
                      className="rounded-full"
                      aria-expanded={on}
                      onClick={() => p.durakAc(on ? -1 : i)}
                    >
                      <Repeat2 />
                      Değiştir
                    </Button>
                    <Button size="sm" variant="outline" className="rounded-full" onClick={() => p.durakCikar(i)}>
                      <Trash2 />
                      Durağı çıkar
                    </Button>
                  </div>
                  {on && (
                    <div className="-mx-1 divide-y divide-border border-t border-border pt-1">
                      {p.alts.length ? (
                        [...p.alts]
                          .toSorted((a, b) => a.x.v - b.x.v)
                          .slice(0, 6)
                          .map(o => (
                            <button
                              type="button"
                              key={o.x.s.id}
                              className="flex w-full items-start justify-between gap-3 px-1 py-2.5 text-left hover:bg-secondary/60"
                              onClick={() => p.altSec(o.x.s.id, i)}
                            >
                              <span className="min-w-0">
                                <span className="block text-[13.5px] font-semibold leading-snug">
                                  {pretty(o.x.s.brand)} · {o.x.s.name}
                                </span>
                                <span className="block text-xs text-muted-foreground">
                                  {Math.abs(o.fark) < 1000
                                    ? "aynı yerde"
                                    : o.fark > 0
                                      ? `${km(o.fark)} sonra`
                                      : `${km(-o.fark)} önce`}{" "}
                                  · {o.x.kwYok ? "gücü bilinmiyor" : `${Math.round(o.x.kw)} kW`} · varış ≈{" "}
                                  {saat(o.t, t0)}, <b className="text-foreground">%{Math.round(o.v)}</b> · {sapTxt(o.x)}
                                </span>
                                <AnlikDurum d={p.durumYazi(o.x.s)} kucuk />
                              </span>
                              <span className="shrink-0 text-[13px] font-extrabold">
                                {o.x.f ? `${sayi(o.x.f.v)} TL` : "fiyat ?"}
                              </span>
                            </button>
                          ))
                      ) : (
                        <p className="px-1 py-2 text-sm text-muted-foreground">Yakında başka uygun istasyon yok.</p>
                      )}
                    </div>
                  )}
                </Card>
              </li>
            )
          })}
          <li className="relative pl-10">
            <span className="absolute top-1 left-0 size-7 rounded-lg bg-foreground ring-4 ring-card" />
            <div className="py-1">
              <h3 className="font-bold">{son.ad}</h3>
              <p className="text-[13px] text-muted-foreground">
                Varış {saat(plan.varis_t, t0)} · ~%{Math.round(plan.varis)} şarj · sürüş {sure(plan.surusDk)}
              </p>
              {ayak(plan.dur.length ? plan.dur[plan.dur.length - 1].x.pos : 0, yol.L)}
            </div>
          </li>
        </ol>
      )}
      {plan && (
        <div className="flex flex-wrap gap-2 pt-1 pb-2">
          <Button asChild size="lg" className="h-11 rounded-full font-bold">
            <a href={googleUrl(yol, plan)} target="_blank" rel="noopener">
              <Navigation />
              Google Haritalar'da başlat
            </a>
          </Button>
          {p.sifirla && (
            <Button size="lg" variant="outline" className="h-11 rounded-full" onClick={p.sifirla}>
              <MapPinned />
              Önerilen duraklara dön
            </Button>
          )}
        </div>
      )}
      <Yoldayim calistir={p.yoldayim} />
    </div>
  )
})

// Sapma yazısı: gerçek (/api/sapma) ya da yaklaşık
function sapTxt(x: Aday) {
  return x.gercek
    ? x.det < 100
      ? "sapma yok"
      : `+${km(x.det)} · +${Math.max(1, Math.round(x.detDk - 2))} dk sapma`
    : x.off < 150
      ? "yolun yanında"
      : `yola ${km(x.off)} (≈ +${km(x.det)})`
}

// Anlık durum (ağın sistemi ya da EPDK): planlama anındaki bilgi
function AnlikDurum({ d, kucuk }: { d: { metin: string; iyi: boolean } | null; kucuk?: boolean }) {
  if (!d) return null
  return (
    <span
      className={cn(
        "block w-fit rounded-md font-semibold",
        kucuk ? "mt-0.5 text-xs" : "px-2 py-0.5 text-xs",
        d.iyi ? "text-ok" : "text-warn",
        !kucuk && (d.iyi ? "bg-ok/10" : "bg-warn-soft"),
      )}
    >
      {d.metin}
    </span>
  )
}

// Yoldayım: bulunduğun yerden aynı varışa yeniden planla
function Yoldayim({ calistir }: { calistir: (sarj: number) => Promise<string> }) {
  const [acik, setAcik] = useState(false),
    [sarj, setSarj] = useState(50),
    [yuk, setYuk] = useState(false),
    [hata, setHata] = useState(""),
    id = useId()
  return (
    <div className="pb-3">
      <Button
        variant="outline"
        size="lg"
        className="h-11 w-full rounded-full"
        aria-expanded={acik}
        aria-controls={id}
        onClick={() => setAcik(!acik)}
      >
        <LocateFixed aria-hidden="true" />
        Yoldayım: kalan yolu yeniden planla
      </Button>
      <div id={id} hidden={!acik} className="mt-3 space-y-3 rounded-2xl bg-secondary p-3">
        <Aralik ad="Şu anki şarjım" deger={sarj} degis={setSarj} min={5} max={100} adim={1} />
        <p className="text-xs text-muted-foreground">
          Bulunduğun yerden aynı varışa yeniden planlanır; geçtiğin ara duraklar çıkarılır, çıkış saati şimdi olur.
        </p>
        <p role="alert" className="text-sm font-semibold text-warn empty:hidden">
          {hata}
        </p>
        <Button
          className="h-11 w-full rounded-full font-bold"
          disabled={yuk}
          onClick={async () => {
            setYuk(true)
            setHata("")
            try {
              const h = await calistir(sarj)
              setHata(h)
              if (!h) setAcik(false)
            } finally {
              setYuk(false)
            }
          }}
        >
          {yuk && <Loader2 className="animate-spin" aria-hidden="true" />}
          {yuk ? "Hesaplanıyor…" : "Kalan yolu planla"}
        </Button>
      </div>
    </div>
  )
}

function googleUrl(yol: Yol, pl: Plan) {
  const ll = (y: { lat: number; lon: number }) => `${y.lat.toFixed(5)},${y.lon.toFixed(5)}`,
    son = yol.nok[yol.nok.length - 1]
  // Şarj durakları ve kullanıcının ara durakları yol üzerindeki sırasıyla (ara durak atlanırsa Google başka yoldan götürür)
  const wp = [
    ...pl.dur.map(z => ({ k: z.x.pos, y: ll(z.x.s) })),
    ...yol.nok.slice(1, -1).map((y, i) => ({ k: yol.kum[yol.ara[i]] ?? 0, y: ll(y) })),
  ]
    .toSorted((a, b) => a.k - b.k)
    .map(o => o.y)
  return `https://www.google.com/maps/dir/?api=1&origin=${ll(yol.nok[0])}&destination=${ll(son)}${wp.length ? `&waypoints=${encodeURIComponent(wp.join("|"))}` : ""}&travelmode=driving`
}
