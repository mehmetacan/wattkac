// Durak seçimi: yol üzerindeki adaylar ve varış şarjları (%5 adımlı) üzerinde en düşük maliyetli yol (dinamik programlama).
// "ucuz" planda maliyet TL ağırlıklı, "hızlı" planda dakika ağırlıklı.
import { yerMaskesi } from "@/lib/cevre"
import { mesafe } from "@/lib/konum"
import { avmAcik, avmMi } from "./avm"
import { at, net, sure, tepe, tt } from "./enerji"
import { MOLA, type Aday, type Alt, type Durak, type Durum, type Plan, type Tur } from "./tipler"

/** Durakta şarja hazırlanma (kablo, ödeme), dk. */
const HAZ = 6
/** Durakta en az eklenecek şarj, %. */
const EN_AZ = 10
/** Şarj kaybı çarpanı. */
const KAYIP = 1.06
/** Zorlanan ya da alternatif istasyona en az bu şarjla varılmalı, %. */
const ERIS = 5
/** Mola yerinin çevresi, m: il merkezi için geniş (dinlenme tesisleri şehrin dışındadır). */
const cap = (tur?: string) => (tur === "İl" ? 25_000 : 10_000)
/** Uğranması gereken yerlerin maskesi: mola yeri ya da yalnızca saati söylendiyse tek koşul, o yerdeki ya da saatteki durak. */
const gereken = (D: Durum) => (D.mola ? 1 : D.bir || Number(D.saat !== undefined))
/** İstasyonun karşıladığı koşullar (gereken ile aynı maske). */
function karsilar({ mola, saat, bir = 0, zincir }: Durum, s: Aday["s"]) {
  const var_ = yerMaskesi(s, zincir) & bir
  if (!mola) return bir ? var_ : Number(saat !== undefined)
  return var_ === bir && mesafe(mola, s) <= cap(mola.tur) ? 1 : 0
}
/** Yola çıkar çıkmaz yemek ya da kahve molası verilmez: istenen yer yolun bu kadarından sonra aranır, m. */
const BAS_M = 30_000
export const molaBasi = (L: number) => Math.min(BAS_M, L * 0.15)
/** İstenen yer sayılmayan aday: kişinin eklemediği, yolun başındaki. */
const erken = (D: Durum, x: Aday) => !!D.bir && !D.mola && !D.zorla.has(x.s.id) && x.pos < molaBasi(D.y.L)
const molada = (v: number) => v >= MOLA[0] && v <= MOLA[1]

/** her: istenen yere MOLA aralığı dışında varılsa da uğranmış sayılır. */
type Gevseme = { gev?: boolean; dusuk?: boolean; siG?: number; her?: boolean }
/** ek: duraklarda geçen süre, dk. */
type Hal = {
  c: number
  tl: number
  ek: number
  onc: [number, number] | null
  var?: number
  kwh?: number
  sarjDk?: number
}
type Son = { c: number; tl: number; onc: [number, number]; var: number }

type Baglam = {
  D: Durum
  tur: Tur
  g: Gevseme
  ad: Aday[]
  n: number
  kwh: number
  si: number
  sx: number
  sa: number
  Ep: number[]
  /** Adayların karşıladığı koşullar. */
  yer: number[]
  menzil: number
  /** Şarj gücüne göre doluluk-süre tablosu. */
  sureT: (kw: number) => number[]
  /** S[i]: i. noktadan (0 başlangıç, n+1 varış) çıkış şarjına ve o ana dek uğranan yerlere (halAnahtari) göre en iyi hal. */
  S: Map<number, Hal>[]
  son: Son | null
}

/** Hal anahtarı: çıkış şarjı (0–100) ve uğranan istenen yerlerin maskesi (Durum.bir) tek sayıda. */
const KAT = 1000
const halAnahtari = (sarj: number, ugranan: number) => ugranan * KAT + sarj
const sarji = (k: number) => k % KAT
const ugradigi = (k: number) => Math.floor(k / KAT)

