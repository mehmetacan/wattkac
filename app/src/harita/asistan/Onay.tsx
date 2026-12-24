// Söylenen ada birden çok yer uyuyorsa hangisine gidileceği sorulur; dokununca yola çıkılır.
import type { Taslak } from "./taslak"
import { yolaCik } from "./yolculuk"

type Oz = { t: Taslak; bitir: () => void }

export const Onay = ({ t, bitir }: Oz) => (
  <ul aria-label="Nereye?" className="grid gap-2 pb-3">
    {t.varislar.map(y => (
      <li key={`${y.lat},${y.lon}`}>
        <button
          type="button"
          className="as-secenek"
          onClick={() => {
            bitir()
            yolaCik(t, y)
          }}
        >
          {y.ad}
          {y.alt && `, ${y.alt}`}
        </button>
      </li>
    ))}
  </ul>
)
