// Medya sorgusuna abone olan kanca (ekran genişliği gibi).
import { useSyncExternalStore } from "react"

type Kayit = { abone: (f: () => void) => () => void; al: () => boolean }
const KAYIT = new Map<string, Kayit>()

function kayit(q: string): Kayit {
  const eski = KAYIT.get(q)
  if (eski) return eski
  const m = matchMedia(q)
  const k: Kayit = {
    abone: f => {
      m.addEventListener("change", f)
      return () => m.removeEventListener("change", f)
    },
    al: () => m.matches,
  }
  KAYIT.set(q, k)
  return k
}

/** Sorgu şu an eşleşiyor mu; değişince yeniden çizilir. */
export function useMedya(q: string) {
  const k = kayit(q)
  return useSyncExternalStore(k.abone, k.al)
}
