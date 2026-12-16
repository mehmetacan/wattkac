import type { ReactNode } from "react"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import type { Ayar } from "@/motor/plan"

export function Kaydirici({ ad, deger, degis, min = 5, max = 100 }: { ad: string; deger: number; degis: (v: number) => void; min?: number; max?: number }) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-baseline justify-between gap-2"><Label className="text-[13.5px] whitespace-nowrap">{ad}</Label><span className="text-sm font-extrabold text-gold">%{deger}</span></div>
      <Slider value={[deger]} min={min} max={max} step={5} onValueChange={([v]) => degis(v)} aria-label={ad} />
    </div>
  )
}
function Secim<T extends number>({ ad, l, deger, degis, yaz }: { ad: ReactNode; l: T[]; deger: T; degis: (v: T) => void; yaz: (v: T) => string }) {
  return (
    <div className="space-y-2">
      <Label className="text-[13.5px]">{ad}</Label>
      <ToggleGroup type="single" variant="outline" value={String(deger)} onValueChange={v => v && degis(Number(v) as T)} className="w-full flex-wrap justify-start">
        {l.map(v => <ToggleGroupItem key={v} value={String(v)} className="min-w-14 flex-1 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">{yaz(v)}</ToggleGroupItem>)}
      </ToggleGroup>
    </div>
  )
}

export function Tercihler({ acik, kapat, ay, set }: { acik: boolean; kapat: () => void; ay: Ayar; set: (p: Partial<Ayar>) => void }) {
  const cift = (lo: "si" | "sa", hi: "sx" | "sm", k: "lo" | "hi", v: number) => k === "lo" ? set({ [lo]: v, ...(ay[hi] - v < 5 ? { [hi]: Math.min(100, v + 5) } : {}) }) : set({ [hi]: v, ...(v - ay[lo] < 5 ? { [lo]: Math.max(5, v - 5) } : {}) })
  return (
    <Sheet open={acik} onOpenChange={o => !o && kapat()}>
      <SheetContent side="bottom" className="mx-auto max-h-[88dvh] max-w-xl rounded-t-3xl">
        <SheetHeader className="pb-0"><SheetTitle className="text-lg font-extrabold">Tercihler</SheetTitle><SheetDescription>Değişiklik planı hemen yeniden hesaplar.</SheetDescription></SheetHeader>
        <div className="space-y-5 overflow-y-auto overscroll-contain px-4 pb-2">
          <div className="space-y-2">
            <Label htmlFor="tk" className="text-[13.5px]">Ortalama tüketim <span className="font-normal text-muted-foreground">(isteğe bağlı)</span></Label>
            <Input id="tk" inputMode="decimal" placeholder="kWh/100 km, ör. 17,5" className="h-11 rounded-xl" defaultValue={ay.tk ? String(ay.tk).replace(".", ",") : ""}
              onBlur={e => { const v = parseFloat(e.target.value.replace(",", ".")); set({ tk: v >= 8 && v <= 50 ? Math.round(v * 10) / 10 : null }) }} />
          </div>
          <Kaydirici ad="İstasyona varırken en az" deger={ay.si} degis={v => cift("si", "sx", "lo", v)} max={95} />
          <Kaydirici ad="İstasyona varırken en fazla" deger={ay.sx} degis={v => cift("si", "sx", "hi", v)} min={10} />
          <Kaydirici ad="Durakta en az şarj et" deger={ay.sa} degis={v => cift("sa", "sm", "lo", v)} max={95} />
          <Kaydirici ad="Durakta en fazla şarj et" deger={ay.sm} degis={v => cift("sa", "sm", "hi", v)} min={10} />
          <div className="flex items-center justify-between gap-4 rounded-xl bg-secondary p-3"><Label htmlFor="es" className="text-[13.5px] leading-snug">Bir durağı kurtaracaksa daha yukarı şarj et</Label><Switch id="es" checked={ay.es} onCheckedChange={es => set({ es })} /></div>
          <Secim ad="İstasyonun en düşük gücü" l={[0, 50, 100, 150]} deger={ay.guc} degis={guc => set({ guc })} yaz={v => v ? `${v} kW+` : "Hepsi"} />
          <Secim ad={<>Yoldan en fazla sapma <span className="font-normal text-muted-foreground">(gidiş-dönüş)</span></>} l={[0.5, 1, 2, 5, 10]} deger={ay.sap} degis={sap => set({ sap })} yaz={v => v < 1 ? `${v * 1000} m` : `${v} km`} />
          <Secim ad="Otoyolda hızım" l={[100, 110, 120, 130, 140]} deger={ay.hz} degis={hz => set({ hz })} yaz={v => `${v}`} />
        </div>
        <SheetFooter><Button size="lg" className="h-12 rounded-full text-[15px] font-bold" onClick={kapat}>Tamam</Button></SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
