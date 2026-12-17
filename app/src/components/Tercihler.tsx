import { useId } from "react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { AltPencere, Anahtar, Aralik, SecimGrubu } from "@/components/yerli"
import type { Ayar } from "@/motor/plan"
import { AgSecimi } from "@/components/AgSecimi"
import type { AgOzet } from "@/components/AgSecimi"

export function Tercihler({
  acik,
  kapat,
  ay,
  set,
  agOzet,
}: {
  acik: boolean
  kapat: () => void
  ay: Ayar
  set: (p: Partial<Ayar>) => void
  agOzet: AgOzet
}) {
  const tkId = useId(),
    tkIp = useId()
  // Alt/üst sınır çiftleri arasında en az 5 puan kalır
  const cift = (lo: "si" | "sa", hi: "sx" | "sm", k: "lo" | "hi", v: number) =>
    k === "lo"
      ? set({
          [lo]: v,
          ...(ay[hi] - v < 5 ? { [hi]: Math.min(100, v + 5) } : {}),
        })
      : set({
          [hi]: v,
          ...(v - ay[lo] < 5 ? { [lo]: Math.max(5, v - 5) } : {}),
        })
  return (
    <AltPencere
      acik={acik}
      kapat={kapat}
      baslik="Tercihler"
      aciklama="Değişiklik planı hemen yeniden hesaplar."
      alt={
        <Button size="lg" className="h-12 w-full rounded-full text-[15px] font-bold" onClick={kapat}>
          Tamam
        </Button>
      }
    >
      <div className="space-y-5">
        <div className="space-y-1.5">
          <label htmlFor={tkId} className="text-[13.5px] font-medium">
            Ortalama tüketim <span className="font-normal text-muted-foreground">(isteğe bağlı)</span>
          </label>
          <Input
            id={tkId}
            name="tuketim"
            inputMode="decimal"
            enterKeyHint="done"
            autoComplete="off"
            aria-describedby={tkIp}
            placeholder="ör. 17,5"
            className="h-11 rounded-xl"
            defaultValue={ay.tk ? String(ay.tk).replace(".", ",") : ""}
            onBlur={e => {
              const v = parseFloat(e.target.value.replace(",", "."))
              set({ tk: v >= 8 && v <= 50 ? Math.round(v * 10) / 10 : null })
            }}
          />
          <p id={tkIp} className="text-xs text-muted-foreground">
            kWh/100 km. Boş bırakırsan aracın WLTP değeri yola, hıza ve havaya göre düzeltilir.
          </p>
        </div>
        <Aralik ad="İstasyona varırken en az" deger={ay.si} degis={v => cift("si", "sx", "lo", v)} max={95} />
        <Aralik ad="İstasyona varırken en fazla" deger={ay.sx} degis={v => cift("si", "sx", "hi", v)} min={10} />
        <Aralik ad="Durakta en az şarj et" deger={ay.sa} degis={v => cift("sa", "sm", "lo", v)} max={95} />
        <Aralik ad="Durakta en fazla şarj et" deger={ay.sm} degis={v => cift("sa", "sm", "hi", v)} min={10} />
        <Anahtar ad="Bir durağı kurtaracaksa daha yukarı şarj et" deger={ay.es} degis={es => set({ es })} />
        <AgSecimi ay={ay} set={set} ozet={agOzet} />
        <SecimGrubu
          ad="İstasyonun en düşük gücü"
          l={[0, 50, 100, 150]}
          deger={ay.guc}
          degis={guc => set({ guc })}
          yaz={v => (v ? `${v} kW+` : "Hepsi")}
        />
        <SecimGrubu
          ad={
            <>
              Yoldan en fazla sapma <span className="font-normal text-muted-foreground">(gidiş-dönüş)</span>
            </>
          }
          l={[0.5, 1, 2, 5, 10]}
          deger={ay.sap}
          degis={sap => set({ sap })}
          yaz={v => (v < 1 ? `${v * 1000} m` : `${v} km`)}
        />
        <SecimGrubu
          ad="Otoyolda hızım (km/s)"
          l={[100, 110, 120, 130, 140]}
          deger={ay.hz}
          degis={hz => set({ hz })}
          yaz={v => `${v}`}
        />
      </div>
    </AltPencere>
  )
}
