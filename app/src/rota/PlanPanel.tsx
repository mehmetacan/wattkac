// Plan paneli: özet, yol bilgisi, yükseklik profili, duraklar ve Google Haritalar'a aktarma.
import { Fragment, useId, useState, type ReactNode } from "react"
import { Button, ButtonLink } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { IC, U } from "@/components/simge"
import { acan } from "@/components/yerli"
import { aracAd } from "@/lib/aracAra"
import { adet, saat, sure, tl, vg } from "@/lib/bicim"
import { yerAdlari, yerMaskesi } from "@/lib/cevre"
import type { Kosul } from "@/lib/rotaIstegi"
import { MOLA, molaDisi, type Ayar, type Alt, type Enerji, type Plan, type Yol } from "@/motor/plan"
import type { Kosulsuz } from "./usePlan"
import type { Arac } from "@/motor/veri"
import { Ayak, DurakKarti, type DurakEylem } from "./DurakKarti"
import { Kosullar, type KosulOz } from "./Kosullar"
import { googleUrl } from "./metin"
import { TakipKarti, type TakipOz } from "./TakipKarti"
import { Ugraklar } from "./Ugraklar"
import { YukseklikProfili } from "./YukseklikProfili"

function sicaklik(en: Enerji) {
  const a = Math.round(en.sicMin)
  const b = Math.round(en.sicMax)
  return a === b ? `${a} °C` : `${a}–${b} °C`
}

/** Yolun koşulları, hesabın nasıl yapıldığı ve planın uyarıları. */
function hesapNotu(plan: Plan | null, en: Enerji, ay: Ayar, profilBos: boolean) {
  const ilk = plan?.dur[0]
  const dusuk =
    ilk && ilk.var < ay.si
      ? `Başlangıç şarjın düşük: ilk durağa yaklaşık %${Math.max(0, Math.round(ilk.var))} şarjla varırsın. `
      : ""
  const avm = plan?.avmCikan ? `${plan.avmCikan} AVM istasyonu kapalı saatte olduğu için plana alınmadı. ` : ""
  const tuketim = ay.tk ? `bildiğin ortalama (${vg(ay.tk)} kWh/100 km)` : "aracın WLTP değeri"
  const fiyat = profilBos
    ? "herkese açık ağ indirimleriyle; kartını ve uygulamalarını Profilim'de seçersen onların kampanyaları da katılır"
    : "profilindeki kart ve uygulamaların kampanyalarıyla"
  const yol = `Hava ${sicaklik(en)}, toplam tırmanış ${adet(Math.round(en.yuks / 10) * 10)} m, hız otoyolda ${ay.hz}, duble yolda ${Math.min(ay.hz - 10, 100)} km/s.`
  return `${dusuk}${avm}${yol} Tüketim: ${tuketim}; hıza, eğime (SRTM / Mapzen Terrain Tiles) ve sıcaklığa göre düzeltildi. Trafik, rüzgâr ve yük hesaba katılmaz. Fiyatlar ${fiyat}. Yaklaşık hesaptır; yola çıkmadan istasyonların çalıştığını kontrol et.`
}

/** Ortalama tüketim; ayrıntısı (i) ile altında açılır (dokunmatikte de çalışır). */
function Tuketim({ ort, metin }: { ort: number; metin: string }) {
  const [acik, setAcik] = useState(false)
  const id = useId()
  return (
    <div className="text-[13px] text-muted-foreground">
      <p className="flex items-center gap-1">
        Ortalama <b className="text-foreground">{vg(ort * 100)} kWh/100 km</b>
        <button
          type="button"
          className="wk-ikon size-8"
          aria-label="Hesap hakkında bilgi"
          aria-expanded={acik}
          aria-controls={id}
          onClick={() => setAcik(!acik)}
        >
          {IC.bilgi}
        </button>
      </p>
      <p id={id} hidden={!acik} className="rounded-xl bg-secondary p-2.5 text-xs leading-relaxed">
        {metin}
      </p>
    </div>
  )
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
        <Card key={t} className="gap-0 rounded-2xl bg-secondary px-1.5 py-[7px] text-center shadow-none ring-0">
          <b className="text-sm leading-tight font-extrabold whitespace-nowrap">{b}</b>
          <span className="text-xs leading-tight text-muted-foreground">{t}</span>
        </Card>
      ))}
    </div>
  )
}

function Uyari({ children, tercihAc }: { children: ReactNode; tercihAc: () => void }) {
  return (
    <div className="flex gap-2 rounded-xl bg-warn-soft p-3 text-[13px] leading-snug text-warn">
      <U id="c-uyari" className="mt-0.5 size-4 shrink-0" />
      <span>
        {children}{" "}
        <button type="button" className="font-bold underline" onClick={acan(tercihAc)}>
          Tercihleri aç
        </button>
      </span>
    </div>
  )
}

