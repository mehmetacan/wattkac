// Konuşmanın dökümü: eski sözler yazıyla, son yanıt düğmeleriyle.
import { FazYuz } from "./FazYuz"
import type { Mesaj } from "./sohbet"
import type { Hal } from "./useAsistan"
import { Yanit } from "./Yanit"

/** Soru ya da hata: Faz'ın yüzüyle. */
export const Ileti = ({ id, hata }: { id?: string; hata: string }) => (
  <div className="as-soz">
    {hata && <FazYuz />}
    <p id={id} role="alert" className="text-sm font-semibold text-warn empty:hidden">
      {hata}
    </p>
  </div>
)

const Sen = ({ m }: { m: Mesaj }) => (
  <p className="as-sen">
    <span className="sr-only">Sen: </span>
    {m.sen}
  </p>
)

function Eski({ l }: { l: Mesaj[] }) {
  if (!l.length) return null
  return (
    <ol className="as-gecmis" aria-label="Önceki konuşma">
      {l.map(m => (
        <li key={m.no}>
          <Sen m={m} />
          <p className="as-faz">{m.r?.yazi ?? m.hata}</p>
        </li>
      ))}
    </ol>
  )
}

export function Konusma({ h, kapat }: { h: Hal; kapat: () => void }) {
  const son = h.l.at(-1)
  if (!son) return null
  const r = son.r && !h.canli ? { yazi: son.r.yazi } : son.r
  return (
    <>
      <Eski l={h.l.slice(0, -1)} />
      <div className="as-son">
        <Sen m={son} />
        <Yanit r={r ?? null} soyle={h.soyle} kapat={kapat} />
        <Ileti hata={son.hata ?? ""} />
        {h.canli && son.secenek && (
          <div className="as-adim">
            {son.secenek.map(y => (
              <button key={y} type="button" disabled={h.bek} onClick={() => h.soyle(y)}>
                {y}
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  )
}