function baglam(D: Durum, tur: Tur, ex: Set<string>, g: Gevseme): Baglam {
  const { a, en, ay } = D
  const kwh = net(a)
  const tp = tepe(a)
  const ad = D.ad.filter(x => !D.haric.has(x.s.id) && !ex.has(x.s.id))
  const TS = new Map<number, number[]>()
  const sureT = (kw: number) => {
    const t = TS.get(kw) ?? sure(tp, kwh, kw)
    TS.set(kw, t)
    return t
  }
  const S: Map<number, Hal>[] = Array.from({ length: ad.length + 2 }, () => new Map())
  S[0].set(ay.s0, { c: 0, tl: 0, ek: 0, onc: null })
  return {
    D,
    tur,
    g,
    ad,
    n: ad.length,
    kwh,
    si: g.siG ?? ay.si,
    sx: g.gev ? 100 : ay.sx,
    sa: Math.min(ay.sa, ay.sm),
    Ep: ad.map(x => at(en.E, x.pos)),
    yer: ad.map(x => (erken(D, x) ? 0 : karsilar(D, x.s))),
    menzil: (kwh / (en.taban * 0.7)) * 1000 * 1.3,
    sureT,
    S,
    son: null,
  }
}

const ucMu = (C: Baglam, i: number) => i === 0 || i === C.n + 1
function pos(C: Baglam, i: number) {
  if (i === 0) return 0
  return i === C.n + 1 ? C.D.y.L : C.ad[i - 1].pos
}
function Eof(C: Baglam, i: number) {
  if (i === 0) return 0
  const E = C.D.en.E
  return i === C.n + 1 ? E[E.length - 1] : C.Ep[i - 1]
}
/** Adaya sapmanın enerjisi, kWh. */
const sapmaE = (en: Durum["en"], x: Aday) => (x.det / 1000) * en.taban * 0.85 * en.gOrt
const detE = (C: Baglam, i: number) => (ucMu(C, i) ? 0 : sapmaE(C.D.en, C.ad[i - 1]))
const zor = (C: Baglam, i: number) => i > 0 && i <= C.n && C.D.zorla.has(C.ad[i - 1].s.id)

/** i noktasından d şarjla çıkınca j noktasına varış şarjı. */
const varis = (C: Baglam, i: number, d: number, j: number) =>
  d - ((Eof(C, j) - Eof(C, i) + detE(C, i) / 2 + detE(C, j) / 2) / C.kwh) * 100

/** j durağına varışta en az şarj: düşük başlangıçta ilk durakta yarı başlangıç, zorlananda ERIS. */
function altSinir(C: Baglam, i: number, j: number) {
  const s0 = C.D.ay.s0
  if (i === 0 && C.g.dusuk) return Math.min(C.si, Math.max(1, Math.floor(s0 / 2)))
  return zor(C, j) ? Math.min(C.si, ERIS) : C.si
}

/** j durağına istenen mola saatinde mi varılıyor; ek: önceki duraklarda geçen süre, dk. */
function zamaninda({ D, ad }: Baglam, j: number, ek: number) {
  if (D.saat === undefined) return true
  const t = D.ay.t0 + (at(D.en.T, ad[j - 1].pos) + ek * 60) * 1000
  return Math.abs(t - D.saat) <= (D.pay ?? 0) * 60_000
}

/** j durağında v şarjla uğranmış sayılan istenen yerler; kişinin kendi eklediği durakta aralığa bakılmaz. */
const ugranan = (C: Baglam, j: number, v: number, ek: number) =>
  (C.g.her || molada(v) || zor(C, j)) && zamaninda(C, j, ek) ? C.yer[j - 1] : 0

/** j durağına v şarjla varılabilir mi: tercihlerdeki aralıkta, zorlananda ya da istenen yerde mola aralığında. */
function varilir(C: Baglam, [i, , st]: [number, number, Hal], j: number, v: number) {
  if (molada(v) && ugranan(C, j, v, st.ek)) return true
  const serbest = zor(C, j) || (C.g.her && C.D.mola && C.yer[j - 1])
  return v >= altSinir(C, i, j) && (v <= C.sx || !!serbest)
}

