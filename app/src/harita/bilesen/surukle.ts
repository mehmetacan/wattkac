// Alt pencereyi sürükleme: tutamaktan ve istasyon detayının başlığından her yöne, parmakla pencerenin her yerinden.
// Sürüklerken yalnızca alt pencereye ve üstündeki düğmelere transform yazılır (yerleşim hesabı yok, kare başına bir kez);
// bırakınca çekildiği yöndeki konuma geçilir (lib/sheet.ts) ve CSS geçişi oradan devam eder.
import { useEffect, type RefObject } from "react"
import { hedefKonum, surBasla, surIlerle, type Nokta, type Surukleme } from "@/lib/sheet"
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
  const hedef = hedefKonum(x.sira, x.st, x)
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

/** Bir sürüklemenin yaşamı: başla, ilerle, bırak. Tutamak ve pencerenin gövdesi aynı sürücüyü kullanır. */
function surucuKur(sh: HTMLElement, ust: RefObject<HTMLElement | null>) {
  let x: Hal | null = null
  return {
    basla(e: Nokta) {
      const H = E.view?.clientHeight ?? 0
      x = {
        ...surBasla(e, panelYuksekligi(M.s, H)),
        kare: 0,
        st: duraklar(H),
        tam: sh.offsetHeight,
        sira: panelSirasi(),
      }
    },
    ilerle(e: Nokta) {
      if (!x) return
      if (surIlerle(x, e, x.st.peek, x.st.full)) {
        sh.classList.add("surukle")
        ust.current?.classList.add("surukle")
      }
      if (!x.oynadi) return
      const hal = x
      x.kare ||= requestAnimationFrame(() => yaz(sh, ust.current, hal))
    },
    bitir() {
      const hal = x
      x = null
      if (hal?.oynadi) birak(sh, ust.current, hal)
    },
  }
}
type Surucu = ReturnType<typeof surucuKur>

/** Tutamak ve detay başlığı: her yöne sürüklenir (fare, kalem, parmak). */
function tutamakDinle(sh: HTMLElement, s: Surucu, signal: AbortSignal) {
  const down = (e: PointerEvent) => {
    const el = genis() ? null : tutulan(e.target)
    if (!el) return
    s.basla(e)
    el.setPointerCapture(e.pointerId)
  }
  sh.addEventListener("pointerdown", down, { signal })
  sh.addEventListener("pointermove", s.ilerle, { signal })
  sh.addEventListener("pointerup", s.bitir, { signal })
  sh.addEventListener("pointercancel", s.bitir, { signal })
}

/** Parmağın yönü bu kadar pikselden sonra belli sayılır. */
const YON_PX = 3
/** Kaydırma listenin başına geldikten sonra parmak bu kadar daha çekilirse pencere yarıma iner. */
const CEKME_PX = 120

type Parmak = {
  x: number
  y: number
  /** Dokunma anı (pencerenin hızı buradan ölçülür). */
  t: number
  /** yok: yön belli değil; yatay: çip satırı kayıyor; kaydir: içerik kayıyor; surukle: pencere parmağı izliyor */
  is: "yok" | "yatay" | "kaydir" | "surukle"
  /** İçerik kaydırılırken listenin başına gelindiği andaki parmak yeri. */
  basta: number | null
}

const icerikBasta = () => (E.shb?.scrollTop ?? 0) <= 0

/** Pencere parmağı izlesin mi: tam açık değilken her dikey hareket; tam açıkken içerik baştayken (ya da başlıkta) aşağı çekme. */
const pencereMi = (hedef: EventTarget | null, dy: number) =>
  M.s !== "full" || (dy > 0 && (!(hedef instanceof Node && E.shb?.contains(hedef)) || icerikBasta()))

/** Yana kayan çip satırları. */
const YANA_KAYAN = ".sortbar, .sbcevre, .uygsec, .ysk"
/** Parmak yana kayabilen bir satırda mı: başka yerde çapraz başlayan çekiş de pencereyi oynatır. */
function yanaKayar(hedef: EventTarget | null) {
  const el = hedef instanceof Element ? hedef.closest(YANA_KAYAN) : null
  return !!el && el.scrollWidth > el.clientWidth
}

function isBelirle(p: Parmak, hedef: EventTarget | null, t: Touch): Parmak["is"] {
  const dx = yanaKayar(hedef) ? Math.abs(t.clientX - p.x) : 0
  const dy = t.clientY - p.y
  if (Math.max(dx, Math.abs(dy)) < YON_PX) return "yok"
  if (dx > Math.abs(dy)) return "yatay"
  return pencereMi(hedef, dy) ? "surukle" : "kaydir"
}

/**
 * Pencerenin geri kalanı (içerik, düğmeler, kartlar) parmakla sürüklenir. İçerik kaydırması tarayıcıda kalır; yalnızca
 * pencereyi oynatan hareket (ilk touchmove'da) tarayıcıdan alınır. Başlamış kaydırma alınamaz: içerik başa geldikten sonra
 * çekmeye devam edilirse pencere bırakınca yarıma iner.
 */
function govdeDinle(sh: HTMLElement, s: Surucu, signal: AbortSignal) {
  let p: Parmak | null = null
  // Tutamaktan sürüklemeyi tutamakDinle yürütür: burada yalnızca bu dinleyicinin başlattığı sürükleme bitirilir
  const birakPencere = () => {
    if (p?.is === "surukle") s.bitir()
    p = null
  }
  const start = (e: TouchEvent) => {
    birakPencere()
    const t = e.touches[0]
    const olur = e.touches.length === 1 && !genis() && !tutulan(e.target) && !(e.target as Element).closest("input")
    p = olur ? { x: t.clientX, y: t.clientY, t: e.timeStamp, is: "yok", basta: null } : null
  }
  const move = (e: TouchEvent) => {
    if (!p) return
    const t = e.touches[0]
    const an = { clientY: t.clientY, timeStamp: e.timeStamp }
    if (p.is === "yok") {
      p.is = isBelirle(p, e.target, t)
      if (p.is === "surukle") s.basla({ clientY: p.y, timeStamp: p.t })
    }
    if (p.is === "kaydir" && icerikBasta()) p.basta ??= t.clientY
    if (p.is !== "surukle") return
    if (e.cancelable) e.preventDefault()
    s.ilerle(an)
  }
  const end = (e: TouchEvent) => {
    const basta = p?.basta ?? null
    const cekildi = basta !== null && e.changedTouches[0].clientY - basta > CEKME_PX
    birakPencere()
    if (cekildi && M.s === "full" && icerikBasta()) sheetBirak(panelSirasi().at(-2) ?? "peek")
  }
  sh.addEventListener("touchstart", start, { signal, passive: true })
  sh.addEventListener("touchmove", move, { signal, passive: false })
  sh.addEventListener("touchend", end, { signal })
  sh.addEventListener("touchcancel", birakPencere, { signal })
}

/** Alt pencereye sürükleme dinleyicilerini bağlar (dar ekranda). */
export function useSurukle(sheet: RefObject<HTMLElement | null>, ust: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const sh = sheet.current
    if (!sh) return
    const c = new AbortController()
    const s = surucuKur(sh, ust)
    tutamakDinle(sh, s, c.signal)
    govdeDinle(sh, s, c.signal)
    return () => c.abort()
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
