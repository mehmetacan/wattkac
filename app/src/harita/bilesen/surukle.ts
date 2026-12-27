// Haritanın alt penceresi: sürükleme (lib/surukle.ts) ve kapalı yüksekliğin ölçülmesi.
import { useEffect, type RefObject } from "react"
import { surukleBagla } from "@/lib/surukle"
import { E, M, genis, gorunumOlcusu, panelSirasi, panelYuksekligi } from "../cekirdek/depo"
import { sheetBirak } from "../cekirdek/secim"
import { yarimOlc } from "./yarimListe"

/** Sürüklemeyi başlatan öğe: tutamak ya da detay başlığı (başlıktaki düğmeler kendi işini yapar). */
function tutulan(t: Element) {
  const el = t.closest<HTMLElement>(".handle, .dhead")
  return el?.classList.contains("dhead") && t.closest("button, a") ? null : el
}

function olcu() {
  if (genis()) return null
  const H = E.view?.clientHeight ?? 0
  const st = {
    peek: panelYuksekligi("peek", H),
    half: panelYuksekligi("half", H),
    full: panelYuksekligi("full", H),
  }
  return { k: M.s, st, sira: panelSirasi() }
}

/** Alt pencereye sürükleme dinleyicilerini bağlar (dar ekranda). */
export function useSurukle(sheet: RefObject<HTMLElement | null>, ust: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!sheet.current) return
    return surukleBagla({
      sheet: sheet.current,
      ust: () => ust.current,
      govde: () => E.shb,
      tutulan,
      olcu,
      birak: sheetBirak,
    })
  }, [sheet, ust])
}

/**
 * Kapalı yüksekliği (CSS --tutamak) listenin üstündeki her şeyin (tutamak, yer kartı, sayaç, menzil; detayda istasyon başlığı)
 * gerçek yüksekliğine eşitler: kapalıyken sıralama düğmeleri ve liste görünmez. Listenin üstüne öğe girip çıkınca
 * (MutationObserver) gözlenen öğeler yenilenir; içerikleri büyüyüp küçülünce (uzun ad, sapma seçimi, yazı boyutu) ResizeObserver yakalar.
 */
export function useTutamak(govde: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = govde.current
    const ana = el?.parentElement
    if (!el || !ana) return
    const g = new ResizeObserver(() => {
      gorunumOlcusu("--tutamak", el.offsetTop)
      yarimOlc()
    })
    const gozle = () => {
      g.disconnect()
      for (let k = el.previousElementSibling; k; k = k.previousElementSibling) g.observe(k)
    }
    gozle()
    const m = new MutationObserver(gozle)
    m.observe(ana, { childList: true })
    return () => {
      m.disconnect()
      g.disconnect()
    }
  }, [govde])
}