/** Durakta şarj edilecek hedefler: alt sınırdan üst sınıra %5 adımla; "olağan"ın üstü cezalıdır. */
function hedefler(C: Baglam, v: number) {
  const ay = C.D.ay
  const olagan = Math.max(ay.sm, Math.ceil(v / 5) * 5)
  // Aralık zaten gevşetildiyse fazladan kısa bir durak yerine tam doldurulabilir
  const yukari = ay.es ? Math.max(olagan, C.g.gev ? 100 : 90) : olagan
  const ust = C.g.siG != null ? 100 : yukari
  const alt = Math.min(100, Math.max(C.sa, Math.ceil((v + EN_AZ) / 5) * 5))
  return { olagan, alt, ust: Math.min(100, Math.max(ust, alt)) }
}

type Sarj = { x: Aday; kw: number; tl: number; dk: number; fazla: number }
const maliyet = (tur: Tur, s: Sarj) =>
  tur === "ucuz"
    ? s.tl + (s.x.f ? 0 : s.kw * 1.5) + s.dk * 1.5 + 100 + s.fazla * 3
    : s.dk + 10 + s.tl * 0.002 + s.fazla * 0.2

/** j durağında v şarjla varıp her hedefe şarj etmeyi dener; daha ucuz hali saklar. */
function durakta(C: Baglam, kaynak: [number, number, Hal], j: number, v: number) {
  const [i, k, st] = kaynak
  const x = C.ad[j - 1]
  const T = C.sureT(x.kw)
  const h = hedefler(C, v)
  const yerler = ugradigi(k) | ugranan(C, j, v, st.ek)
  for (let t = h.alt; t <= h.ust; t += 5) {
    const sh = tt(T, t) - tt(T, Math.min(99.9, v))
    const kw = ((t - v) / 100) * C.kwh * KAYIP
    const tl = kw * x.v
    const c = st.c + maliyet(C.tur, { x, kw, tl, dk: sh * 60 + x.detDk + HAZ, fazla: Math.max(0, t - h.olagan) })
    const a = halAnahtari(t, yerler)
    const o = C.S[j].get(a)
    const ek = st.ek + sh * 60 + x.detDk + HAZ
    if (!o || c < o.c) C.S[j].set(a, { c, tl: st.tl + tl, ek, onc: [i, k], var: v, kwh: kw, sarjDk: sh * 60 })
  }
}

/** Varışa v şarjla ulaşan yol, sınırı karşılıyorsa, istenen yerlere uğradıysa ve öncekinden ucuzsa en iyi varış olur. */
function vardi(C: Baglam, [i, k, st]: [number, number, Hal], v: number) {
  if (ugradigi(k) !== gereken(C.D) || v < C.D.ay.sv) return
  if (!C.son || st.c < C.son.c) C.son = { c: st.c, tl: st.tl, onc: [i, k], var: v }
}

/** i noktasından k haliyle (şarj, uğranan yerler) çıkışın menzil içindeki tüm sonraki noktalara geçişi. Zorlanan durak atlanamaz. */
function ilerlet(C: Baglam, i: number, k: number, st: Hal) {
  const d = sarji(k)
  for (let j = i + 1; j <= C.n + 1; j++) {
    if (pos(C, j) - pos(C, i) > C.menzil) return
    const v = varis(C, i, d, j)
    if (j === C.n + 1) return vardi(C, [i, k, st], v)
    if (varilir(C, [i, k, st], j, v)) durakta(C, [i, k, st], j, v)
    if (zor(C, j)) return
  }
}

/** En iyi varıştan geriye durakları toplar. */
function duraklar(C: Baglam, son: Son): Durak[] {
  const dur: Durak[] = []
  let [i, k] = son.onc
  while (i > 0) {
    const st = C.S[i].get(k)
    const x = C.ad[i - 1]
    if (!st?.onc || st.var == null || st.kwh == null || st.sarjDk == null) break
    dur.unshift({ x, var: st.var, cik: sarji(k), kwh: st.kwh, tl: st.kwh * x.v, sarjDk: st.sarjDk, var_t: 0, cik_t: 0 })
    ;[i, k] = st.onc
  }
  return dur
}

/** Duraklara varış ve çıkış zamanı: sürüş süresine önceki durakların sapma, şarj ve hazırlık süreleri eklenir. */
function zamanla(D: Durum, dur: Durak[]) {
  let ek = 0
  for (const z of dur) {
    z.var_t = D.ay.t0 + (at(D.en.T, z.x.pos) + ek * 60 + z.x.detDk * 30) * 1000
    ek += z.x.detDk + z.sarjDk + HAZ
    z.cik_t = D.ay.t0 + (at(D.en.T, z.x.pos) + ek * 60 - z.x.detDk * 30) * 1000
  }
}