function SinirUyarisi({ si, siG, tercihAc }: { si: number; siG: number; tercihAc: () => void }) {
  return (
    <Uyari tercihAc={tercihAc}>
      Plan çıksın diye istasyonlara en az %{si} yerine <b>%{siG}</b> şarjla varılıyor.
    </Uyari>
  )
}

function DusukBaslangic({ plan, si, tercihAc }: { plan: Plan | null; si: number; tercihAc: () => void }) {
  const ilk = plan?.dur[0]
  if (!plan || plan.siG != null || !ilk || ilk.var >= si) return null
  return (
    <Uyari tercihAc={tercihAc}>
      Başlangıç şarjın düşük: ilk durağa yaklaşık <b>%{Math.max(0, Math.round(ilk.var))}</b> şarjla varırsın. Yola
      çıkmadan biraz şarj etmen daha güvenli olur.
    </Uyari>
  )
}

const Not = ({ children }: { children: ReactNode }) => (
  <p role="status" className="rounded-xl bg-secondary px-3 py-2 text-[13px] leading-snug text-muted-foreground">
    {children}
  </p>
)

/** Yolda bir kez istenen yere şarjın dolmasına uygun olmayan dolulukla varılıyorsa söylenir. */
function MolaNotu({ plan, kosul }: { plan: Plan | null; kosul: Kosul }) {
  const z = plan && molaDisi(plan.dur, kosul)
  if (!z) return null
  const yer = yerAdlari(yerMaskesi(z.x.s, kosul.zincir) & kosul.bir, kosul.zincir).map(([, ad]) => ad)
  return (
    <Not>
      Bu yolda {yer.join(", ")} durağına %{MOLA[0]}–{MOLA[1]} şarjla denk gelinmiyor; %{Math.round(z.var)} ile
      varıyorsun.
    </Not>
  )
}

/** Durak koşullarına uyan plan çıkmadı: gösterilen plan koşulsuz. */
function KosulUyarisi({ tercihAc, kosul }: { tercihAc: () => void; kosul: Kosul }) {
  const [ilk] = yerAdlari(kosul.bir | kosul.her, kosul.zincir)
  return (
    <div role="status">
      <Uyari tercihAc={tercihAc}>
        <b>İstediğin yer koşuluna uyan plan bulunamadı;</b> bu plan koşulsuz. Yoldan sapma sınırını büyütürsen ya da
        istasyonun en düşük gücünü azaltırsan bulunabilir.
        {ilk &&
          ` Faz'a “${ilk[1]} olan yerde durmak istiyorum” de: öbür güzergâhlara ve 10 km'ye kadar sapmaya da bakar.`}
      </Uyari>
    </div>
  )
}

/** Uyan istasyonlar yolda var ama oraya AVM kapalıyken varılıyor: çözüm çıkış saatidir. */
function AvmUyarisi({ kosul }: { kosul: Kosul }) {
  const adlar = yerAdlari(kosul.bir | kosul.her, kosul.zincir).map(([, ad]) => ad)
  return (
    <Not>
      <b>{adlar.join(", ") || "İstediğin yer"} plana alınamadı:</b> uygun istasyonlar AVM'de ve oraya AVM kapalıyken
      varıyorsun. Üstteki “Düzenle” ile çıkış saatini değiştirirsen eklenebilir.
    </Not>
  )
}

type YokOz = {
  s0: number
  ulasmaz: number | null
  agSuz: boolean
  tercihAc: () => void
  sifirla: (() => void) | null
}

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
        <Button variant="outline" onClick={acan(tercihAc)}>
          Tercihleri aç
        </Button>
        {sifirla && (
          <Button variant="ghost" onClick={sifirla}>
            <U id="c-sifir" />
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
  kosul: Kosul
  /** Takipte geride kalan durak sayısı. */
  gecilen: number
}

/** Başlangıç, şarj durakları ve varış, yol sırasıyla. */
function Duraklar({ yol, plan, en, arac, ay, acik, alts, eylem, kosul, gecilen }: DuraklarOz) {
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
        <Fragment key={z.x.s.id}>
          <Ugraklar yol={yol} en={en} t0={ay.t0} onceki={plan.dur[i - 1]} sonraki={z} />
          <DurakKarti
            z={z}
            i={i}
            m0={i ? plan.dur[i - 1].x.pos : 0}
            acik={acik === i}
            alts={alts}
            en={en}
            t0={ay.t0}
            sm={ay.sm}
            eylem={eylem}
            istenen={kosul.zincir ?? []}
            gecildi={i < gecilen}
          />
        </Fragment>
      ))}
      <Ugraklar yol={yol} en={en} t0={ay.t0} onceki={son} />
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

