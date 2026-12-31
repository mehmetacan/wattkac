// Plan ekranının üst satırı: forma dönüş, plan türü, tercihler, "Yoldayım" ve Faz.
import { U } from "@/components/simge"
import { Button } from "@/components/ui/button"
import { SecimGrubu, acan } from "@/components/yerli"
import type { PlanHali } from "@/lib/planHali"
import type { Tur } from "@/motor/plan"
import { PlanAsistan } from "./PlanAsistan"
import { Yoldayim } from "./Yoldayim"

const TURLER: Tur[] = ["ucuz", "hizli"]
const turYazisi = (t: Tur) => (t === "ucuz" ? "En ucuz" : "En hızlı")

export function PlanUst({
  kapat,
  tur,
  turSec,
  tercihAc,
  yoldayim,
  hal,
}: {
  kapat: () => void
  tur: Tur
  turSec: (t: Tur) => void
  tercihAc: () => void
  yoldayim: (sarj: number) => Promise<string>
  hal: PlanHali | null
}) {
  return (
    <>
      <Button variant="outline" className="h-10" onClick={kapat}>
        <U id="c-duzenle" />
        Düzenle
      </Button>
      <SecimGrubu
        ad="Plan türü"
        gizliBaslik
        className="flex-1 md:flex-none"
        l={TURLER}
        deger={tur}
        degis={turSec}
        yaz={turYazisi}
        hap
      />
      <Button
        variant="outline"
        size="icon"
        className="size-10 shrink-0"
        aria-label="Tercihler"
        aria-haspopup="dialog"
        onClick={acan(tercihAc)}
      >
        <U id="c-ayar" />
      </Button>
      <Yoldayim calistir={yoldayim} />
      {hal && <PlanAsistan hal={hal} />}
    </>
  )
}
