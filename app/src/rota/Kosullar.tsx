// Asistanla istenen durak koşulları ("her durakta restoran", "yolda Köfteci Yusuf"): dokununca kaldırılır.
import { IC } from "@/components/simge"
import { Button } from "@/components/ui/button"
import { CEVRE } from "@/lib/cevre"
import type { Kosul } from "@/lib/rotaIstegi"

export type KosulOz = { kosul: Kosul; kosulSec: (k: Kosul) => void }

const GRUP: [keyof Kosul, string][] = [
  ["her", "Her durakta"],
  ["bir", "Yolda bir kez"],
]

export function Kosullar({ kosul, kosulSec }: KosulOz) {
  const l = GRUP.flatMap(([k, on]) =>
    CEVRE.filter(([bit]) => kosul[k] & bit).map(([bit, , ad]) => ({ k, bit, ad: `${on}: ${ad}` })),
  )
  if (!l.length) return null
  return (
    <ul aria-label="Durak koşulları" className="flex flex-wrap gap-2">
      {l.map(({ k, bit, ad }) => (
        <li key={ad}>
          <Button
            variant="secondary"
            className="h-11 rounded-full px-4 text-[13px] font-semibold"
            aria-label={`${ad}. Koşulu kaldır`}
            onClick={() => kosulSec({ ...kosul, [k]: kosul[k] & ~bit })}
          >
            {ad}
            {IC.x}
          </Button>
        </li>
      ))}
    </ul>
  )
}
