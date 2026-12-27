// Bir istasyonda şarj başlatılabilen uygulamalar ve kullanıcının uygulamalarıyla erişebildiği ağlar.
import { fold, tarKey } from "@/lib/metin"
import type { Baglam, VeriBaglami } from "./baglam"
import { agler, appNet, uygSecenek } from "./profil"
import type { Akim, IstasyonUygulamasi, KIst, Uygulama } from "./tipler"

/** İki ağ adı aynı ağı mı gösteriyor (yazım farkı ya da aynı tarife kaydı). */
export function agEsit(b: VeriBaglami, x?: string, y?: string) {
  if (!x || !y) return false
  if (x === y || tarKey(x) === tarKey(y)) return true
  const t = b.tarifeBul(x)
  return !!t && t === b.tarifeBul(y)
}

const DESEN = new Map<string, RegExp | null>()
function desenAl(d: string) {
  if (!DESEN.has(d)) {
    let r: RegExp | null = null
    try {
      r = new RegExp(d)
    } catch {
      r = null
    }
    DESEN.set(d, r)
  }
  return DESEN.get(d) ?? null
}
/** Uygulamanın ağı yalnızca adı desene uyan istasyonlarda sunuyorsa (ad_desen) istasyon uyuyor mu. */
export function desenOk(d: string | undefined, s: Pick<KIst, "name" | "addr">) {
  if (!d) return true
  return !!desenAl(d)?.test(fold([s.name, s.addr].join(" ")))
}

const akimAl = (a?: string): Akim | null => (a === "ac" || a === "dc" ? a : null)

/** İstasyonda kullanılabilen uygulamalar; ilki ağın kendi uygulamasıdır (verisi yoksa örtük kayıt). */
export function uygulamalarOf(b: VeriBaglami, s: KIst): IstasyonUygulamasi[] {
  if (!s?.brand) return []
  const own = b.uygulamalar.find(a => a.tur !== "coklu" && agEsit(b, a.ag, s.brand))
  const ortuk: Uygulama = {
    id: "ag:" + tarKey(s.brand),
    ad: s.brand,
    ag: s.brand,
    tur: "ag",
    ortuk: true,
  }
  const out: IstasyonUygulamasi[] = [{ app: own || ortuk, tip: "kendi", akim: null, ok: true }]
  for (const a of b.uygulamalar) {
    const u = a === own ? null : ortakUygulama(b, a, s)
    if (u) out.push(u)
  }
  return out
}

/** Başka bir uygulama bu istasyonun ağında geçerliyse kaydı; akım türüyle sınırlıysa istasyonda o akım olmalı. */
function ortakUygulama(b: VeriBaglami, a: Uygulama, s: KIst): IstasyonUygulamasi | null {
  const m = a.aglar?.find(x => agEsit(b, x.ag, s.brand) && desenOk(x.ad_desen, s))
  if (!m) return null
  const akim = akimAl(m.akim)
  const ok = !akim || (akim === "dc" ? !!s.hasDc : !!s.hasAc)
  return { app: a, tip: a.tur === "coklu" ? "coklu" : "ortak", akim, ok }
}

const UYGULAMA_IDLERI = new WeakMap<VeriBaglami, WeakMap<KIst, Set<string>>>()
/** İstasyonda gerçekten kullanılabilen (örtük olmayan) uygulamaların kimlikleri. */
export function uygIdleri(b: VeriBaglami, s: KIst) {
  let onbellek = UYGULAMA_IDLERI.get(b)
  if (!onbellek) UYGULAMA_IDLERI.set(b, (onbellek = new WeakMap()))
  let x = onbellek.get(s)
  if (!x) {
    x = new Set(
      uygulamalarOf(b, s)
        .filter(o => o.ok && !o.app.ortuk)
        .map(o => o.app.id),
    )
    onbellek.set(s, x)
  }
  return x
}

export const uygBul = (b: VeriBaglami, id: string) => b.uygulamalar.find(a => a.id === id) || null

/** Kullanıcının uygulamaları: profilde seçilenler ve seçilen ağların kendi uygulamaları. */
export function benimUyg(b: Baglam) {
  const m = new Set(b.profil.uyg)
  const ag = agler(b)
  for (const a of b.uygulamalar) if (a.ag && ag.some(n => agEsit(b, n, a.ag))) m.add(a.id)
  return m
}

/** Uygulama kullanıcıda var mı: profilde seçili ya da seçtiği ağın kendi uygulaması. */
export const uygVar = (b: Baglam, id: string) =>
  b.profil.uyg.includes(id) || agler(b).some(n => agEsit(b, n, uygBul(b, id)?.ag))

/** Kullanıcının uygulamalarıyla profilde seçmediği hangi ağlarda şarj edebildiği: [uygulama adı, ağlar]. */
export function dolasimAglar(b: Baglam) {
  const ag = agler(b)
  const out: [string, string[]][] = []
  const disarida = (x: string) => !ag.some(n => agEsit(b, n, x)) && !b.profil.agx.some(n => agEsit(b, n, x))
  for (const id of benimUyg(b)) {
    const a = uygBul(b, id)
    if (!a) continue
    const l = (a.aglar || [])
      .filter(x => disarida(x.ag))
      .map(x => x.ag + (x.akim ? ` (yalnızca ${x.akim.toUpperCase()})` : ""))
    if (l.length) out.push([a.ad, l])
  }
  return out
}

/** "Yalnızca kullandığım ağlar" özeti: profildeki ağ ve uygulama adları, uygulamalarla gelen ek ağ sayısı. */
export function agOzet(b: Baglam) {
  const ag = agler(b).filter(n => !appNet(b, n))
  const uy = uygSecenek(b)
    .filter(u => b.profil.uyg.includes(u.id))
    .map(u => u.name)
  const ek = new Set(dolasimAglar(b).flatMap(([, l]) => l.map(x => x.replace(/ \(.*\)$/, "")))).size
  return { bos: !ag.length && !uy.length, adlar: [...ag, ...uy], ek }
}

/** Rota planlamadaki "yalnızca kullandığım ağlar ve uygulamalar" süzgeci. */
export function kullandigim(b: Baglam) {
  const ag = agler(b)
  const uy = benimUyg(b)
  const onbellek = new Map<string, boolean>()
  const benim = (marka: string) => {
    let v = onbellek.get(marka)
    if (v === undefined) {
      v = ag.some(n => agEsit(b, n, marka))
      onbellek.set(marka, v)
    }
    return v
  }
  const cikarilan = (marka: string) => b.profil.agx.some(n => agEsit(b, n, marka)) && !benim(marka)
  return (s: KIst) =>
    !cikarilan(s.brand) && (benim(s.brand) || (uy.size > 0 && [...uygIdleri(b, s)].some(id => uy.has(id))))
}