function coz1(D: Durum, tur: Tur, ex: Set<string>, g: Gevseme = {}): Plan | null {
  const C = baglam(D, tur, ex, g)
  for (let i = 0; i <= C.n; i++) for (const [k, st] of C.S[i]) ilerlet(C, i, k, st)
  const son = C.son
  if (!son) return null
  const dur = duraklar(C, son)
  zamanla(D, dur)
  const detDk = dur.reduce((t, z) => t + z.x.detDk, 0)
  const sarjDk = dur.reduce((t, z) => t + z.sarjDk + HAZ, 0)
  const surusDk = D.en.T[D.en.T.length - 1] / 60 + detDk
  return {
    tur,
    dur,
    varis: son.var,
    tl: son.tl,
    surusDk,
    sarjDk,
    s0: D.ay.s0,
    kwh: C.kwh,
    varis_t: D.ay.t0 + (surusDk + sarjDk) * 60000,
    avmCikan: 0,
  }
}

/** Plan çıkmazsa sınırlar sırayla gevşetilir: önce durakta üst sınır, sonra düşük başlangıç, mola aralığı, varış sınırı. */
function gevsekCoz(D: Durum, tur: Tur, ex: Set<string>) {
  const dusuk = D.ay.s0 < D.ay.si + 10
  const olagan: Gevseme[] = [{}, { gev: true }, ...(dusuk ? [{ gev: true, dusuk }] : [])]
  const her = !!gereken(D)
  for (const g of her ? [...olagan, ...olagan.map(o => ({ ...o, her }))] : olagan) {
    const p = coz1(D, tur, ex, g)
    if (p) return p
  }
  for (let g = D.ay.si - 5; g >= 5; g -= 5) {
    const p = coz1(D, tur, ex, { gev: true, dusuk, siG: g, her })
    if (p) return Object.assign(p, { siG: g })
  }
  return null
}

/** Mola saatinden kabul edilen farklar, dk: ilkinde plan çıkmazsa sonraki. */
const SAAT_PAYI = [45, 90]
/** Mola saati söylendiyse o saate denk gelen durakla; sınırlar düşürülmeden olmuyorsa saate bakılmaz ve bu işaretlenir. */
function saatliCoz(D: Durum, tur: Tur, ex: Set<string>) {
  if (D.saat === undefined) return gevsekCoz(D, tur, ex)
  for (const pay of SAAT_PAYI) {
    const p = gevsekCoz({ ...D, pay }, tur, ex)
    if (p && p.siG === undefined) return p
  }
  const p = gevsekCoz({ ...D, saat: undefined }, tur, ex)
  return p && Object.assign(p, { saatsiz: true })
}

/** İstenen yere mola aralığı dışında varılan ilk durak; o yer başka bir durakta aralıkta karşılanıyorsa yoktur. */
export function molaDisi(dur: Durak[], { bir = 0, zincir }: Pick<Durum, "bir" | "zincir">): Durak | undefined {
  const tamam = dur.reduce((m, z) => (molada(z.var) ? m | yerMaskesi(z.x.s, zincir) : m), 0)
  return dur.find(z => yerMaskesi(z.x.s, zincir) & bir & ~tamam)
}

/** Kapalı saatte varılan (zorlanmamış) AVM durağı. */
const kapaliAvm = (D: Durum, pl: Plan) =>
  pl.dur.find(z => avmMi(z.x.s) && !D.zorla.has(z.x.s.id) && !avmAcik(z.var_t, z.cik_t))

const AVM_DENEME = 8
/** Denemeler yetmediyse hiçbir AVM'ye uğramayan plan; istenen yer yalnızca kapalı AVM'deyse plan yoktur, değilse eldeki kalır. */
function avmsiz(D: Durum, tur: Tur, pl: Plan) {
  const avm = D.ad.filter(x => avmMi(x.s) && !D.zorla.has(x.s.id)).map(x => x.s.id)
  return saatliCoz(D, tur, new Set(avm)) ?? (gereken(D) ? null : pl)
}

