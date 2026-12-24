// Asistan penceresinin durumu: düğmesi alt çubukta her bölümde durur, pencere haritadadır.
import { useEffect, useState, useSyncExternalStore } from "react"
import { oku, yaz } from "./depo"

export const ASISTAN_UC = "/api/asistan"

let pencere = false
const dinleyen = new Set<() => void>()
const abone = (f: () => void) => {
  dinleyen.add(f)
  return () => {
    dinleyen.delete(f)
  }
}
/** Asistan penceresini açar ya da kapatır; harita bölümü gizliyse pencere bölüm görününce açılır. */
export function asistanPencere(v: boolean) {
  pencere = v
  for (const f of dinleyen) f()
}
export const useAsistanPencere = () => useSyncExternalStore(abone, () => pencere)

const ANAHTAR = "wk.asistan"
/** Asistan sunucuda açık mı; açıksa oturumda bir kez sorulur. Kapalıysa ya da öğrenilemezse düğmesi çizilmez. */
export function useAsistanAcik() {
  const [acik, setAcik] = useState(() => oku(ANAHTAR, "session") === "1")
  useEffect(() => {
    if (oku(ANAHTAR, "session") === "1") return
    void fetch(ASISTAN_UC)
      .then(r => (r.ok ? r.json() : null))
      .then((j: { acik?: boolean } | null) => {
        if (!j) return
        yaz(ANAHTAR, j.acik ? "1" : "0", "session")
        setAcik(!!j.acik)
      })
      .catch(() => undefined)
  }, [])
  return acik
}
