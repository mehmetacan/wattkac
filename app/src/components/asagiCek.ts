// Alttan açılan <dialog> penceresi telefonda aşağı çekilerek kapanır (harita ve rota panelleriyle aynı sürükleme).
import { useEffect, useRef, type RefObject } from "react"
import { surukleBagla } from "@/lib/surukle"

const SIRA = ["kapali", "acik"] as const
/** Bu genişlikten sonra pencere ekranın ortasındadır (index.css), çekilmez. */
const GENIS = "(width >= 768px)"

/** Pencereye çekme dinleyicilerini bağlar; dönen ref kayan içeriğe verilir. */
export function useAsagiCek(ref: RefObject<HTMLDialogElement | null>, cekilir: boolean) {
  const govde = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d || !cekilir) return
    return surukleBagla<(typeof SIRA)[number]>({
      sheet: d,
      govde: () => govde.current,
      tutulan: t => t.closest<HTMLElement>("[data-tutamak]"),
      olcu: () =>
        matchMedia(GENIS).matches ? null : { k: "acik", st: { kapali: 0, acik: d.offsetHeight }, sira: SIRA },
      birak: k => {
        if (k === "kapali") d.close()
      },
    })
  }, [ref, cekilir])
  return govde
}
