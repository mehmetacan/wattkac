// Uygulama içi geçiş: bölüm bağlantıları sayfayı yenilemeden açılır (adres çubuğu, geri / ileri tuşu korunur).
import { startTransition } from "react"

const BOLUMLER = ["harita", "kampanya", "profil", "rota", "geri"] as const
export type Bolum = (typeof BOLUMLER)[number]

/** Bellekte açık kalan bölümler (alt çubuk); diğerleri adresteki bilgiyle her girişte yeniden kurulur. */
export const KALICI: readonly Bolum[] = ["harita", "kampanya", "profil"]

const BASLIK: Record<Bolum, string> = {
  harita: "WattKaç · Elektrikli araç şarj istasyonları, fiyatları ve kampanyaları",
  kampanya: "Şarj kampanyaları · WattKaç",
  profil: "Profilim · WattKaç",
  rota: "Rota planla · WattKaç",
  geri: "Geri bildirim · WattKaç",
}

/** Adresin bölümü (/harita/, /kampanya/ …); uygulama bölümü değilse null. */
function bolumBul(yol: string): Bolum | null {
  const ad = yol.split("/")[1]
  return BOLUMLER.find(b => b === ad) ?? null
}

/** Şu anki bölüm (uygulama yalnızca bölüm adreslerinde açılır; bilinmeyen adreste harita sayılır). */
export const simdikiBolum = (): Bolum => bolumBul(location.pathname) ?? "harita"

/** Kalıcı bölümün son adresi (bağlantıdaki seçimiyle) ve sayfanın kaydırma konumu: dönüşte aynı görünüm açılır. */
const sonAdres = new Map<Bolum, string>()
const kaydirma = new Map<Bolum, number>()

let degisti: (b: Bolum) => void = () => undefined
/** Bölüm değişince çağrılacak işlev (uygulama kabuğu). */
export const bolumDinle = (f: (b: Bolum) => void) => {
  degisti = f
}

/** Başlık ve sayfa işareti (CSS'te bölüme özgü kurallar için) bölüme göre yazılır. */
export function bolumIsaretle(b: Bolum) {
  document.title = BASLIK[b]
  document.documentElement.dataset.bolum = b
}

/** Bölümün kayan içeriği (SayfaKabugu); haritada ve rotada yoktur. */
const govde = (b: Bolum) => document.querySelector(`.b-${b} .wk-govde`)
const kaydirmaSakla = (b: Bolum) => kaydirma.set(b, govde(b)?.scrollTop ?? 0)

/** Bölümden ayrılırken son adresi ve kaydırma konumu saklanır. */
function ayril() {
  const b = simdikiBolum()
  sonAdres.set(b, location.pathname + location.search + location.hash)
  kaydirmaSakla(b)
}

/** Bölüm gösterildikten sonra içerik o bölümde bırakılan kaydırma konumuna getirilir. */
export const kaydirmaGeriYukle = (b: Bolum) => govde(b)?.scrollTo(0, kaydirma.get(b) ?? 0)

/** Geçiş önceliğinde bölüm değişir: yeni bölüm hazır olana kadar eskisi ekranda kalır. */
const bolumDegisti = (b: Bolum) => startTransition(() => degisti(b))

/** Bağlantıyı uygulama içinde açar; başka bölüme ait değilse (dış sayfa, aynı bölüm) false döner. */
export function git(href: string) {
  const u = new URL(href, location.href)
  const b = u.origin === location.origin ? bolumBul(u.pathname) : null
  if (!b || u.pathname === location.pathname) return false
  ayril()
  // Alt çubuktaki çıplak bölüm bağlantısı o bölümü bırakıldığı seçimle açar
  const yalin = !u.search && !u.hash
  history.pushState(null, "", (yalin && sonAdres.get(b)) || u.pathname + u.search + u.hash)
  bolumDegisti(b)
  return true
}

/** Tıklama tarayıcıya bırakılır: yeni sekme / pencere isteği ya da başka bir işleyici zaten karşıladı. */
const tarayiciya = (e: MouseEvent) =>
  e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey

/** Tıklanan bağlantı bu sekmede açılacak sıradan bir bağlantı mı (indirme ya da başka hedef değil). */
function bagBul(e: MouseEvent) {
  const a = e.target instanceof Element ? e.target.closest("a[href]") : null
  if (!(a instanceof HTMLAnchorElement) || (a.target && a.target !== "_self") || a.hasAttribute("download")) return null
  return a
}

/** Sayfadaki bölüm bağlantıları (alt çubuk, kartlar, "Rota planla") uygulama içinde açılır. */
function tiklama(e: MouseEvent) {
  const a = tarayiciya(e) ? null : bagBul(e)
  if (a && git(a.href)) e.preventDefault()
}

/** Geri / ileri tuşu bölüm değiştirdiyse kabuk haber alır. */
let oncekiBolum = simdikiBolum()
function gecmis() {
  const b = simdikiBolum()
  if (b === oncekiBolum) return
  kaydirmaSakla(oncekiBolum)
  bolumDegisti(b)
}

export function yolBasla() {
  history.scrollRestoration = "manual"
  bolumIsaretle(simdikiBolum())
  document.addEventListener("click", tiklama)
  addEventListener("popstate", gecmis)
}

/** Kabuk bölümü gösterdi: geri tuşu karşılaştırması bu bölümden yapılır. */
export const bolumGosterildi = (b: Bolum) => {
  oncekiBolum = b
}