/** Aday fiyatı duraksız varış saatine göredir; şarj molalarıyla kayan saatte tarife değiştiyse durağın tutarı düzeltilir. */
function fiyatlandir(D: Durum, pl: Plan): Plan {
  const { andaki } = D
  if (!andaki) return pl
  const dur = pl.dur.map(z => {
    const f = andaki(z.x.s, z.var_t)
    return f && f.v !== z.x.f?.v ? { ...z, x: { ...z.x, f, v: f.v }, tl: z.kwh * f.v } : z
  })
  return { ...pl, dur, tl: dur.reduce((t, z) => t + z.tl, 0) }
}

/** Plan; kapalı saatte varılan AVM durağı çıkarılıp yeniden kurulur. */
export function coz(D: Durum, tur: Tur): Plan | null {
  const ex = new Set<string>()
  let pl = saatliCoz(D, tur, ex)
  let kot = pl && kapaliAvm(D, pl)
  while (kot && ex.size < AVM_DENEME) {
    ex.add(kot.x.s.id)
    pl = saatliCoz(D, tur, ex)
    kot = pl && kapaliAvm(D, pl)
  }
  if (pl && kot) pl = avmsiz(D, tur, pl)
  if (pl) pl.avmCikan = ex.size
  return pl && fiyatlandir(D, pl)
}

/** coz plan bulamadığında: engel yalnızca AVM'lerin kapalı saati mi (AVM'ler hep açık olsa plan çıkıyor mu). */
export const avmEngeli = (D: Durum, tur: Tur) => saatliCoz(D, tur, new Set()) !== null

/** i. durağın yerini alabilecek istasyonların aralığı ve önceki duraktan (ya da başlangıçtan) çıkış hali. */
function pencere(D: Durum, i: number, pl: Plan) {
  const on = i ? pl.dur[i - 1] : null
  const sn = pl.dur[i + 1]
  const pi = pl.dur[i].x.pos
  const p0 = on ? on.x.pos : 0
  const bitis = sn ? sn.x.pos : D.y.L
  return {
    on,
    pi,
    p0,
    lo: (p0 + pi) / 2,
    hi: (pi + bitis) / 2,
    s0: on ? on.cik : pl.s0,
    t0: on ? on.cik_t : D.ay.t0,
    ids: new Set(pl.dur.map(d => d.x.s.id)),
  }
}

/** "Değiştir": i. durağın yerine gidilebilecek istasyonlar (önceki ve sonraki durakla orta noktalar arası). */
function erisim(D: Durum, i: number, pl: Plan): Alt[] {
  const en = D.en
  const w = pencere(D, i, pl)
  const E0 = at(en.E, w.p0)
  const T0 = at(en.T, w.p0)
  const onE = w.on ? sapmaE(en, w.on.x) : 0
  const onDk = w.on ? w.on.x.detDk : 0
  const disarida = (o: Aday) =>
    o.pos <= w.p0 || o.pos < w.lo || o.pos > w.hi || w.ids.has(o.s.id) || D.haric.has(o.s.id)
  const l: Alt[] = []
  for (const o of D.ad) {
    if (disarida(o)) continue
    const v = w.s0 - ((at(en.E, o.pos) - E0 + onE / 2 + sapmaE(en, o) / 2) / pl.kwh) * 100
    if (v < ERIS) continue
    const t = w.t0 + (at(en.T, o.pos) - T0 + (onDk + o.detDk) * 30) * 1000
    l.push({ x: o, v, fark: o.pos - w.pi, t })
  }
  return l
}

/** En çok 6 alternatif, durağa en çok 40 km: ucuz planda fiyata, hızlı planda güce göre. */
export const alternatif = (D: Durum, i: number, pl: Plan, tur: Tur) =>
  erisim(D, i, pl)
    .filter(o => Math.abs(o.fark) <= 40000)
    .toSorted((p, q) =>
      tur === "ucuz"
        ? p.x.v - q.x.v || Math.abs(p.fark) - Math.abs(q.fark)
        : q.x.kw - p.x.kw || Math.abs(p.fark) - Math.abs(q.fark),
    )
    .slice(0, 6)
