// Rota formu: başlangıç, ara duraklar, varış, çıkış zamanı, araç ve şarj tercihleri.
import { useId } from "react"
import { Loader2, Plus } from "lucide-react"
import { AgSecimi, type AgOzet } from "@/components/AgSecimi"
import { AracSec } from "@/components/AracSec"
import { YerSec } from "@/components/YerSec"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Aralik } from "@/components/yerli"
import type { Ayar } from "@/motor/plan"
import type { Arac, Veri, Yer } from "@/motor/veri"
import { yerelZaman } from "./ayar"
import { Kosullar, type KosulOz } from "./Kosullar"
import { ARA_EN_COK, type useAraDuraklar } from "./useAraDuraklar"

export type Guzergah = {
  a: Yer | null
  b: Yer | null
  /** İzin önceden verildiyse bulunulan yer (başlangıç boşsa başlangıç sayılır). */
  ben: Yer | null
  setA: (y: Yer | null) => void
  setB: (y: Yer | null) => void
  ara: ReturnType<typeof useAraDuraklar>
}

/** Ara durağın araması: önceki ve sonraki noktalar arasındaki koridorda (kendisi hariç). */
function koridor(g: Guzergah, haric: number) {
  const l = [g.a ?? g.ben, ...g.ara.l.filter((_, i) => i !== haric).map(o => o.y), g.b]
    .filter((y): y is Yer => !!y)
    .map(y => [y.lat, y.lon] as [number, number])
  return l.length > 1 ? l : null
}

function Noktalar({ g, yerler }: { g: Guzergah; yerler: Yer[] }) {
  return (
    <fieldset className="relative min-w-0 space-y-2">
      <legend className="sr-only">Güzergâh</legend>
      <YerSec nokta="bas" deger={g.a} yerler={yerler} yerTutucu="Konumum" konumum ref={g.ben} sec={g.setA} />
      {g.ara.l.map((o, i) => (
        <YerSec
          key={o.k}
          ilkAcik={o.k === g.ara.yeni}
          nokta="ara"
          deger={o.y}
          yerler={yerler}
          yerTutucu="Ara durak"
          koridor={koridor(g, i)}
          sec={y => g.ara.sec(i, y)}
          temizle={() => g.ara.sil(i)}
        />
      ))}
      <YerSec nokta="son" deger={g.b} yerler={yerler} yerTutucu="Nereye?" ref={g.a ?? g.ben} sec={g.setB} />
    </fieldset>
  )
}

function CikisZamani({ t0, degis }: { t0: number; degis: (t: number) => void }) {
  const id = useId()
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        Yola çıkış
      </label>
      <Input
        id={id}
        name="cikis"
        type="datetime-local"
        className="h-11 rounded-xl"
        value={yerelZaman(t0)}
        onChange={e => {
          const t = new Date(e.target.value).getTime()
          if (t) degis(t)
        }}
      />
    </div>
  )
}

type KartOz = KosulOz & {
  veri: Veri | null
  g: Guzergah
  arac: Arac | null
  benim: Arac[]
  aracSec: (a: Arac) => void
  ay: Ayar
  set: (p: Partial<Ayar>) => void
  agOzet: AgOzet
}

function FormKarti({ veri, g, arac, benim, aracSec, ay, set, agOzet, ...kosul }: KartOz) {
  return (
    <Card className="gap-3 rounded-3xl p-4">
      <Noktalar g={g} yerler={veri?.yerler ?? []} />
      {g.ara.l.length < ARA_EN_COK && (
        <Button variant="ghost" size="sm" className="w-fit rounded-full text-gold" onClick={g.ara.ekle}>
          <Plus aria-hidden="true" />
          Ara durak ekle
        </Button>
      )}
      <Kosullar {...kosul} />
      <CikisZamani t0={ay.t0} degis={t0 => set({ t0 })} />
      <div className="grid gap-1">
        <span aria-hidden="true" className="text-xs font-medium text-muted-foreground">
          Araç
        </span>
        <AracSec araclar={veri?.araclar ?? []} benim={benim} secili={arac} sec={aracSec} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Aralik ad="Başlangıçta şarjım" deger={ay.s0} degis={v => set({ s0: v })} />
        <Aralik ad="Varışta en az" deger={ay.sv} degis={v => set({ sv: v })} min={5} max={60} />
      </div>
      {!agOzet.bos && <AgSecimi ay={ay} set={set} ozet={agOzet} />}
    </Card>
  )
}

function dugmeYazisi(yukleniyor: boolean, hesapliyor: boolean) {
  if (yukleniyor) return "Veri yükleniyor…"
  return hesapliyor ? "Hesaplanıyor…" : "Planla"
}

type Oz = KartOz & { hata: string; mesaj: string; yuk: boolean; gizli: boolean; planla: (e: React.FormEvent) => void }

export function RotaFormu({ hata, mesaj, yuk, gizli, planla, ...kart }: Oz) {
  const mesajId = useId()
  const yukleniyor = !kart.veri && !hata
  return (
    <main
      className="mx-auto flex min-h-0 w-full max-w-lg flex-1 flex-col p-4 pb-[calc(72px+var(--alt-bosluk))] md:pb-4"
      hidden={gizli}
    >
      <form className="flex min-h-0 flex-1 flex-col gap-3" onSubmit={planla} aria-labelledby="rota-baslik" noValidate>
        <h1 id="rota-baslik" className="sr-only">
          Rota planla
        </h1>
        {/* Kart ekrana sığmazsa yalnızca kart kendi içinde kayar; sayfa ve Planla düğmesi yerinde kalır */}
        {hata ? (
          <p role="alert" className="rounded-2xl bg-warn-soft p-4 text-sm font-semibold text-warn">
            {hata}
          </p>
        ) : (
          <div className="-mx-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-1">
            <FormKarti {...kart} />
          </div>
        )}
        <p
          id={mesajId}
          role="alert"
          aria-live="assertive"
          className="min-h-5 text-center text-sm font-semibold text-warn"
        >
          {mesaj}
        </p>
        <Button
          type="submit"
          size="lg"
          aria-describedby={mesajId}
          className="h-13 shrink-0 rounded-full text-base font-extrabold shadow-sm"
          disabled={!kart.veri || yuk}
        >
          {(yuk || yukleniyor) && <Loader2 className="animate-spin" aria-hidden="true" />}
          {dugmeYazisi(yukleniyor, yuk)}
        </Button>
      </form>
    </main>
  )
}
