// Asistanla istenen durak koşulları ("her durakta restoran", "yolda Köfteci Yusuf"): dokununca kaldırılır.
import { IC } from "@/components/simge"
import { Button } from "@/components/ui/button"
import { CEVRE } from "@/lib/cevre"
import type { Kosul } from "@/lib/rotaIstegi"

export type KosulOz = { kosul: Kosul; kosulSec: (k: Kosul) => void }

const GRUP = [
  ["her", "Her durakta"],
  ["bir", "Yolda bir kez"],
] as const

const saatYaz = (dk: number) => `${Math.floor(dk / 60)}.${String(dk % 60).padStart(2, "0")}`

/** Koşullar: yazısı ve kaldırılınca kalanlar. */
function satirlar(kosul: Kosul) {
  const { yer, saat } = kosul
  const l = GRUP.flatMap(([k, on]) =>
    CEVRE.filter(([bit]) => kosul[k] & bit).map(([bit, , ad]) => ({
      ad: `${yer ? "Bu molada" : on}: ${ad}`,
      kalan: { ...kosul, [k]: kosul[k] & ~bit },
    })),
  )
  if (yer) l.unshift({ ad: `Şarj molası: ${yer.ad}`, kalan: { ...kosul, yer: undefined } })
  if (saat !== undefined) l.push({ ad: `Mola: ${saatYaz(saat)} civarı`, kalan: { ...kosul, saat: undefined } })
  return l
}

export function Kosullar({ kosul, kosulSec }: KosulOz) {
  const l = satirlar(kosul)
  if (!l.length) return null
  return (
    <ul aria-label="Durak koşulları" className="flex flex-wrap gap-2">
      {l.map(({ ad, kalan }) => (
        <li key={ad}>
          <Button
            variant="secondary"
            className="h-11 rounded-full px-4 text-[13px] font-semibold"
            aria-label={`${ad}. Koşulu kaldır`}
            onClick={() => kosulSec(kalan)}
          >
            {ad}
            {IC.x}
          </Button>
        </li>
      ))}
    </ul>
  )
}
