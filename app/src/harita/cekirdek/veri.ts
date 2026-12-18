// Verinin yüklenmesi (kampanyalar, tarifeler, uygulamalar, istasyonlar) ve bağlantıdaki seçimler (#kamp=…, #ist=…).
import { an } from "@/lib/olay"
import { istasyonlariParcaliOku, type Istasyon, type IstasyonDosyasi } from "@/motor/istasyon"
import { motorKur, profilOku } from "@/motor/kampanya"
import { motorDosyalari, type MotorDosyalari } from "@/lib/veri"
import { M, PAGE, degisti, motor, motorAyarla, setMsg, veri } from "./depo"
import { isaretleriSil } from "./isaret"
import { kampBul, kampId, kampIdler } from "./kampanya"
import { selectStation } from "./secim"
import { odak, refresh } from "./suzme"
import type { HIst } from "./tipler"
import { yolHazirla } from "./yolHesap"

export const HASH = { kamp: "", ist: "" }
export function readHash() {
  const p = new URLSearchParams(location.hash.slice(1))
  HASH.kamp = (p.get("kamp") || "").slice(0, 80)
  HASH.ist = (p.get("ist") || "").slice(0, 120)
}
export function writeHash() {
  const h = M.f.kamp ? "#kamp=" + encodeURIComponent(M.f.kamp) : ""
  if (h !== location.hash && !(h === "" && !location.hash))
    history.replaceState(null, "", h || location.pathname + location.search)
}

const DENEME = 3
const DENEME_ARASI_MS = 1500
/** İstasyon dosyasını bir kez ister (ilk denemeden sonra önbelleği atlar); alınamazsa nedenini M.statikHata'ya yazar. */
async function istasyonDosyasi(deneme: number) {
  try {
    const r = await fetch("/istasyonlar.json", { cache: deneme ? "reload" : "default" })
    const j = (r.ok ? await r.json() : null) as IstasyonDosyasi | null
    if (j?.istasyonlar?.length) return j
    M.statikHata = "HTTP " + r.status
  } catch (e) {
    M.statikHata = (e as Error).name || "hata"
  }
  return null
}

const bekle = (ms: number) => new Promise(r => setTimeout(r, ms))
type Zamanlayici = { yield?: () => Promise<void> }
/** Sıradaki dokunuş/çizim işlensin diye ana iş parçacığı kısa süre bırakılır. */
const anaIsParcacigi = () => (globalThis as { scheduler?: Zamanlayici }).scheduler?.yield?.() ?? bekle(0)

/** İstasyon dosyası büyük: zayıf bağlantıda yarıda kalabilir. Artan aralıklarla 3 kez denenir. */
async function loadStatic(deneme = 0): Promise<IstasyonDosyasi | null> {
  if (veri.statik) return veri.statik
  if (deneme >= DENEME) return null
  if (deneme) await bekle(deneme * DENEME_ARASI_MS)
  const j = await istasyonDosyasi(deneme)
  return j ? (veri.statik = j) : loadStatic(deneme + 1)
}

/** Kampanya motoru kurulur; kampanya rozetleri ve fiyatlar baştan hesaplanır. */
function motoruKur(d: MotorDosyalari) {
  motorAyarla(motorKur(d.kamp, d.tar, d.uyg, profilOku()))
  kampIdler()
  isaretleriSil()
}

let motorP: Promise<void> | null = null
/** Kampanya, tarife ve uygulama verisi (istasyonlardan önce: marka eşleştirmesi ve fiyatlar bunlarla). */
export function motorYukle() {
  motorP ??= motorDosyalari().then(d => {
    motoruKur(d)
    // Bağlantıdaki kampanya bulunamazsa süresi dolmuş sayılır
    if (HASH.kamp) {
      const c = kampBul(HASH.kamp)
      if (c) M.f = { ...M.f, kamp: kampId(c) }
      else M.kampYok = true
    }
    degisti()
  })
  return motorP
}

/** Profil motorun üzerinde değişti (ilk kurulum): profile bağlı rozetler ve fiyatlar yeniden hesaplanır. */
export function profilDegisti() {
  motorAyarla(motor.K)
  isaretleriSil()
  if (!M.yuklendi) return degisti()
  M.shown = PAGE
  refresh()
}

/** Bölüm yeniden göründü: profil başka bölümde değiştiyse rozetler ve fiyatlar yeniden hesaplanır. */
export function profilEsitle() {
  if (motorP && motor.K.profilEsitle()) profilDegisti()
}

const YENIDEN_DENE_MS = 20_000
const YENIDEN_EN_COK = 6
let statikZaman = 0
/** İstasyon dosyası alınamadıysa 20 sn arayla (en çok 6 kez) yeniden denenir. */
function statikYenidenDene(n = 0) {
  clearTimeout(statikZaman)
  if (n >= YENIDEN_EN_COK) return
  statikZaman = window.setTimeout(async () => {
    if (!(await loadStatic())) return statikYenidenDene(n + 1)
    void loadAll()
    an("istasyon_verisi_duzeldi", String(n + 1))
  }, YENIDEN_DENE_MS)
}

const hesapAlanlari = (s: Istasyon): HIst =>
  Object.assign(s, {
    d: 0,
    mode: null,
    price: null,
    net: null,
    final: null,
    deal: null,
    yk: null,
    ys: null,
  })

export async function loadAll() {
  setMsg("İstasyonlar yükleniyor…")
  // İki dosya paralel istenir; marka eşleştirmesi motoru beklediği için okuma ikisi de gelince başlar
  const [st] = await Promise.all([loadStatic(), motorYukle()])
  if (!st) {
    an("istasyon_verisi_hata", M.statikHata || "")
    setMsg("İstasyon verisi alınamadı. Bağlantını kontrol edip tekrar dene.", true, true)
    statikYenidenDene()
    return
  }
  // Ana iş parçacığı arada bırakılır: sayfa yüklenirken dokunuşlar (menü, sekme) beklemeden işlenir
  M.all = (await istasyonlariParcaliOku(st, motor.K.brandOf, anaIsParcacigi)).map(hesapAlanlari)
  for (const s of M.all) motor.K.enrich(s)
  await anaIsParcacigi()
  M.byId = new Map(M.all.map(s => [s.id, s]))
  veri.cevreVar = M.all.some(s => s.y)
  M.yuklendi = true
  if (M.yol) yolHazirla(M.yol)
  setMsg(M.kampYok ? "Bu kampanyanın süresi dolmuş ya da kampanya kaldırılmış." : "")
  M.kampYok = false
  refresh()
  odak(false)
  if (HASH.ist && M.byId.has(HASH.ist)) selectStation(HASH.ist)
}
