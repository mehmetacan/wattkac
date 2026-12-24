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
  type Akim,
  type IstasyonUygulamasi,
  type Kamp,
  type Uygulama,
} from "@/motor/kampanya"
import { M, degisti, motor } from "./depo"
import type { HIst } from "./tipler"

const DUYG_ANAHTAR = "wk.duyg"
/** Detayda seçilen uygulama (oturum boyunca hatırlanır). */
const DUYG = { v: oku(DUYG_ANAHTAR, "session") || "" }
export function duygSec(id: string) {
  DUYG.v = id
  yaz(DUYG_ANAHTAR, id, "session")
  an("filtre", "detay uygulama")
  M.hesap++
  degisti()
}

/** Varsayılan uygulama: bu oturumda seçilen (burada geçerliyse), kartlı fiyatı veren, profildeki ilk geçerli, yoksa ağın kendi uygulaması. */
function uygSecimi(list: IstasyonUygulamasi[], s: HIst) {
  const K = motor.K
  const ok = list.filter(x => x.ok)
  const profilde = (x: IstasyonUygulamasi) =>
    K.profil.uyg.includes(x.app.id) || (!!x.app.ag && K.agler().some(n => K.agEsit(n, x.app.ag)))
  // Shell sahasındaki Trugo'da kartlı fiyatı veren uygulama: listede yazan fiyat detayda da görünür
  const veren = s.deal && s.viaShell?.includes(s.deal.c) ? s.deal.c.kid : null
  return ok.find(x => x.app.id === DUYG.v) || ok.find(x => x.app.id === veren) || ok.find(profilde) || list[0]
}

const yerKosul = (c: Kamp) => /istasyon/i.test([c.kisa, c.big].join(" "))
const stUygAd = (c: Kamp, a: Uygulama) =>
  c.st.some(x => /uygulama/i.test(x) && new RegExp("\\b" + reEsc(fold(a.ad)) + "\\b").test(fold(x)))

/** Uygulamanın şirketi olan ağın herkese, her istasyonda geçen kendi indirimi mi. */
function agIndirimiGecer(c: Kamp, s: HIst, ag: string) {
  const K = motor.K
  return K.agEsit(c.kurum, ag) && !K.conditional(c) && !seciliKamp(c) && !yerKosul(c) && !K.listeDisi(c, s)
}

/** Başka bir uygulamayla ödenen şarjda geçerli kampanyalar (ödemeyi alan, uygulamanın şirketidir). */
function uygKampanyalari(s: HIst, x: IstasyonUygulamasi) {
  const K = motor.K
  const a = x.app
  const ag = x.tip === "ortak" ? a.ag || null : null
  const agda = (n: string) => !!ag && K.agEsit(n, ag)
  const gecer = (c: Kamp) => {
    if (c.tip === "ag") return !!ag && agIndirimiGecer(c, s, ag)
    if (c.tip === "banka") return c.st.includes(ALL) || c.st.some(agda) || stUygAd(c, a)
    return c.kid === a.id && (c.st.includes(ALL) || c.st.some(n => K.agEsit(n, s.brand) || agda(n)))
  }
  return K.kampanyalar.filter(c => hazir(c) && (c.tip === "uygulama" || gunOk(c)) && gecer(c))
}

/** Seçili uygulamaya göre istasyonun fiyatı (başka uygulamada ağın indirimi yoktur) ve geçerli kampanyalar. */
/** Uygulama yalnızca tek akımda şarj başlatıyorsa (AC/DC'li istasyonda) istasyon o akıma göre gösterilir. */
function akimaGore(s: HIst, s0: HIst, akim: Akim | null | undefined) {
  if (!akim || !s0.hasAc || !s0.hasDc) return
  Object.assign(s, { hasAc: akim === "ac", hasDc: akim === "dc", mode: akim })
  s.price = motor.K.stationPrice(s0, akim)
}

/** İstasyonda doğrulanmış kampanyalar: kendi kampanyaları, herkese açık teklifler, günü olmayan uygulama teklifleri. */
function tumKampanyalar(s: HIst) {
  const genel = motor.K.generalOffers().filter(c => !s.camp.includes(c))
  const gunDisiUyg = (s.gunDisi || []).filter(c => c.tip === "uygulama")
  return [...s.camp.filter(c => !s.viaShell?.includes(c)), ...genel, ...gunDisiUyg].filter(c => !c.kontrol)
}

/** Seçili uygulamaya göre istasyonun fiyatı (başka uygulamada ağın indirimi yoktur) ve geçerli kampanyalar. */
export function detayHazirla(s0: HIst) {
  const uygs = motor.K.uygulamalarOf(s0)
  const secim = uygs.length ? uygSecimi(uygs, s0) : null
  const kendi = !secim || secim.tip === "kendi"
  const s: HIst = kendi ? { ...s0 } : { ...s0, net: null }
  akimaGore(s, s0, secim?.akim)
  const hepsi = tumKampanyalar(s)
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
const kartli = (l: Kamp[]) => l.some(c => c.kart)

/** Detaydaki kampanya bölümleri; listedeki rozet sayıları da buradan sayılır. */
export function gruplar(s: HIst, list: Kamp[]) {
  const P = motor.K.profil
  // Ağın kendi kampanyaları birbiriyle birleşmez: her biri liste fiyatına tek başına uygulanır
  const agl = list.filter(c => c.tip === "ag" && s.net?.c !== c && akimOk(c, s))
  const banks = [...grupla(list.filter(c => c.tip === "banka"))].toSorted(
    (a, b) => +P.banka.includes(b[0]) - +P.banka.includes(a[0]) || oran(b[1]) - oran(a[1]),
  )
  const benim = (l: Kamp[]) => l.some(c => P.uyg.includes(c.kid) || (!!c.kart && P.banka.includes(c.kart)))
  const appList = [...grupla(list.filter(c => c.tip === "uygulama")).values()].toSorted(
    (a, b) => +benim(b) - +benim(a) || oran(b) - oran(a),
  )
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
