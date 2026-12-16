import { useState } from "react"
import { Car, Check, ChevronsUpDown } from "lucide-react"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Button } from "@/components/ui/button"
import type { Arac } from "@/motor/veri"
import { vg } from "@/lib/bicim"

export const aracAd = (a: Arac) => `${a.marka} ${a.model}`
const KAYNAK: Record<string, string> = { resmi: "üreticinin resmi sayfası", oed: "OpenEV Data", db: "dolubatarya.com (üçüncü taraf derleme)" }

export function AracSec({ araclar, secili, sec }: { araclar: Arac[]; secili: Arac | null; sec: (a: Arac) => void }) {
  const [acik, setAcik] = useState(false)
  return (
    <div className="space-y-1.5">
      <Popover open={acik} onOpenChange={setAcik}>
        <PopoverTrigger asChild>
          <Button variant="outline" role="combobox" className="h-12 w-full justify-between rounded-xl bg-card px-3.5 text-[15px] font-semibold">
            <span className="flex min-w-0 items-center gap-2"><Car className="size-4 text-gold" /><span className="truncate">{secili ? `${aracAd(secili)} · ${secili.surum}` : "Aracını seç"}</span></span>
            <ChevronsUpDown className="size-4 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[--radix-popover-trigger-width] min-w-[300px] p-0" align="start">
          <Command>
            <CommandInput placeholder="Marka ya da model ara" />
            <CommandList className="max-h-72">
              <CommandEmpty>Araç bulunamadı</CommandEmpty>
              <CommandGroup>
                {araclar.map(a => (
                  <CommandItem key={a.id} value={`${aracAd(a)} ${a.surum}`} onSelect={() => { sec(a); setAcik(false) }}>
                    <div className="min-w-0"><div className="truncate font-medium">{aracAd(a)}</div><div className="truncate text-xs text-muted-foreground">{a.surum} · {vg(a.kwh)} kWh</div></div>
                    {secili?.id === a.id && <Check className="ml-auto" />}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {secili && <p className="text-[13px] leading-snug text-muted-foreground">{vg(secili.kwh)} kWh · ortalama {vg(secili.wh / 10)} kWh/100 km (WLTP){secili.dc ? ` · DC en çok ${Math.round(secili.dc)} kW` : ""} · kaynak: {KAYNAK[secili.k || ""] || "—"}</p>}
    </div>
  )
}
