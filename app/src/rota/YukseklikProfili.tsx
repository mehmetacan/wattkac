// Yolun yükseklik profili ve durakların yeri (SVG).
import { adet } from "@/lib/bicim"
import type { Plan, Yol } from "@/motor/plan"

const W = 600
const H = 84
/** Çizgi en çok bu kadar noktayla çizilir. */
const EN_COK_NOKTA = 300

function cizim(yol: Yol) {
  const pr = yol.pr
  const hmax = Math.max(100, ...pr.h)
  const hmin = Math.min(...pr.h)
  const ust = hmax + (hmax - hmin) * 0.1
  const x = (m: number) => ((m / yol.L) * W).toFixed(1)
  const y = (h: number) => (H - 14 - ((h - hmin) / (ust - hmin || 1)) * (H - 22)).toFixed(1)
  const adim = Math.max(1, Math.floor(pr.pos.length / EN_COK_NOKTA))
  const nk: string[] = []
  for (let k = 0; k < pr.pos.length; k += adim) nk.push(`${x(pr.pos[k])},${y(pr.h[k])}`)
  nk.push(`${x(yol.L)},${y(pr.h[pr.h.length - 1])}`)
  return { x, nk, hmin, hmax }
}

export function YukseklikProfili({ yol, plan }: { yol: Yol; plan: Plan | null }) {
  if (!yol.pr.yk) return null
  const { x, nk, hmin, hmax } = cizim(yol)
  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="block h-20 w-full"
        role="img"
        aria-label="Yükseklik profili"
      >
        <path d={`M0,${H - 14} L${nk.join(" L")} L${W},${H - 14} Z`} fill="var(--gold-soft)" />
        <polyline
          points={nk.join(" ")}
          fill="none"
          stroke="var(--fill-strong)"
          strokeWidth={1.6}
          vectorEffect="non-scaling-stroke"
        />
        {plan?.dur.map((z, i) => (
          <g key={z.x.s.id}>
            <line
              x1={x(z.x.pos)}
              x2={x(z.x.pos)}
              y1={4}
              y2={H - 14}
              stroke="var(--gold)"
              strokeWidth={1.4}
              strokeDasharray="3 3"
              vectorEffect="non-scaling-stroke"
            />
            <text
              x={x(z.x.pos)}
              y={H - 2}
              textAnchor="middle"
              className="fill-muted-foreground text-[10px] font-semibold"
            >
              {i + 1}
            </text>
          </g>
        ))}
      </svg>
      <div className="mt-0.5 flex justify-between text-xs text-muted-foreground">
        <span>Yükseklik: en düşük {adet(hmin)} m</span>
        <span>en yüksek {adet(hmax)} m</span>
      </div>
    </div>
  )
}
