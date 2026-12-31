// Kampanyaların istasyona bağlanması ve en iyi fiyatın hesabı (ağ indirimi, kart ve uygulama kampanyaları).
import { fold } from "@/lib/metin"
import type { Baglam, VeriBaglami } from "./baglam"
import { stationPrice } from "./fiyat"
import { agler, profileEmpty } from "./profil"
import {
  ALL,
  KOSUL,
  anda,
  birlesir,
  birlesmez,
  campRate,
  gunOk,
  hazir,
  kampKey,
  modeOk,
  sabitFiyat,
  saatli,
  seciliKamp,
  todayIst,
} from "./kural"
import { uygVar } from "./uygulama"
import type { Hesap, Indirim, KIst, Kamp } from "./tipler"

const kosulMetni = (c: Kamp) => [c.det, c.kosul].join(" ")
const aracDisi = (b: Baglam, c: Kamp) => !!c.arac?.length && !c.arac.includes(b.profil.arac)

/** Ağ kampanyası herkese kendiliğinden uygulanmıyor mu (araç, üyelik, abonelik vb. koşul). */
export function conditional(b: Baglam, c: Kamp) {
  if (c.arac?.length) return aracDisi(b, c)
  if (typeof c.herkese === "boolean") return !c.herkese
  return KOSUL.test(kosulMetni(c))
}
/** Kampanya metnindeki koşul; metin değişmediğinden kampanya başına bir kez aranır (her istasyonda sorulur). */
const kosulluMetin = new WeakMap<Kamp, boolean>()
function metniKosullu(c: Kamp) {
  let v = kosulluMetin.get(c)
  if (v === undefined) {
    v = KOSUL.test(kosulMetni(c).replace(/seçili (şarj )?ağ\S*/gi, ""))
    kosulluMetin.set(c, v)
  }
  return v
}
/** Kart kampanyasında kullanıcıyı dışarıda bırakan koşul var mı ("seçili ağlarda" koşul sayılmaz). */
const bankCond = (b: Baglam, c: Kamp) => aracDisi(b, c) || metniKosullu(c)

/** Her ağda geçerli, doğrulanmış ve bugün geçerli kart / uygulama kampanyaları. */
export const generalOffers = (b: VeriBaglami) =>
  b.kampanyalar.filter(c => (c.tip === "banka" || c.tip === "uygulama") && c.st.includes(ALL) && hazir(c) && gunOk(c))

const secildi = (liste: string[], id: string) => !liste.length || liste.includes(id)
function profileUyar(b: Baglam, c: Kamp) {
  if (c.tip === "ag") return true
  if (c.tip === "banka") return secildi(b.profil.banka, c.kid)
  return c.kart ? secildi(b.profil.banka, c.kart) : secildi(b.profil.uyg, c.kid)
}

/** İstasyonda geçerli kampanyalar; profil doluysa kullanıcının kart ve uygulamalarıyla sınırlı. */
export function stationOffers(b: Baglam, s: KIst) {
  const own = s.camp || []
  const all = [...own, ...generalOffers(b).filter(c => !own.includes(c))]
  return profileEmpty(b) ? all : all.filter(c => profileUyar(b, c))
}

const shelldenGelen = (s: KIst, c: Kamp) => !!s.viaShell?.includes(c)

/** Ağ kampanyasıyla kWh fiyatı; kampanya bu istasyonda kesin geçerli değilse null. */
function agIndirimi(b: Baglam, s: Hesap, c: Kamp, liste: number): Indirim | null {
  const gecerli = seciliKamp(c) ? s.sk.includes(kampKey(c)) : !conditional(b, c)
  if (!gecerli || shelldenGelen(s, c)) return null
  const sf = sabitFiyat(c, s.price?.kind || s.mode)
  if (sf && sf < liste) return { v: sf, r: 1 - sf / liste, c }
  const r = campRate(c)
  return r && modeOk(c, s) ? { v: liste * (1 - r), r, c } : null
}

/** Ağın kendi indirimi: yalnızca geçerli olduğu kesin bilinen istasyonlarda; birden çoksa en ucuzu. */
export function netDiscount(b: Baglam, s: Hesap): Indirim | null {
  if (!s.price) return null
  let best: Indirim | null = null
  for (const c of s.camp) {
    if (c.tip !== "ag") continue
    const x = agIndirimi(b, s, c, s.price.v)
    if (x && (!best || x.v < best.v)) best = x
  }
  return best
}

