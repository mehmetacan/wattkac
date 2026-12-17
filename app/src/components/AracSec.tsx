import { useState } from "react"
import { Car, Check, ChevronsUpDown } from "lucide-react"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Button } from "@/components/ui/button"
import { AramaPenceresi, acan } from "@/components/yerli"
import type { Arac } from "@/motor/veri"
import { vg } from "@/lib/bicim"

export const aracAd = (a: Arac) => a.ad || `${a.marka} ${a.model}`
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
  return (
    <AramaPenceresi acik={acik} kapat={kapat} baslik="Aracını seç">
      <Command className="bg-card">
        <CommandInput
          placeholder="Marka ya da model ara"
          enterKeyHint="search"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
        />
        <CommandList>
          <CommandEmpty>Araç bulunamadı</CommandEmpty>
          {benim.length > 0 && (
            <CommandGroup heading="Araçlarım">
              {benim.map(a => (
                <Satir
                  key={"b" + a.id}
                  a={a}
                  deger={`araclarim ${aracAd(a)} ${a.surum} ${a.id}`}
                  secili={secili}
                  sec={sec}
                />
              ))}
            </CommandGroup>
          )}
          <CommandGroup heading={benim.length ? "Bütün araçlar" : undefined}>
            {araclar.map(a => (
              <Satir key={a.id} a={a} deger={`${aracAd(a)} ${a.surum} ${a.id}`} secili={secili} sec={sec} />
            ))}
          </CommandGroup>
        </CommandList>
      </Command>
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
  const ad = secili ? `${aracAd(secili)} · ${secili.surum}` : "Aracını seç"
  return (
    <div className="space-y-1.5">
      <Button
        variant="outline"
        aria-haspopup="dialog"
        aria-label={`Araç: ${ad}`}
        className="h-12 w-full justify-between rounded-xl bg-card px-3.5 text-[15px] font-semibold"
        onClick={acan(() => setAcik(true))}
      >
        <span className="flex min-w-0 items-center gap-2">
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

function Satir({ a, deger, secili, sec }: { a: Arac; deger: string; secili: Arac | null; sec: (a: Arac) => void }) {
  return (
    <CommandItem value={deger} onSelect={() => sec(a)}>
      <div className="min-w-0">
        <div className="truncate font-medium">{aracAd(a)}</div>
        <div className="truncate text-xs text-muted-foreground">
          {a.ad ? `${a.marka} ${a.model} · ` : ""}
          {a.surum} · {vg(a.kwh)} kWh
        </div>
      </div>
      {secili?.id === a.id && <Check className="ml-auto" aria-label="seçili" />}
    </CommandItem>
  )
}
