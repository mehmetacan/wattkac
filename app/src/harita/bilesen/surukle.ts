// Alt pencereyi tutamaktan (ya da istasyon detayının başlığından) sürükleme.
// Sürüklerken yalnızca alt pencereye ve üstündeki düğmelere transform yazılır (yerleşim hesabı yok, kare başına bir kez);
// bırakınca en yakın konuma (hızlı fırlatmada hareket yönündeki konuma) geçilir ve CSS geçişi oradan devam eder.
import { useEffect, type RefObject } from "react"
import { hedefKonum, surBasla, surIlerle, type Surukleme } from "@/lib/sheet"
import { E, M, genis, gorunumOlcusu, panelSirasi, panelYuksekligi } from "../cekirdek/depo"
import { sheetBirak } from "../cekirdek/secim"
import type { Durum } from "../cekirdek/tipler"
import { yarimOlc } from "./yarimListe"

/** Son sürüklemeden hemen sonra gelen tıklama yok sayılır (tutamağa dokunma sayılmasın). */
export const surukleme = { yeni: false }

type Durak = Record<Durum, number>
const duraklar = (H: number): Durak => ({
  peek: panelYuksekligi("peek", H),
  half: panelYuksekligi("half", H),
  full: panelYuksekligi("full", H),
})

/** Sürüklemeyi başlatan öğe: tutamak ya da detay başlığı (başlıktaki düğmeler kendi işini yapar). */
function tutulan(t: EventTarget | null) {
  if (!(t instanceof Element)) return null
  const el = t.closest<HTMLElement>(".handle, .dhead")
  if (!el || (el.classList.contains("dhead") && t.closest("button, a"))) return null
  return el
}

type Hal = Surukleme & { kare: number; st: Durak; tam: number; sira: Durum[] }

function yaz(sheet: HTMLElement, ust: HTMLElement | null, x: Hal) {
  x.kare = 0
  sheet.style.transform = `translate3d(0, ${x.tam - x.h}px, 0)`
  if (ust) ust.style.transform = `translate3d(0, ${-x.h}px, 0)`
}

function birak(sheet: HTMLElement, ust: HTMLElement | null, x: Hal) {
  cancelAnimationFrame(x.kare)
  const hedef = hedefKonum(x.sira, x.st, x.h, x.hiz)
  for (const el of [sheet, ust]) {
    if (!el) continue
    el.classList.remove("surukle")
    el.style.removeProperty("transform")
  }
  sheetBirak(hedef)
  surukleme.yeni = true
  setTimeout(() => {
    surukleme.yeni = false
  }, 50)
}

/** Alt pencereye sürükleme dinleyicilerini bağlar (dar ekranda). */
export function useSurukle(sheet: RefObject<HTMLElement | null>, ust: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const sh = sheet.current
    if (!sh) return
    let x: Hal | null = null
    const down = (e: PointerEvent) => {
      const el = genis() ? null : tutulan(e.target)
      if (!el) return
      const H = E.view?.clientHeight ?? 0
      const st = duraklar(H)
      const h0 = panelYuksekligi(M.s, H)
      const tam = sh.offsetHeight
      x = { ...surBasla(e, h0), kare: 0, st, tam, sira: panelSirasi() }
      el.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      if (!x) return
      if (surIlerle(x, e, x.st.peek, x.st.full)) {
        sh.classList.add("surukle")
        ust.current?.classList.add("surukle")
      }
      if (!x.oynadi) return
      const hal = x
      x.kare ||= requestAnimationFrame(() => yaz(sh, ust.current, hal))
    }
    const end = () => {
      const hal = x
      x = null
      if (hal?.oynadi) birak(sh, ust.current, hal)
    }
    sh.addEventListener("pointerdown", down)
    sh.addEventListener("pointermove", move)
    sh.addEventListener("pointerup", end)
    sh.addEventListener("pointercancel", end)
    return () => {
      sh.removeEventListener("pointerdown", down)
      sh.removeEventListener("pointermove", move)
      sh.removeEventListener("pointerup", end)
      sh.removeEventListener("pointercancel", end)
    }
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
