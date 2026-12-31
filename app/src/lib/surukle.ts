// Alt pencereyi sürükleme (harita ve rota planı): tutamaktan her yöne, parmakla pencerenin her yerinden.
// Sürüklerken yalnızca alt pencereye ve üstündeki düğmelere transform yazılır (yerleşim hesabı yok, kare başına bir kez);
// bırakınca çekildiği yöndeki konuma geçilir (sheet.ts) ve CSS geçişi oradan devam eder.
import { hedefKonum, surBasla, surIlerle, type Nokta, type Surukleme } from "./sheet"

/** Son sürüklemeden hemen sonra gelen tıklama yok sayılır (tutamağa dokunma sayılmasın). */
export const surukleme = { yeni: false }

/** Pencerenin konumu, konumların yükseklikleri ve alçaktan yükseğe sırası. */
type Olcu<K extends string> = { k: K; st: Record<K, number>; sira: readonly K[] }
export type Pencere<K extends string> = {
  sheet: HTMLElement
  /** Pencereyle birlikte kayan düğmeler. */
  ust?: () => HTMLElement | null
  /** Kayan içerik. */
  govde: () => HTMLElement | null
  /** Sürüklemeyi hemen başlatan öğe (tutamak). */
  tutulan: (t: Element) => HTMLElement | null
  /** Geniş ekranda pencere sürüklenmez: null. */
  olcu: () => Olcu<K> | null
  birak: (k: K) => void
}

type Hal<K extends string> = Surukleme & Olcu<K> & { kare: number; tam: number }

/** Bir sürüklemenin yaşamı: başla, ilerle, bırak. Tutamak ve pencerenin gövdesi aynı sürücüyü kullanır. */
function surucuKur<K extends string>({ sheet, ust, olcu, birak }: Pencere<K>) {
  let x: Hal<K> | null = null
  const yaz = (hal: Hal<K>) => {
    hal.kare = 0
    sheet.style.transform = `translate3d(0, ${hal.tam - hal.h}px, 0)`
    const u = ust?.()
    if (u) u.style.transform = `translate3d(0, ${-hal.h}px, 0)`
  }
  return {
    basla(e: Nokta) {
      const o = olcu()
      x = o && { ...surBasla(e, o.st[o.k]), ...o, kare: 0, tam: sheet.offsetHeight }
    },
    ilerle(e: Nokta) {
      if (!x) return
      const { st, sira } = x
      if (surIlerle(x, e, st[sira[0]], st[sira[sira.length - 1]])) {
        sheet.classList.add("surukle")
        ust?.()?.classList.add("surukle")
      }
      if (!x.oynadi) return
      const hal = x
      x.kare ||= requestAnimationFrame(() => yaz(hal))
    },
    bitir() {
      const hal = x
      x = null
      if (!hal?.oynadi) return
      cancelAnimationFrame(hal.kare)
      const hedef = hedefKonum(hal.sira, hal.st, hal)
      for (const el of [sheet, ust?.()]) {
        el?.classList.remove("surukle")
        el?.style.removeProperty("transform")
      }
      birak(hedef)
      surukleme.yeni = true
      setTimeout(() => {
        surukleme.yeni = false
      }, 50)
    },
  }
}
type Surucu = ReturnType<typeof surucuKur>

