// Plan paneli: özet, yol bilgisi, yükseklik profili, duraklar, Google Haritalar'a aktarma ve "Yoldayım".
import { useId, useState } from "react"
import { Info, Loader2, MapPinned, Navigation, RotateCcw, TriangleAlert } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { acan } from "@/components/yerli"
import { aracAd } from "@/components/AracSec"
import { adet, saat, sure, tl, vg } from "@/lib/bicim"
import type { Ayar, Alt, Enerji, Plan, Yol } from "@/motor/plan"
import type { Arac } from "@/motor/veri"
import { Ayak, DurakKarti, type DurakEylem } from "./DurakKarti"
import { googleUrl } from "./metin"
import { Yoldayim } from "./Yoldayim"
import { YukseklikProfili } from "./YukseklikProfili"

/** (i) düğmesi: dokununca açıklama altta açılır (dokunmatikte de çalışır). */
function Bilgi({ metin }: { metin: string }) {
  const [acik, setAcik] = useState(false)
  const id = useId()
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

/** Hesabın nasıl yapıldığı ve planın uyarıları. */
function hesapNotu(plan: Plan | null, ay: Ayar, profilBos: boolean) {
  const ilk = plan?.dur[0]
  const dusuk =
    ilk && ilk.var < ay.si
      ? `Başlangıç şarjın düşük: ilk durağa yaklaşık %${Math.max(0, Math.round(ilk.var))} şarjla varırsın. `
      : ""
  const avm = plan?.avmCikan ? `${plan.avmCikan} AVM istasyonu kapalı saatte olduğu için plana alınmadı. ` : ""
  const tuketim = ay.tk ? `bildiğin ortalama (${vg(ay.tk)} kWh/100 km)` : "aracın WLTP değeri"
  const fiyat = profilBos
    ? "herkese açık ağ indirimleriyle hesaplanır; kartını ve uygulamalarını Profilim'de seçersen onların kampanyaları da katılır"
    : "profilindeki kart ve uygulamaların kampanyalarıyla hesaplanır"
  return `${dusuk}${avm}Yaklaşık hesap. Tüketim: ${tuketim}; yolun hızına (otoyolda ${ay.hz}, duble yolda ${Math.min(ay.hz - 10, 100)} km/s), eğimine (yükseklik verisi: SRTM / Mapzen Terrain Tiles) ve hava sıcaklığına göre düzeltildi. Trafik, rüzgâr ve yük hesaba katılmaz; soğukta şarj gücü de düşebilir. Fiyatlar ağların liste fiyatı ve ${fiyat}. Yola çıkmadan istasyonların çalıştığını kontrol et.`
}

function sicaklik(en: Enerji) {
  const a = Math.round(en.sicMin)
  const b = Math.round(en.sicMax)
  return a === b ? `${a} °C` : `${a}–${b} °C`
}

function Ozet({ yol, plan, t0 }: { yol: Yol; plan: Plan; t0: number }) {
  const n = plan.dur.length
  const l = [
    [`${adet(yol.km)} km`, "Mesafe"],
    [sure(plan.surusDk + plan.sarjDk), `Varış ${saat(plan.varis_t, t0)}`],
    [n ? sure(plan.sarjDk) : "—", `${n} şarj durağı`],
    [n ? tl(plan.tl) : "—", "Şarj maliyeti"],
  ]
  return (
    <div className="grid grid-cols-4 gap-1.5">
      {l.map(([b, t]) => (
        <Card key={t} className="gap-0 rounded-2xl bg-secondary px-1.5 py-2 text-center shadow-none ring-0">
          <b className="text-[14px] leading-tight font-extrabold whitespace-nowrap">{b}</b>
          <span className="text-[11.5px] leading-tight text-muted-foreground">{t}</span>
        </Card>
      ))}
    </div>
  )
}

function SinirUyarisi({ si, siG, tercihAc }: { si: number; siG: number; tercihAc: () => void }) {
  return (
    <div className="flex gap-2 rounded-xl bg-warn-soft p-3 text-[13px] leading-snug text-warn">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" />
      <span>
        Ayarlarınla plan çıkmadı: istasyonlara en az %{si} yerine <b>%{siG}</b> şarjla varılacak şekilde planlandı.{" "}
        <button type="button" className="font-bold underline" onClick={acan(tercihAc)}>
          Tercihleri aç
        </button>
      </span>
    </div>
  )
}

type YokOz = { s0: number; ulasmaz: number | null; agSuz: boolean; tercihAc: () => void; sifirla: (() => void) | null }

function PlanYok({ s0, ulasmaz, agSuz, tercihAc, sifirla }: YokOz) {
  const neden =
    ulasmaz != null
      ? `Başlangıç şarjınla (%${s0}) yol üstündeki ilk hızlı şarj istasyonuna (${adet(ulasmaz)}. km) güvenli şarjla ulaşılamıyor. Başlangıç şarjını yükselt ya da yola çıkmadan şarj et.`
      : `Yol üzerinde menzilin içinde uygun istasyon yok. Başlangıç şarjını ya da durakta en fazla şarj sınırını yükselt, istasyonun en düşük gücünü azalt, yoldan sapma sınırını büyüt${agSuz ? " veya “yalnızca kullandığım şarj ağları” seçeneğini kapat" : ""}.`
  return (
    <Card className="rounded-2xl p-4">
      <h3 className="font-bold">Bu ayarlarla plan bulunamadı</h3>
      <p className="text-sm text-muted-foreground">{neden}</p>
      <div className="flex gap-2">
        <Button variant="secondary" onClick={acan(tercihAc)}>
          Tercihleri aç
        </Button>
        {sifirla && (
          <Button variant="ghost" onClick={sifirla}>
            <RotateCcw />
            Durakları sıfırla
          </Button>
        )}
      </div>
    </Card>
  )
}

type DuraklarOz = {
  yol: Yol
  plan: Plan
  en: Enerji
  arac: Arac
  ay: Ayar
  acik: number
  alts: Alt[]
  eylem: DurakEylem
}

/** Başlangıç, şarj durakları ve varış, yol sırasıyla. */
function Duraklar({ yol, plan, en, arac, ay, acik, alts, eylem }: DuraklarOz) {
  const son = plan.dur.at(-1)
  return (
    <ol className="relative space-y-3 before:absolute before:top-4 before:bottom-4 before:left-[13px] before:w-0.5 before:bg-border">
      <li className="relative pl-10">
        <span className="absolute top-1 left-0 size-7 rounded-full border-[3px] border-fill-strong bg-card" />
        <div className="py-1">
          <h3 className="font-bold">{yol.nok[0].ad}</h3>
          <p className="text-[13px] text-muted-foreground">
            Çıkış {saat(ay.t0, ay.t0)} · %{ay.s0} şarj · {aracAd(arac)}
          </p>
        </div>
      </li>
      {plan.dur.map((z, i) => (
        <DurakKarti
          key={z.x.s.id}
          z={z}
          i={i}
          m0={i ? plan.dur[i - 1].x.pos : 0}
          acik={acik === i}
          alts={alts}
          en={en}
          t0={ay.t0}
          sm={ay.sm}
          eylem={eylem}
        />
      ))}
      <li className="relative pl-10">
        <span className="absolute top-1 left-0 size-7 rounded-lg bg-foreground ring-4 ring-card" />
        <div className="py-1">
          <h3 className="font-bold">{yol.nok[yol.nok.length - 1].ad}</h3>
          <p className="text-[13px] text-muted-foreground">
            Varış {saat(plan.varis_t, ay.t0)} · ~%{Math.round(plan.varis)} şarj · sürüş {sure(plan.surusDk)}
          </p>
          <Ayak en={en} m0={son ? son.x.pos : 0} m1={yol.L} />
        </div>
      </li>
    </ol>
  )
}

function Aktar({ yol, plan, sifirla }: { yol: Yol; plan: Plan; sifirla: (() => void) | null }) {
  return (
    <div className="flex flex-wrap gap-2 pt-1 pb-2">
      <Button asChild size="lg" className="h-11 rounded-full font-bold">
        <a href={googleUrl(yol, plan)} target="_blank" rel="noopener">
          <Navigation />
          Google Haritalar'da başlat
        </a>
      </Button>
      {sifirla && (
        <Button size="lg" variant="outline" className="h-11 rounded-full" onClick={sifirla}>
          <MapPinned />
          Önerilen duraklara dön
        </Button>
      )}
    </div>
  )
}

type Oz = {
  yol: Yol
  plan: Plan | null
  en: Enerji
  arac: Arac
  ay: Ayar
  acik: number
  alts: Alt[]
  eylem: DurakEylem
  /** Kullanıcı durak eklediyse ya da çıkardıysa önerilen duraklara dönüş. */
  sifirla: (() => void) | null
  tercihAc: () => void
  yoldayim: (sarj: number) => Promise<string>
  profilBos: boolean
  agSuz: boolean
  ulasmaz: number | null
  /** Sapması beklenen grup sayısı. */
  sapBek: number
}

export function PlanPanel(p: Oz) {
  const { yol, plan, en, ay } = p
  return (
    <div className="space-y-3">
      {plan && <Ozet yol={yol} plan={plan} t0={ay.t0} />}
      {yol.alt && (
        <p className="text-[12.5px] leading-relaxed text-muted-foreground">
          Haritada {yol.alt.length} güzergâh var: başkasını seçmek için gri yola ya da üstündeki süreye dokun.
        </p>
      )}
      <p className="text-[12.5px] leading-relaxed text-muted-foreground">
        Bu yolda ortalama <b className="text-foreground">{vg(en.ort * 100)} kWh/100 km</b> · hava ≈ {sicaklik(en)} ·
        toplam tırmanış {adet(Math.round(en.yuks / 10) * 10)} m · otoyolda {ay.hz} km/s
        <Bilgi metin={hesapNotu(plan, ay, p.profilBos)} />
      </p>
      {plan?.siG != null && <SinirUyarisi si={ay.si} siG={plan.siG} tercihAc={p.tercihAc} />}
      {p.sapBek > 0 && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-xl bg-secondary px-3 py-2 text-[13px] text-muted-foreground"
        >
          <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />
          İstasyonlara gerçek sapmalar hesaplanıyor; plan birazdan güncellenecek…
        </p>
      )}
      <YukseklikProfili yol={yol} plan={plan} />
      {plan ? (
        <Duraklar yol={yol} plan={plan} en={en} arac={p.arac} ay={ay} acik={p.acik} alts={p.alts} eylem={p.eylem} />
      ) : (
        <PlanYok s0={ay.s0} ulasmaz={p.ulasmaz} agSuz={p.agSuz} tercihAc={p.tercihAc} sifirla={p.sifirla} />
      )}
      {plan && <Aktar yol={yol} plan={plan} sifirla={p.sifirla} />}
      <Yoldayim calistir={p.yoldayim} />
    </div>
  )
}
