// Harita sayfasının tek durum nesnesi (M) ve React'e haber verme düzeni.
// Binlerce istasyon ve Leaflet katmanları React ağacının dışında tutulur; bileşenler useHarita ile
// yalnızca okudukları değer değişince yeniden çizilir.
import { useRef, useSyncExternalStore } from "react"
import { oku, yaz } from "@/lib/depo"
import type { KatmanGrubu, VektorHarita } from "@/lib/vektorHarita"
import { motorKur, type Motor } from "@/motor/kampanya"
import type { IstasyonBilgisi } from "@/motor/istasyonAl"
import type { Durum, Filtre, HIst, Mesaj, Oneri, Sayim, Siralama, Yer, Yol } from "./tipler"

/** Listede bir seferde gösterilen istasyon sayısı. */
export const PAGE = 40
export const VARSAYILAN_MERKEZ = { lat: 41.01, lon: 28.97 }

export const bosFiltre = (): Filtre => ({
  akim: new Set(),
  kag: false,
  kbk: false,
  kuy: false,
  bana: false,
  tum: false,
  brands: new Set(),
  uyg: new Set(),
  kamp: "",
  q: "",
  cevre: 0,
  zincir: new Set(),
  ek: null,
})

export const M = {
  map: null as VektorHarita | null,
  layer: null as KatmanGrubu | null,
  /** Bütün istasyonlar ve kimliğe göre dizini. */
  all: [] as HIst[],
  byId: new Map<string, HIst>(),
  /** Filtrelere uyan istasyonlar (harita işaretleri). */
  filtered: [] as HIst[],
  /** Arama dışındaki filtrelere uyanlar. */
  pre: [] as HIst[],
  /** Haritadaki alanda kalan ve sıralanmış liste. */
  view: [] as HIst[],
  /** Bağlantılı filtre sayıları (haritadaki alan). */
  cnt: null as Sayim | null,
  uygCnt: new Map<string, number>(),
  zincirCnt: new Map<string, number>(),
  brands: [] as [string, number][],
  f: bosFiltre(),
  /** Yol üstünde uyan istasyon yoksa nedeni ve önerisi. */
  oneri: null as Oneri | null,
  sort: "yakin" as Siralama,
  shown: PAGE,
  /** Seçili istasyon ve açılan işaret grubu. */
  sel: null as string | null,
  group: null as string[] | null,
  ucuzId: null as string | null,
  /** Kişinin konumu; dog: konumun doğruluğu, metre. */
  me: null as { lat: number; lon: number; dog?: number } | null,
  meYon: null as number | null,
  center: { ...VARSAYILAN_MERKEZ },
  yer: null as Yer | null,
  yerMsg: null as { t: string; bad: boolean } | null,
  yol: null as Yol | null,
  takip: false,
  yolKor: 500,
  s: "peek" as Durum,
  msg: null as Mesaj | null,
  /** Uygulama penceresindeki arama metni ve arama kutusunun odağı. */
  mbq: "",
  mbAra: false,
  /** Üstteki yer arama kutusu: metin, sonuçlar açık mı, kutu odakta mı. */
  mq: "",
  mqr: false,
  srch: false,
  korAc: false,
  filtreAcik: false,
  zincirAcik: false,
  yumAcik: false,
  yolTarifiAcik: false,
  yardimAcik: false,
  kampYok: false,
  statikHata: "",
  yuklendi: false,
  konumBekle: false,
  /** Haritada basılı tutularak seçilen nokta ("Seçilen nokta" penceresi açık). */
  nokta: null as { lat: number; lon: number } | null,
  /** Her fiyat / filtre hesabında artar: istasyon nesneleri yerinde güncellendiği için satırlar buna bakar. */
  hesap: 0,
}

/** Kampanya ve fiyat motoru; veri yüklenince ve profil değişince yeniden kurulur. */
export const motor = { K: motorKur(null, null, null, null) as Motor, surum: 0 }
export const motorAyarla = (K: Motor) => {
  motor.K = K
  motor.surum++
}
/** istasyonlar.json (yüklendiyse); zincirler: en az bir istasyonun yakınında olanlar. */
export const veri = { statik: null as IstasyonBilgisi | null, cevreVar: false, zincirler: [] as string[] }