/** Kartla: ağın indirimi varsa kart indirimi onun üzerine uygulanır (kart kampanyası "birleşmez" demiyorsa). */
export function cardPrice(s: Hesap, c: Kamp, r: number) {
  const ek = !!s.net && !birlesmez(c)
  const taban = ek && s.net ? s.net.v : (s.price?.v ?? 0)
  return { v: taban * (1 - r), ek }
}

/** Uygulamayla: liste fiyatına uygulanır (kampanya "birleşir" demiyorsa); fiyata zaten işlenmişse (uyg_dahil) uygulanmaz. */
export function appPrice(b: VeriBaglami, s: Hesap, c: Kamp, r: number) {
  const liste = s.price?.v ?? 0
  if (b.tarifeBul(s.brand)?.uyg_dahil === c.kid) return { v: liste, ek: false }
  const ek = !!s.net && birlesir(c)
  return { v: (ek && s.net ? s.net.v : liste) * (1 - r), ek }
}

/** Kart ya da uygulama kampanyasıyla fiyat; burada geçmiyorsa null. */
function teklifFiyati(b: Baglam, s: Hesap, c: Kamp, r: number) {
  // Shell sahasındaki Trugo: Shell Recharge uygulamasıyla ödenince uygulamanın kampanyası liste fiyatına uygulanır
  // (14,98 → 7,49); Trugo'nun kendi indirimi ve Shell'in öbür kampanyaları geçmez
  if (shelldenGelen(s, c)) return c.tip === "uygulama" ? { v: (s.price?.v ?? 0) * (1 - r), ek: false } : null
  return c.tip === "uygulama" ? appPrice(b, s, c, r) : cardPrice(s, c, r)
}

/** Verilen kart ve uygulama kampanyalarından en düşük fiyatı vereni. */
function enIyi(b: Baglam, s: Hesap, l: Kamp[]): Indirim | null {
  if (!s.price) return null
  let best: Indirim | null = null
  for (const c of l) {
    if (c.tip === "ag") continue
    const r = campRate(c)
    if (!r || bankCond(b, c)) continue
    const k = teklifFiyati(b, s, c, r)
    if (!k) continue
    if (!best || k.v < best.v) best = { v: k.v, r, c, ek: k.ek }
  }
  return best
}

type Acik = ReadonlySet<string>
const uygulamasiVar = (b: Baglam, c: Kamp, acik: Acik) => acik.has(c.kid) || uygVar(b, c.kid)

/**
 * Profildeki kart ya da uygulama kampanyasıyla en düşük fiyat. acik (haritada seçili uygulamalar) verilirse uygulama
 * kampanyası yalnızca o uygulama seçiliyse sayılır: kartı olması yetmez.
 */
export function bestDeal(b: Baglam, s: Hesap, acik?: Acik) {
  const l = stationOffers(b, s)
  if (!acik || profileEmpty(b)) return enIyi(b, s, l)
  return enIyi(
    b,
    s,
    l.filter(c => c.tip !== "uygulama" || uygulamasiVar(b, c, acik)),
  )
}

/** Kullanıcıda olmayan bir uygulamayı yüklerse, elindeki kartla geçerli en düşük fiyat. */
export const appDeal = (b: Baglam, s: Hesap, acik: Acik) =>
  enIyi(
    b,
    s,
    s.camp.filter(
      c => c.tip === "uygulama" && !uygulamasiVar(b, c, acik) && (!c.kart || b.profil.banka.includes(c.kart)),
    ),
  )

const saatliListe = (p: unknown) => (p && typeof p === "object" && "saatli_liste" in p ? p.saatli_liste : null)

/**
 * Saat bazlı ağ kampanyası (ör. gece tarifesi) ağın tarifesinde bir istasyon listesine bağlıysa (saatli_liste)
 * yalnızca o listedeki istasyonlarda (tz) geçerlidir.
 */
export function listeDisi(b: VeriBaglami, c: Kamp, s: { tz?: string[] | null }) {
  if (c.tip !== "ag" || !saatli(c)) return false
  const x = b.tarifeBul(c.kurum)
  const l = saatliListe(x?.dc) || saatliListe(x?.ac) || null
  return typeof l === "string" && !(s.tz || []).includes(l)
}

