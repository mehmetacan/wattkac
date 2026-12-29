// İstasyonun görünüme göre fiyat hesabı ve kampanya türleri.
import { mesafe } from "@/lib/konum"
import { fold, pretty } from "@/lib/metin"
import { akimOk, type Akim, type Kamp } from "@/motor/kampanya"
import type { Istasyon } from "@/motor/veri"
import { M, motor } from "./depo"
import type { HIst } from "./tipler"

export const HIZLI_KW = 120

export const hizli = (s: Istasyon) => s.hasDc && (s.kw || 0) >= HIZLI_KW

/** İstasyon seçili akım sınıflarından birinde mi: ac, dc (120 kW altı), hpc (DC+). */
export const akimUyar = (akim: ReadonlySet<string>, s: Istasyon) =>
  (akim.has("ac") && s.hasAc) || (akim.has("dc") && s.hasDc && !hizli(s)) || (akim.has("hpc") && hizli(s))

/**
 * Gösterilecek akım türü: yalnızca AC seçiliyse AC, yalnızca DC türleri seçiliyse DC; filtre yoksa
 * istasyonun kendi türü (ikisi de varsa DC).
 */
function akimSec(s: HIst): Akim | null {
  const A = M.f.akim
  if (A.size && !A.has("ac") && s.hasDc) return "dc"
  if (A.size === 1 && s.hasAc) return "ac"
  if (s.hasDc) return "dc"
  return s.hasAc ? "ac" : null
}

/** Uzaklığın ölçüldüğü nokta: aranan yer (yol yokken), konum ya da harita merkezi. */
export const referans = () => (!M.yol && M.yer) || M.me || M.center

/** Mesafenin hangi referans noktasından hesaplandığı: gerçek GPS ile harita merkezini ayırır. */
export function mesafeKaynagi(): "yol" | "yer" | "gps" | "merkez" {
  if (M.yol) return "yol"
  if (M.yer) return "yer"
  return M.me ? "gps" : "merkez"
}

/** Yol üstündeki konum: başlangıçtan uzaklık (yk) ve yoldan sapma (ys), metre. */
function yolKonumu(s: HIst) {
  const yr = M.yol?.m.get(s.id)
  s.yk = yr ? yr[0] - (M.yol?.ilk || 0) : null
  s.ys = yr ? yr[1] : null
}

/** Referans noktasına uzaklık, yol üstü konumu, fiyat ve indirimleri hesaplar. */
export function prep(s: HIst) {
  const K = motor.K
  s.d = mesafe(referans(), s)
  yolKonumu(s)
  s.mode = akimSec(s)
  s.price = K.stationPrice(s, s.mode)
  s.net = K.netDiscount(s)
  s.final = s.net ? s.net.v : (s.price?.v ?? null)
  s.deal = K.bestDeal(s, M.f.uyg)
  if (s.deal && s.final !== null && s.deal.v >= s.final) s.deal = null
  return s
}

export type Turler = { ag: Kamp[]; bk: Kamp[]; uy: Kamp[]; ua: Kamp[] }
const TURLER = new WeakMap<HIst, { surum: number; t: Turler }>()

/**
 * İstasyondaki kampanyalar türlerine göre: ag herkese açık ağ indirimi, bk kart (kartlı uygulama dahil),
 * uy kartsız uygulama, ua bütün uygulama kampanyaları. Motor değişene kadar saklanır.
 */
export function campKinds(s: HIst): Turler {
  const onceki = TURLER.get(s)
  if (onceki && onceki.surum === motor.surum) return onceki.t
  const l = s.camp.filter(c => c.tip === "uygulama" || !s.viaShell?.includes(c))
  const t = {
    ag: l.filter(c => c.tip === "ag" && !motor.K.conditional(c) && akimOk(c, s)),
    bk: l.filter(c => c.tip === "banka" || (c.tip === "uygulama" && !!c.kart)),
    uy: l.filter(c => c.tip === "uygulama" && !c.kart),
    ua: l.filter(c => c.tip === "uygulama"),
  }
  TURLER.set(s, { surum: motor.surum, t })
  return t
}

/** Sıralamaya göre listede gösterilen fiyat ("Kartımla en ucuz"da kartlı fiyat). */
export const gosterilenFiyat = (s: HIst) => (M.sort === "kamp" && s.deal ? s.deal.v : s.final)

export const istUyg = (s: HIst, id: string) => motor.K.uygIdleri(s).has(id)
/** Profildeki çok ağlı uygulamalar (Rotawatt gibi): ağ adı değil, geçtikleri istasyonlar sayılır. */
const cokluUyg = () => motor.K.uygulamalar.filter(a => a.tur === "coklu" && motor.K.profil.uyg.includes(a.id))
/** İstasyon profilde seçilen şarj ağlarından ya da uygulamalardan birine mi ait ("Bana özel"). */
export const stationMine = (s: HIst) =>
  motor.K.agler().some(n => motor.K.agEsit(n, s.brand)) || cokluUyg().some(a => istUyg(s, a.id))
/** Profilde seçilen ağ ve uygulama adları. */
export const benimAdlar = () => [...new Set([...motor.K.agler(), ...cokluUyg().map(a => a.ad)])]

/** İstasyonun aranabilir metni: marka, ad, adres, işletmeci ve tesis. */
const hay = (s: HIst) =>
  (s.hay ??= fold([pretty(s.brand), s.name, s.addr, s.tags?.operator, s.tesis].filter(Boolean).join(" · ")))
export const qWords = (q: string) => fold(q).split(/\s+/).filter(Boolean)
export const qOk = (s: HIst, w: string[]) => {
  const h = hay(s)
  return w.every(x => h.includes(x))
}