/** Özetin hemen altında: durak listesi kaydırılmadan, panel küçükken de görünür (26 Aralık 2026, kullanıcı isteği). */
const Baslat = ({ yol, plan, takip }: { yol: Yol; plan: Plan; takip: PlanTakip }) => (
  <div className="flex gap-2">
    <ButtonLink
      size="lg"
      className="h-11 min-w-0 flex-1 px-2 text-[15px]"
      href={googleUrl(yol, plan)}
      target="_blank"
      rel="noopener"
    >
      <U id="c-git" />
      Google Haritalar'da başlat
    </ButtonLink>
    <Button size="lg" variant="outline" className="h-11 px-3 text-[15px]" onClick={() => takip.sec(!takip.acik)}>
      {!takip.acik && <U id="c-konumum" />}
      {takip.acik ? "Takibi bitir" : "Takip et"}
    </Button>
  </div>
)

export type PlanTakip = TakipOz & { acik: boolean; sec: (a: boolean) => void }

/** Planın özeti; yol takip edilirken onun yerine sıradaki durak. */
function Bas({ yol, plan, t0, takip }: { yol: Yol; plan: Plan; t0: number; takip: PlanTakip }) {
  return (
    <>
      {takip.acik ? <TakipKarti {...{ yol, plan, t0 }} {...takip} /> : <Ozet yol={yol} plan={plan} t0={t0} />}
      <Baslat yol={yol} plan={plan} takip={takip} />
    </>
  )
}

const gecilenSay = ({ hal, konum }: PlanTakip, plan: Plan) =>
  hal && konum && !konum.disari ? (hal.siradaki?.i ?? plan.dur.length) : 0

type Oz = KosulOz & {
  /** Asistanın notu. */
  not: ReactNode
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
  profilBos: boolean
  agSuz: boolean
  ulasmaz: number | null
  /** Durak koşullarıyla plan çıkmadı, koşulsuz plan gösteriliyor. */
  kosulsuz: Kosulsuz
  /** Sapması beklenen grup sayısı. */
  sapBek: number
  takip: PlanTakip
}

/** Gerçek sapmalar gelince: karşılanamayan koşullar. */
const KosulNotlari = ({ plan, kosul, kosulsuz, tercihAc }: Oz) => (
  <>
    {kosulsuz === "yok" && <KosulUyarisi tercihAc={tercihAc} kosul={kosul} />}
    {kosulsuz === "avm" && <AvmUyarisi kosul={kosul} />}
    {plan?.saatsiz && <Not>Mola istediğin saate denk getirilemedi.</Not>}
    <MolaNotu plan={plan} kosul={kosul} />
  </>
)

export function PlanPanel(p: Oz) {
  const { yol, plan, en, ay } = p
  return (
    <div className="space-y-3">
      <div data-bas className="space-y-3">
        {p.not}
        {plan && <Bas yol={yol} plan={plan} t0={ay.t0} takip={p.takip} />}
      </div>
      <Kosullar kosul={p.kosul} kosulSec={p.kosulSec} />
      {!p.sapBek && <KosulNotlari {...p} />}
      <Tuketim ort={en.ort} metin={hesapNotu(plan, en, ay, p.profilBos)} />
      {plan?.siG != null && <SinirUyarisi si={ay.si} siG={plan.siG} tercihAc={p.tercihAc} />}
      <DusukBaslangic plan={plan} si={ay.si} tercihAc={p.tercihAc} />
      {p.sapBek > 0 && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-xl bg-secondary px-3 py-2 text-[13px] text-muted-foreground"
        >
          <U id="c-bekle" className="size-4 shrink-0 animate-spin" />
          Gerçek sapmalar hesaplanıyor…
        </p>
      )}
      <YukseklikProfili yol={yol} plan={plan} />
      {plan ? (
        <Duraklar {...p} plan={plan} gecilen={gecilenSay(p.takip, plan)} />
      ) : (
        <PlanYok s0={ay.s0} ulasmaz={p.ulasmaz} agSuz={p.agSuz} tercihAc={p.tercihAc} sifirla={p.sifirla} />
      )}
      {plan && p.sifirla && (
        <Button size="lg" variant="outline" className="mb-2 h-11" onClick={p.sifirla}>
          <U id="c-onerilen" />
          Önerilen duraklara dön
        </Button>
      )}
    </div>
  )
}
