import { useState } from "react"
import { AramaListesi, Bulunamadi, Grup, Oge } from "@/components/AramaListesi"
import { AracResmi } from "@/components/AracResmi"
import { U } from "@/components/simge"
import { Button } from "@/components/ui/button"
import { AramaPenceresi, acan } from "@/components/yerli"
import type { Arac } from "@/motor/veri"
import { aracAd, aracSuz } from "@/lib/aracAra"
import { vg } from "@/lib/bicim"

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

/** Araç seçme düğmesi (batarya, tüketim ve kaynak bilgisi profildeki araç formunda). */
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
    <div className="min-w-0">
      <Button
        variant="outline"
        aria-haspopup="dialog"
        aria-label={`Araç: ${ad}`}
        className={
          secili
            ? "h-auto w-full justify-between rounded-2xl px-3 py-2.5 text-left"
            : "h-12 w-full justify-between px-3.5 text-[15px]"
        }
        onClick={acan(() => setAcik(true))}
      >
        {secili ? (
          <span className="flex min-w-0 flex-1 items-center gap-3">
            <AracResmi
              arac={secili}
              className="h-14 w-24 shrink-0 object-contain drop-shadow-[0_4px_6px_rgba(33,30,25,0.12)]"
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-bold text-foreground">{aracAd(secili)}</span>
              <span className="block truncate text-xs font-normal text-muted-foreground">{altYazi(secili)}</span>
            </span>
          </span>
        ) : (
          <span className="flex min-w-0 flex-1 items-center gap-2">
            <U id="c-arac" className="size-4 text-gold" />
            <span className="truncate">{ad}</span>
          </span>
        )}
        <U id="c-ac" className="size-4 shrink-0 opacity-50" />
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
    </div>
  )
}

/** İkinci satır: takma adlı araçta modeli, sürümü ve (sürümde yazmıyorsa) bataryası. */
const altYazi = (a: Arac) =>
  [a.ad && `${a.marka} ${a.model}`, a.surum, !/kWh/i.test(a.surum) && `${vg(a.kwh)} kWh`].filter(Boolean).join(" · ")

function Satir({ a, secili, sec }: { a: Arac; secili: Arac | null; sec: (a: Arac) => void }) {
  return (
    <Oge sec={() => sec(a)}>
      <AracResmi arac={a} className="h-9 w-14 shrink-0 object-contain" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{aracAd(a)}</span>
        <span className="block truncate text-xs text-muted-foreground">{altYazi(a)}</span>
      </span>
      {secili?.id === a.id && <U id="c-tik" />}
    </Oge>
  )
}
