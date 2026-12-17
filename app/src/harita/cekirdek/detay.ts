// İstasyon detayının hesapları: hangi uygulamayla şarj edileceği ve o uygulamaya göre geçerli kampanyalar.
import { oku, yaz } from "@/lib/depo"
import { fold, reEsc } from "@/lib/metin"
import { an } from "@/lib/olay"
import {
  ALL,
  akimOk,
  campRate,
  gunOk,
  hazir,
  saatli,
  seciliKamp,
  type IstasyonUygulamasi,
  type Kamp,
  type Uygulama,
} from "@/motor/kampanya"
import { M, degisti, motor } from "./depo"
import type { HIst } from "./tipler"

const DUYG_ANAHTAR = "wk.duyg"
/** Detayda seçilen uygulama (oturum boyunca hatırlanır). */
export const DUYG = { v: oku(DUYG_ANAHTAR, "session") || "" }
export function duygSec(id: string) {
  DUYG.v = id
  yaz(DUYG_ANAHTAR, id, "session")
  an("filtre", "detay uygulama")
  M.hesap++
  degisti()
}

/** Varsayılan uygulama: bu oturumda seçilen (burada geçerliyse), profildeki ilk geçerli, yoksa ağın kendi uygulaması. */
function uygSecimi(list: IstasyonUygulamasi[]) {
  const K = motor.K
  const ok = list.filter(x => x.ok)
  const profilde = (x: IstasyonUygulamasi) =>
    K.profil.uyg.includes(x.app.id) || (!!x.app.ag && K.agler().some(n => K.agEsit(n, x.app.ag)))
  return ok.find(x => x.app.id === DUYG.v) || ok.find(profilde) || list[0]
}

const yerKosul = (c: Kamp) => /istasyon/i.test([c.kisa, c.big].join(" "))
const stUygAd = (c: Kamp, a: Uygulama) =>
  c.st.some(x => /uygulama/i.test(x) && new RegExp("\\b" + reEsc(fold(a.ad)) + "\\b").test(fold(x)))

/** Başka bir uygulamayla ödenen şarjda geçerli kampanyalar (ödemeyi alan, uygulamanın şirketidir). */
function uygKampanyalari(s: HIst, x: IstasyonUygulamasi) {
  const K = motor.K
  const a = x.app
  const ag = x.tip === "ortak" ? a.ag || null : null
  const agda = (n: string) => !!ag && K.agEsit(n, ag)
  const gecer = (c: Kamp) => {
    if (c.tip === "ag")
      return !!ag && K.agEsit(c.kurum, ag) && !K.conditional(c) && !seciliKamp(c) && !yerKosul(c) && !K.listeDisi(c, s)
    if (c.tip === "banka") return c.st.includes(ALL) || c.st.some(agda) || stUygAd(c, a)
    return c.kid === a.id && (c.st.includes(ALL) || c.st.some(n => K.agEsit(n, s.brand) || agda(n)))
  }
  return K.kampanyalar.filter(c => hazir(c) && (c.tip === "uygulama" || gunOk(c)) && gecer(c))
}

/** Seçili uygulamaya göre istasyonun fiyatı (başka uygulamada ağın indirimi yoktur) ve geçerli kampanyalar. */
export function detayHazirla(s0: HIst) {
  const K = motor.K
  const uygs = K.uygulamalarOf(s0)
  const secim = uygs.length ? uygSecimi(uygs) : null
  const kendi = !secim || secim.tip === "kendi"
  const s: HIst = kendi ? { ...s0 } : { ...s0, net: null }
  if (secim?.akim && s0.hasAc && s0.hasDc) {
    Object.assign(s, {
      hasAc: secim.akim === "ac",
      hasDc: secim.akim === "dc",
      mode: secim.akim,
    })
    s.price = K.stationPrice(s0, secim.akim)
  }
  const genel = K.generalOffers().filter(c => !s.camp.includes(c))
  const gunDisiUyg = (s.gunDisi || []).filter(c => c.tip === "uygulama")
  const hepsi = [...s.camp.filter(c => !s.viaShell?.includes(c)), ...genel, ...gunDisiUyg].filter(c => !c.kontrol)
  let here = hepsi
  if (uygs.length >= 2 && secim)
    here = kendi ? hepsi.filter(c => c.tip !== "uygulama" || c.kid === secim.app.id) : uygKampanyalari(s0, secim)
  return { uygs, secim, kendi, s, here }
}

const grupla = (l: Kamp[]) => {
  const m = new Map<string, Kamp[]>()
  for (const c of l) {
    const g = m.get(c.kid)
    if (g) g.push(c)
    else m.set(c.kid, [c])
  }
  return m
}
const oran = (l: Kamp[]) => Math.max(0, ...l.map(c => campRate(c) || 0))

/** Detaydaki kampanya bölümleri; listedeki rozet sayıları da buradan sayılır. */
export function gruplar(s: HIst, list: Kamp[]) {
  const P = motor.K.profil
  // Ağın kendi kampanyaları birbiriyle birleşmez: her biri liste fiyatına tek başına uygulanır
  const agl = list.filter(c => c.tip === "ag" && s.net?.c !== c && akimOk(c, s))
  const banks = [...grupla(list.filter(c => c.tip === "banka"))].sort(
    (a, b) => +P.banka.includes(b[0]) - +P.banka.includes(a[0]) || oran(b[1]) - oran(a[1]),
  )
  const benim = (l: Kamp[]) => l.some(c => P.uyg.includes(c.kid) || (!!c.kart && P.banka.includes(c.kart)))
  const appList = [...grupla(list.filter(c => c.tip === "uygulama")).values()].sort(
    (a, b) => +benim(b) - +benim(a) || oran(b) - oran(a),
  )
  const kartli = (l: Kamp[]) => l.some(c => c.kart)
  return {
    agl,
    banks,
    appKartli: appList.filter(kartli),
    appKartsiz: appList.filter(l => !kartli(l)),
  }
}

export type Sayilar = { uy: number; saat: boolean; bk: number }
const SAYI = new WeakMap<HIst, { anahtar: string; n: Sayilar }>()
/** Listedeki rozetler: detayda "Şarj uygulamasıyla" ve "Banka kartıyla" altındaki satır sayıları. */
export function kampSayilari(s0: HIst): Sayilar {
  const anahtar = `${M.hesap}|${motor.surum}`
  const onceki = SAYI.get(s0)
  if (onceki?.anahtar === anahtar) return onceki.n
  const { s, here } = detayHazirla(s0)
  const g = gruplar(s, here)
  const n = {
    uy: g.agl.length + g.appKartsiz.length,
    saat: g.agl.some(saatli),
    bk: g.appKartli.length + g.banks.length,
  }
  SAYI.set(s0, { anahtar, n })
  return n
}
