// Alt pencereyi tutamaktan (ya da istasyon detayının başlığından) sürükleme.
// Sürüklerken yalnızca alt pencereye ve üstündeki düğmelere transform yazılır (yerleşim hesabı yok, kare başına bir kez);
// bırakınca en yakın konuma (hızlı fırlatmada hareket yönündeki konuma) geçilir ve CSS geçişi oradan devam eder.
import { useEffect, type RefObject } from "react"
import { E, M, TUTAMAK_PX, genis, panelYuksekligi } from "../cekirdek/depo"
import { sheetBirak } from "../cekirdek/secim"
import type { Durum } from "../cekirdek/tipler"

const SIRA: Durum[] = ["peek", "half", "full"]
/** Bu kadar pikselden az kayan dokunuş, sürükleme değil dokunmadır. */
const ESIK_PX = 6
/** Fırlatma hızı, piksel / ms. */
const FIRLAT = 0.5

/** Son sürüklemeden hemen sonra gelen tıklama yok sayılır (tutamağa dokunma sayılmasın). */
export const surukleme = { yeni: false }

type Durak = Record<Durum, number>
const duraklar = (H: number): Durak => ({
  peek: TUTAMAK_PX,
  half: panelYuksekligi("half", H),
  full: panelYuksekligi("full", H),
})

/** Bırakılan yükseklik ve hıza göre hedef konum. */
export function hedefKonum(st: Durak, h: number, hiz: number): Durum {
  if (hiz < -FIRLAT) return SIRA.find(k => st[k] > h + 1) ?? "full"
  if (hiz > FIRLAT) return [...SIRA].reverse().find(k => st[k] < h - 1) ?? "peek"
  return SIRA.reduce((a, k) => (Math.abs(st[k] - h) < Math.abs(st[a] - h) ? k : a), "peek" as Durum)
}

/** Sürüklemeyi başlatan öğe: tutamak ya da detay başlığı (başlıktaki düğmeler kendi işini yapar). */
function tutulan(t: EventTarget | null) {
  if (!(t instanceof Element)) return null
  const el = t.closest<HTMLElement>(".handle, .dhead")
  if (!el || (el.classList.contains("dhead") && t.closest("button, a"))) return null
  return el
}

type Hal = {
  y0: number
  h0: number
  h: number
  son: number
  sonT: number
  hiz: number
  oynadi: boolean
  kare: number
  st: Durak
  tam: number
}

function yaz(sheet: HTMLElement, ust: HTMLElement | null, x: Hal) {
  x.kare = 0
  sheet.style.transform = `translate3d(0, ${x.tam - x.h}px, 0)`
  if (ust) ust.style.transform = `translate3d(0, ${-x.h}px, 0)`
}

function birak(sheet: HTMLElement, ust: HTMLElement | null, x: Hal) {
  cancelAnimationFrame(x.kare)
  const hedef = hedefKonum(x.st, x.h, x.hiz)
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
      x = {
        y0: e.clientY,
        h0,
        h: h0,
        son: e.clientY,
        sonT: e.timeStamp,
        hiz: 0,
        oynadi: false,
        kare: 0,
        st,
        tam,
      }
      el.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      if (!x) return
      const dy = e.clientY - x.y0
      if (!x.oynadi && Math.abs(dy) < ESIK_PX) return
      if (!x.oynadi) {
        x.oynadi = true
        sh.classList.add("surukle")
        ust.current?.classList.add("surukle")
      }
      x.hiz = (e.clientY - x.son) / Math.max(1, e.timeStamp - x.sonT)
      x.son = e.clientY
      x.sonT = e.timeStamp
      x.h = Math.min(x.st.full, Math.max(x.st.peek, x.h0 - dy))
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
