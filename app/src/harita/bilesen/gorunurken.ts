// Ekrandaki anlık durumun tazelenmesi: yalnızca sayfa görünürken ve bölüm açıkken bakılır, arka planda istek gitmez.
import { useEffect, useEffectEvent } from "react"

const BAK_MS = 15_000

/** acik iken f hemen, sonra 15 sn'de bir ve sayfa yeniden görününce çağrılır (bölüm gizlenince etki de durur). */
export function useGorunurken(acik: boolean, f: () => void) {
  const bak = useEffectEvent(() => {
    if (!document.hidden) f()
  })
  useEffect(() => {
    if (!acik) return
    bak()
    const t = setInterval(bak, BAK_MS)
    document.addEventListener("visibilitychange", bak)
    return () => {
      clearInterval(t)
      document.removeEventListener("visibilitychange", bak)
    }
  }, [acik])
}
