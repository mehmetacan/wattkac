import { useState } from "react"
import { Car, ChevronsUpDown } from "lucide-react"
import { AramaListesi, Bulunamadi, Grup, Oge } from "@/components/AramaListesi"
import { U } from "@/components/simge"
import { Button } from "@/components/ui/button"
import { AramaPenceresi, acan } from "@/components/yerli"
import type { Arac } from "@/motor/veri"
import { aracAd, aracSuz } from "@/lib/aracAra"
import { vg } from "@/lib/bicim"

const KAYNAK: Record<string, string> = {
  resmi: "üreticinin resmi sayfası",
  oed: "OpenEV Data",
  db: "dolubatarya.com (üçüncü taraf derleme, resmi sayfada doğrulanmadı)",
}

type ListeOz = {
  acik: boolean
  kapat: () => void
  araclar: Arac[]
  benim: Arac[]
  secili: Arac | null
  sec: (a: Arac) => void
}

/** Aranabilir araç listesi; profildeki araçlar üstte ayrı grupta. */
function AracListesi({ acik, kapat, araclar, benim, secili, sec }: ListeOz) {
  const [q, setQ] = useState("")
  const b = aracSuz(benim, q)
  const l = aracSuz(araclar, q)
  const satir = (a: Arac) => <Satir key={a.id} a={a} secili={secili} sec={sec} />
  return (
    <AramaPenceresi
      acik={acik}
      kapat={() => {
        kapat()
        setQ("")
      }}
      baslik="Aracını seç"
    >
      <AramaListesi q={q} setQ={setQ} yerTutucu="Marka ya da model ara">
        {b.length > 0 && <Grup baslik="Araçlarım">{b.map(satir)}</Grup>}
        {l.length > 0 && <Grup baslik={b.length ? "Bütün araçlar" : undefined}>{l.map(satir)}</Grup>}
        {!b.length && !l.length && <Bulunamadi>Araç bulunamadı</Bulunamadi>}
      </AramaListesi>
    </AramaPenceresi>
  )
}

/** Araç seçme düğmesi; altında seçili aracın batarya, tüketim ve kaynak bilgisi. */
export function AracSec({
  araclar,
  benim,
  secili,
  sec,
}: {
  araclar: Arac[]
  benim: Arac[]
  secili: Arac | null
  sec: (a: Arac) => void
}) {
  const [acik, setAcik] = useState(false)
  const ad = secili ? [aracAd(secili), secili.surum].filter(Boolean).join(" · ") : "Aracını seç"
  return (
    <div className="min-w-0 space-y-1.5">
      <Button
        variant="outline"
        aria-haspopup="dialog"
        aria-label={`Araç: ${ad}`}
        className="h-12 w-full justify-between rounded-xl bg-card px-3.5 text-[15px] font-semibold"
        onClick={acan(() => setAcik(true))}
      >
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <Car className="size-4 text-gold" aria-hidden="true" />
          <span className="truncate">{ad}</span>
        </span>
        <ChevronsUpDown className="size-4 opacity-50" aria-hidden="true" />
      </Button>
      <AracListesi
        acik={acik}
        kapat={() => setAcik(false)}
        araclar={araclar}
        benim={benim}
        secili={secili}
        sec={x => {
          sec(x)
          setAcik(false)
        }}
      />
      {secili && (
        <p className="text-[13px] leading-snug text-muted-foreground">
          {vg(secili.kwh)} kWh · ortalama {vg(secili.wh / 10)} kWh/100 km (WLTP)
          {secili.dc ? ` · DC en çok ${Math.round(secili.dc)} kW` : ""} · kaynak: {KAYNAK[secili.k || ""] || "—"}
        </p>
      )}
    </div>
  )
}

/** İkinci satır: takma adlı araçta modeli, sürümü ve (sürümde yazmıyorsa) bataryası. */
const altYazi = (a: Arac) =>
  [a.ad && `${a.marka} ${a.model}`, a.surum, !/kWh/i.test(a.surum) && `${vg(a.kwh)} kWh`].filter(Boolean).join(" · ")

function Satir({ a, secili, sec }: { a: Arac; secili: Arac | null; sec: (a: Arac) => void }) {
  return (
    <Oge sec={() => sec(a)}>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{aracAd(a)}</span>
        <span className="block truncate text-xs text-muted-foreground">{altYazi(a)}</span>
      </span>
      {secili?.id === a.id && <U id="c-tik" />}
    </Oge>
  )
}
