// Profil değişikliğinin duyurulması: Profilim'deki seçim, giriş ya da hesaptan gelen profil.
import { useSyncExternalStore } from "react"

let surum = 0
const dinleyen = new Set<() => void>()
/** Profil değişince çağrılır; dönen işlev dinlemeyi bırakır. */
export const profilDinle = (f: () => void) => {
  dinleyen.add(f)
  return () => {
    dinleyen.delete(f)
  }
}
export function profilDuyur() {
  surum++
  for (const f of dinleyen) f()
}
/** Profil her değiştiğinde artan sayı; bileşenler bununla yeniden çizilir. */
export const useProfilSurumu = () => useSyncExternalStore(profilDinle, () => surum)