/** Bileşenlerin bildirdiği DOM öğeleri (ölçü, odak ve kaydırma için). */
export const E = {
  view: null as HTMLElement | null,
  map: null as HTMLElement | null,
  sheet: null as HTMLElement | null,
  shb: null as HTMLElement | null,
  mq: null as HTMLInputElement | null,
}

let surum = 0
let bekliyor = false
const dinleyen = new Set<() => void>()
export const abone = (f: () => void) => {
  dinleyen.add(f)
  return () => {
    dinleyen.delete(f)
  }
}
const bildir = () => {
  bekliyor = false
  surum++
  for (const f of dinleyen) f()
}
/** Durum değişti: aynı görevdeki bütün değişiklikler tek bildirimde toplanır. */
export function degisti() {
  if (bekliyor) return
  bekliyor = true
  queueMicrotask(bildir)
}
/** Çip kaldırılınca odak alt pencerenin tutamağına geçer (kaldırılan düğme artık yok). */
export const tutamagaOdakla = () => document.getElementById("handle")?.focus({ preventScroll: true })

export const surumAl = () => surum

/** Dizilerin ve düz nesnelerin ilk düzeyde eşitliği. */
function sigEsit<T>(a: T, b: T): boolean {
  if (Object.is(a, b)) return true
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false
  const ka = Object.keys(a)
  const kb = Object.keys(b)
  if (ka.length !== kb.length) return false
  return ka.every(k => Object.is((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
}

/** Durumdan seçilen değer; yalnızca o değer değişince bileşen yeniden çizilir. */
export function useHarita<T>(sec: () => T, esit: (a: T, b: T) => boolean = sigEsit): T {
  const son = useRef<{ v: T } | null>(null)
  const al = () => {
    const v = sec()
    if (son.current && esit(son.current.v, v)) return son.current.v
    son.current = { v }
    return v
  }
  return useSyncExternalStore(abone, al)
}

/** Alt pencerenin konumunu değiştirir; DOM'a hemen yazılır ki geçiş animasyonu aynı karede başlasın. */
export function sheetDurum(s: Durum) {
  // Detay yarıma inince baştan görünür (yarım pencere özetin altında biter; kaydırılmış kalırsa altta yarım öğe görünür)
  if (s === "half" && M.sel && E.shb) E.shb.scrollTop = 0
  M.s = s
  if (E.view) E.view.dataset.s = s
  degisti()
}
export const listeBasi = () => {
  if (E.shb) E.shb.scrollTop = 0
}

/** Ekran geniş mi (masaüstü yerleşimi: liste solda). */
export const genis = () => matchMedia("(min-width: 900px)").matches

/**
 * Alt pencerenin durakları. Aranan yer açıkken (telefonda) yarım konum yoktur: kapalıyken yer kartı ve "Listele"
 * görünür, liste tam açılır (yarım görünen liste ve satır kalmaz).
 */
export function panelSirasi(): Durum[] {
  if (!genis() && M.yer && !M.yol && !M.sel && !M.group) return ["peek", "full"]
  return ["peek", "half", "full"]
}

/** Alt pencerenin yüksekliği: kapalıyken yalnızca başlık; yarım %46, tam %80 (istasyon detayında durum çubuğunun altına kadar). CSS'teki değerlerle aynı. */
const PANEL_ORAN = { half: 0.46, full: 0.8 }
/** Tam açık detayın üstünde kalan boşluk: durum çubuğu (çentik, CSS --ust) ve altındaki pay. */
function ustBosluk() {
  const cubuk = E.view ? parseFloat(getComputedStyle(E.view).getPropertyValue("--ust")) || 0 : 0
  return cubuk + Math.min(cubuk, 14)
}
/** Kapalı alt pencerede görünen başlığın yüksekliği (tutamak; detayda istasyon başlığı da): içerik bu çizginin altından başlar. */
export const tutamak = () => E.shb?.offsetTop || 64
/** Alt pencerenin ölçülerini kullanan öğeler (harita.css). */
const OLCU_SECICI = "#v-harita :is(.sheet, .sh-b, .panel-ust, .mqr, .atif)"
let olcuStili: CSSStyleDeclaration | null = null
/** Ölçüler haritanın kendisine yazılsaydı bütün işaretlere miras kalır, istasyon açılırken hepsinin stili yeniden hesaplanırdı. */
function olcuKurali() {
  if (olcuStili) return olcuStili
  const el = document.createElement("style")
  el.textContent = OLCU_SECICI + "{}"
  document.head.append(el)
  const kural = el.sheet?.cssRules[0]
  if (kural instanceof CSSStyleRule) olcuStili = kural.style
  return olcuStili
}
/** Alt pencerenin CSS ölçüsü; yalnızca değişince yazılır. */
export function gorunumOlcusu(ad: string, px: number) {
  const st = olcuKurali()
  if (st && st.getPropertyValue(ad) !== `${px}px`) st.setProperty(ad, `${px}px`)
}
/** Yarım pencere içeriğe göre biter (detayda Kampanyaları göster, listede Listele düğmesinin altında); 0 ise oran kullanılır. */
let yarimPx = 0
export function yarimAyarla(px: number) {
  yarimPx = px
  if (px) gorunumOlcusu("--yarim", px)
  else olcuKurali()?.removeProperty("--yarim")
}
export function panelYuksekligi(s: Durum, H: number) {
  if (s === "peek") return tutamak()
  if (s === "half") return yarimPx ? Math.min(yarimPx, H) : H * PANEL_ORAN.half
  return M.sel ? H - ustBosluk() : H * PANEL_ORAN.full
}
/** Alt pencerenin haritayı örttüğü yükseklik (en çok haritanın `oran` kadarı); masaüstünde 0. */
export function altPanel(oran = 0.5) {
  if (genis()) return 0
  const H = E.map?.clientHeight || 0
  return Math.min(panelYuksekligi(M.s, H), H * oran)
}

let msgT = 0
export function setMsg(t: string, bad = false, retry = false) {
  // Kalıcı izin ipucu "yükleniyor" iletisinin temizlenmesiyle kaybolmaz; yalnızca kendi düğmesiyle kapanır
  if (!t && M.msg?.tur === "izin") return
  M.msg = t ? { t, bad, retry } : null
  clearTimeout(msgT)
  if (t && !bad && !retry) msgT = window.setTimeout(() => setMsg(""), 4000)
  degisti()
}
/** İleti kutusunu kapatma düğmesi. */
export function iletiKapat() {
  M.msg = null
  clearTimeout(msgT)
  degisti()
}
const IPUCU = "wk.izinIpucu"
/** iPhone'da kalıcı konum izninin yolu: cihazda bir kez gösterilir, kapatılana dek kalır. */
export function izinIpucu() {
  if (oku(IPUCU)) return
  yaz(IPUCU, "1")
  M.msg = { t: "", tur: "izin" }
  clearTimeout(msgT)
  degisti()
}
/** Konum alınamadı ya da profilde ağ seçilmemiş iletisi (metni bileşen seçer). */
export function konumIletisi(sureMs: number, tur: "konum" | "bana" = "konum") {
  M.msg = { t: "", tur }
  clearTimeout(msgT)
  msgT = window.setTimeout(() => setMsg(""), sureMs)
  degisti()
}

export function kapatHepsi() {
  M.filtreAcik = false
  M.zincirAcik = false
  M.yumAcik = false
  M.yardimAcik = false
  degisti()
}
export function filtreAc() {
  kapatHepsi()
  M.mbq = ""
  M.filtreAcik = true
  degisti()
}

export function zincirAc() {
  kapatHepsi()
  M.zincirAcik = true
  degisti()
}

/** Yol üstü menzil kaydırıcısı sürükleniyor mu (sürüklenirken liste yenilenmez). */
export const YMZ = { surukle: false, t: 0, ts: 0 }