/** Ağın kampanyalarının bugünkü ayrımı (istasyona değil güne bağlı): aynı ağın binlerce istasyonunda bir kez hesaplanır. */
type GunAyrimi = { g: string; disi: Kamp[]; bugun: Set<Kamp> }
const GUN_AYRIMI = new WeakMap<Kamp[], GunAyrimi>()
function gunAyrimi(tum: Kamp[]): GunAyrimi {
  const g = todayIst()
  let a = GUN_AYRIMI.get(tum)
  if (a?.g !== g) {
    const hz = tum.filter(hazir)
    a = { g, disi: hz.filter(c => !gunOk(c)), bugun: new Set(hz.filter(gunOk)) }
    GUN_AYRIMI.set(tum, a)
  }
  return a
}

/** İstasyona bugün geçerli kampanyaları bağlar; Shell sahasındaki Trugo istasyonu Shell kampanyalarını da alır. */
export function enrich(b: VeriBaglami, s: KIst) {
  const tum = b.agKampanyalari(s.brand)
  const ag = gunAyrimi(tum)
  s.sk = s.sk || []
  s.gunDisi = [...ag.disi]
  const gecerli = (a: GunAyrimi, c: Kamp) => a.bugun.has(c) && !listeDisi(b, c, s)
  s.camp = tum.filter(c => gecerli(ag, c) && (!seciliKamp(c) || s.sk.includes(kampKey(c))))
  s.viaShell = []
  if (/trugo/i.test(s.brand) && /shell/i.test(fold([s.name, s.addr].join(" ")))) {
    s.shellTrugo = true
    const shell = b.agKampanyalari("Shell Recharge")
    const sa = gunAyrimi(shell)
    s.viaShell = shell.filter(c => gecerli(sa, c) && !s.camp.includes(c))
    s.camp = [...s.camp, ...s.viaShell]
  }
}

/**
 * Rota planlamada istasyonun DC fiyatı: liste, ağ indirimi ve profildeki kart / uygulama kampanyası. ms: istasyona varış
 * anı; gün ve saat kuralları (salı indirimi, gece tarifesi, kampanyanın son günü) o ana göre sayılır.
 */
export const rotaFiyat = (b: Baglam, s: KIst, ms: number) => anda(ms, () => andakiFiyat(b, s))

function andakiFiyat(b: Baglam, s: KIst) {
  const x: Hesap = { ...s, mode: "dc", price: stationPrice(b.tarifeBul, s, "dc") }
  if (!x.price) return null
  enrich(b, x)
  x.net = netDiscount(b, x)
  const deal = profileEmpty(b) ? null : bestDeal(b, x)
  let v = x.net ? x.net.v : x.price.v
  let c: Kamp | null = x.net ? x.net.c : null
  if (deal && deal.v < v) {
    v = deal.v
    c = deal.c
  }
  return { v, liste: x.price.v, c }
}

const kapsar = (c: Kamp, aglar: string[]) => c.st.includes(ALL) || c.st.some(s => aglar.includes(s))

function bankaUyar(b: Baglam, c: Kamp, aglar: string[]) {
  if (b.profil.banka.length && !b.profil.banka.includes(c.kid)) return false
  return !aglar.length || kapsar(c, aglar)
}
function uygulamaUyar(b: Baglam, c: Kamp, aglar: string[]) {
  const P = b.profil
  if (c.kart && P.banka.length && !P.banka.includes(c.kart)) return false
  return P.uyg.includes(c.kid) || kapsar(c, aglar) || (!P.uyg.length && !P.ag.length)
}

/** Araca ya da ile özel kampanyada profildeki araç ve il (seçiliyse) listede olmalı. */
function aracVeIlUyar(P: Baglam["profil"], c: Kamp) {
  if (c.arac?.length && P.arac && !c.arac.includes(P.arac)) return false
  return !(c.iller?.length && P.il && !c.iller.includes(P.il))
}

/** Kampanya profile uyuyor mu ("Bana uyanlar" ve profildeki sayı). */
export function kampUyar(b: Baglam, c: Kamp) {
  if (!aracVeIlUyar(b.profil, c)) return false
  if (profileEmpty(b)) return true
  const aglar = agler(b).map(b.agAdi)
  if (c.tip === "banka") return bankaUyar(b, c, aglar)
  if (c.tip === "uygulama") return uygulamaUyar(b, c, aglar)
  return aglar.length ? kapsar(c, aglar) : true
}