/** Tutamak: her yöne sürüklenir (fare, kalem, parmak). */
function tutamakDinle<K extends string>({ sheet, olcu, tutulan }: Pencere<K>, s: Surucu, signal: AbortSignal) {
  /** Sürüklemeyi tutamak başlattı: gövdeden başlayanı govdeDinle bitirir. */
  let tuttu = false
  const down = (e: PointerEvent) => {
    const el = olcu() && e.target instanceof Element ? tutulan(e.target) : null
    if (!el) return
    tuttu = true
    s.basla(e)
    el.setPointerCapture(e.pointerId)
  }
  const birak = () => {
    if (tuttu) s.bitir()
    tuttu = false
  }
  sheet.addEventListener("pointerdown", down, { signal })
  sheet.addEventListener("pointermove", s.ilerle, { signal })
  sheet.addEventListener("pointerup", birak, { signal })
  sheet.addEventListener("pointercancel", birak, { signal })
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

const tamAcik = (o: Olcu<string> | null) => !!o && o.k === o.sira.at(-1)

/** Tam açık pencerenin bir altındaki konum; altı kapalıysa (yükseklik 0) yok: başa kaydırmak pencereyi kapatmaz. */
function altKonum<K extends string>(o: Olcu<K> | null) {
  const alt = o?.sira.at(-2)
  return o && alt && tamAcik(o) && o.st[alt] > 0 ? alt : null
}

/** Yana kayan çip satırları. */
const YANA_KAYAN = ".sortbar, .sbcevre, .uygsec, .ysk, .as-adim"
/** Parmak yana kayabilen bir satırda mı: başka yerde çapraz başlayan çekiş de pencereyi oynatır. */
function yanaKayar(hedef: Element) {
  const el = hedef.closest(YANA_KAYAN)
  return !!el && el.scrollWidth > el.clientWidth
}

/** Parmağı kendi kullanan öğeler: yazı ve kaydırıcı kutuları, pencerenin içinden açılmış başka <dialog>. */
function kendininMi(hedef: Element, sheet: HTMLElement) {
  const d = hedef.closest("dialog")
  return !!hedef.closest("input, textarea") || (d !== null && d !== sheet)
}

/**
 * Pencerenin geri kalanı (içerik, düğmeler, kartlar) parmakla sürüklenir. İçerik kaydırması tarayıcıda kalır; yalnızca
 * pencereyi oynatan hareket (ilk touchmove'da) tarayıcıdan alınır. Başlamış kaydırma alınamaz: içerik başa geldikten sonra
 * çekmeye devam edilirse pencere bırakınca yarıma iner.
 */
function govdeDinle<K extends string>({ sheet, ...w }: Pencere<K>, s: Surucu, signal: AbortSignal) {
  let p: Parmak | null = null
  const basta = () => (w.govde()?.scrollTop ?? 0) <= 0
  /** Pencere parmağı izlesin mi: tam açık değilken her dikey hareket; tam açıkken içerik baştayken (ya da başlıkta) aşağı çekme. */
  const pencereMi = (hedef: Element, dy: number) =>
    !tamAcik(w.olcu()) || (dy > 0 && (!w.govde()?.contains(hedef) || basta()))
  const isBelirle = ({ x, y }: Parmak, hedef: Element, t: Touch): Parmak["is"] => {
    const dx = yanaKayar(hedef) ? Math.abs(t.clientX - x) : 0
    const dy = t.clientY - y
    if (Math.max(dx, Math.abs(dy)) < YON_PX) return "yok"
    if (dx > Math.abs(dy)) return "yatay"
    return pencereMi(hedef, dy) ? "surukle" : "kaydir"
  }
  // Tutamaktan sürüklemeyi tutamakDinle yürütür: burada yalnızca bu dinleyicinin başlattığı sürükleme bitirilir
  const birakPencere = () => {
    if (p?.is === "surukle") s.bitir()
    p = null
  }
  const end = (e: TouchEvent) => {
    const bas = p?.basta ?? null
    const cekildi = bas !== null && e.changedTouches[0].clientY - bas > CEKME_PX
    birakPencere()
    const alt = altKonum(w.olcu())
    if (cekildi && alt && basta()) w.birak(alt)
  }
  const start = (e: TouchEvent) => {
    birakPencere()
    const t = e.touches[0]
    const hedef = e.target as HTMLElement
    const olur = e.touches.length === 1 && w.olcu() && !w.tutulan(hedef) && !kendininMi(hedef, sheet)
    // Sürüklerken dokunulan öğe kaldırılırsa parmağın kalktığı yalnızca o öğeye bildirilir
    const bir = { signal, once: true }
    hedef.addEventListener("touchend", end, bir)
    hedef.addEventListener("touchcancel", birakPencere, bir)
    p = olur ? { x: t.clientX, y: t.clientY, t: e.timeStamp, is: "yok", basta: null } : null
  }
  const move = (e: TouchEvent) => {
    if (!p) return
    const t = e.touches[0]
    if (p.is === "yok") {
      p.is = isBelirle(p, e.target as Element, t)
      if (p.is === "surukle") s.basla({ clientY: p.y, timeStamp: p.t })
    }
    if (p.is === "kaydir" && basta()) p.basta ??= t.clientY
    if (p.is !== "surukle") return
    if (e.cancelable) e.preventDefault()
    s.ilerle({ clientY: t.clientY, timeStamp: e.timeStamp })
  }
  sheet.addEventListener("touchstart", start, { signal, passive: true })
  sheet.addEventListener("touchmove", move, { signal, passive: false })
}

/** Alt pencereye sürükleme dinleyicilerini bağlar; dönen işlev kaldırır. */
export function surukleBagla<K extends string>(w: Pencere<K>) {
  const c = new AbortController()
  const s = surucuKur(w)
  tutamakDinle(w, s, c.signal)
  govdeDinle(w, s, c.signal)
  return () => c.abort()
}
