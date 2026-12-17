// Rota planlama motoru: sitedeki (site/index.html → rpEnerji, rpCoz1, rpCozG, rpErisim…) hesabın TS karşılığı.
// Fiyat: liste + ağın indirimi + profildeki kart / uygulama kampanyası (kampanya.ts). Sapma önce yaklaşık, /api/sapma yanıtı gelince gerçek.
import type { Arac, Fiyat, Istasyon, Yer } from "./veri"

export type Ayar = {
  s0: number
  sv: number
  si: number
  sx: number
  sa: number
  sm: number
  es: boolean
  guc: number
  sap: number
  hz: number
  tk: number | null
  t0: number
  ag: boolean
}
export type Yol = {
  p: [number, number][]
  km: number
  dk: number
  t: number[] | null
  nok: Yer[]
  ara: number[]
  kum: number[]
  m: Map<string, [number, number]>
  L: number
  pr: Profil
}
export type Profil = { pos: number[]; h: number[]; ts: number[]; yk: boolean }
export type Enerji = {
  E: number[]
  T: number[]
  taban: number
  gOrt: number
  sicMin: number
  sicMax: number
  yuks: number
  ort: number
}
export type Aday = {
  s: Istasyon
  pos: number
  off: number
  f: Fiyat | null
  kw: number
  kwYok: boolean
  det: number
  detDk: number
  v: number
  gercek: boolean
}
export type Durak = {
  x: Aday
  var: number
  cik: number
  kwh: number
  tl: number
  sarjDk: number
  var_t: number
  cik_t: number
}
export type Plan = {
  tur: Tur
  dur: Durak[]
  varis: number
  tl: number
  surusDk: number
  sarjDk: number
  s0: number
  kwh: number
  varis_t: number
  siG?: number
  avmCikan: number
}
export type Tur = "ucuz" | "hizli"
export type Alt = { x: Aday; v: number; fark: number; t: number }

const HAZ = 6,
  EN_AZ = 10,
  KAYIP = 1.06,
  ADIM = 1000,
  TABAN = 0.92,
  NET = 0.95,
  ERIS = 5,
  YOL_EN_COK = 5300
const HIZ = [
  [0, 1.02],
  [30, 0.96],
  [50, 0.93],
  [70, 0.94],
  [90, 1],
  [100, 1.12],
  [110, 1.26],
  [120, 1.42],
  [130, 1.58],
  [140, 1.75],
  [170, 2.25],
]
const SIC = [
  [-25, 1.7],
  [-10, 1.45],
  [-5, 1.36],
  [0, 1.27],
  [5, 1.19],
  [10, 1.11],
  [15, 1.04],
  [20, 1],
  [25, 1],
  [30, 1.04],
  [35, 1.09],
  [45, 1.16],
]
const AY = [6, 7, 10, 14, 19, 24, 27, 27, 23, 17, 12, 8]
const tablo = (t: number[][], x: number) => {
  if (x <= t[0][0]) return t[0][1]
  for (let i = 1; i < t.length; i++)
    if (x <= t[i][0]) {
      const [a, p] = t[i - 1],
        [b, q] = t[i]
      return p + ((q - p) * (x - a)) / (b - a)
    }
  return t[t.length - 1][1]
}
export const net = (a: Arac) => (a.brut ? a.kwh * NET : a.kwh)

export function dist(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const R = 6371000,
    t = (x: number) => (x * Math.PI) / 180,
    dLa = t(b.lat - a.lat),
    dLo = t(b.lon - a.lon)
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(t(a.lat)) * Math.cos(t(b.lat)) * Math.sin(dLo / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

// Yol: /api/rota parçaları, istasyonların yol üzerindeki yeri (m) ve yola uzaklığı
export async function yolAl(nok: Yer[], st: Istasyon[]): Promise<Omit<Yol, "pr"> | null> {
  const parca: any[] = []
  for (let i = 0; i < nok.length - 1; i++) {
    const a = nok[i],
      b = nok[i + 1]
    const j = await fetch(
      `/api/rota?a=${a.lat.toFixed(4)},${a.lon.toFixed(4)}&b=${b.lat.toFixed(4)},${b.lon.toFixed(4)}`,
    )
      .then(r => (r.ok ? r.json() : null))
      .catch(() => null)
    if (!j || !j.ok || !Array.isArray(j.p) || j.p.length < 2) return null
    parca.push(j)
  }
  const p: [number, number][] = []
  let km = 0,
    dk = 0,
    sn = 0
  let t: number[] | null = parca.every(j => Array.isArray(j.t) && j.t.length === j.p.length) ? [] : null
  const ara: number[] = [] // ara durakların p içindeki sırası
  parca.forEach((j, i) => {
    if (i) ara.push(p.length - 1)
    p.push(...(i ? j.p.slice(1) : j.p))
    if (t) {
      t.push(...(i ? j.t.slice(1) : j.t).map((x: number) => x + sn))
      sn = t[t.length - 1]
    }
    km += j.km
    dk += j.dk
  })
  const R = 111320,
    H = 0.1,
    kum = [0],
    seg = new Map<string, number[]>()
  for (let i = 1; i < p.length; i++)
    kum.push(kum[i - 1] + dist({ lat: p[i - 1][0], lon: p[i - 1][1] }, { lat: p[i][0], lon: p[i][1] }))
  for (let i = 0; i < p.length - 1; i++) {
    const [a1, o1] = p[i],
      [a2, o2] = p[i + 1],
      pad = 0.13
    for (let ci = Math.floor((Math.min(a1, a2) - pad) / H); ci <= Math.floor((Math.max(a1, a2) + pad) / H); ci++)
      for (let cj = Math.floor((Math.min(o1, o2) - pad) / H); cj <= Math.floor((Math.max(o1, o2) + pad) / H); cj++) {
        const k = ci + ":" + cj
        ;(seg.get(k) || seg.set(k, []).get(k)!).push(i)
      }
  }
  const m = new Map<string, [number, number]>()
  for (const s of st) {
    const l = seg.get(Math.floor(s.lat / H) + ":" + Math.floor(s.lon / H))
    if (!l) continue
    const kx = Math.cos((s.lat * Math.PI) / 180) * R
    let enU = Infinity,
      enK = 0
    for (const i of l) {
      const [a1, o1] = p[i],
        [a2, o2] = p[i + 1],
        x1 = (o1 - s.lon) * kx,
        y1 = (a1 - s.lat) * R,
        dx = (o2 - o1) * kx,
        dy = (a2 - a1) * R,
        L = dx * dx + dy * dy
      let u = L ? -(x1 * dx + y1 * dy) / L : 0
      u = u < 0 ? 0 : u > 1 ? 1 : u
      const d = Math.hypot(x1 + u * dx, y1 + u * dy)
      if (d < enU) {
        enU = d
        enK = kum[i] + u * (kum[i + 1] - kum[i])
      }
    }
    if (enU <= YOL_EN_COK) m.set(s.id, [enK, enU])
  }
  return { p, km, dk, t, nok, ara, kum, m, L: kum[kum.length - 1] }
}
export function yolNokta(y: { kum: number[]; p: [number, number][] }, m: number): [number, number]
export function yolNokta(y: { kum: number[]; p: [number, number][] }, m: number, yon: true): [number, number, number]
export function yolNokta(y: { kum: number[]; p: [number, number][] }, m: number, yon?: boolean): number[] {
  const k = y.kum,
    p = y.p
  m = Math.max(0, Math.min(m, k[k.length - 1]))
  let lo = 0,
    hi = k.length - 1
  while (hi - lo > 1) {
    const md = (lo + hi) >> 1
    if (k[md] <= m) lo = md
    else hi = md
  }
  const [a1, o1] = p[lo],
    [a2, o2] = p[hi],
    t = k[hi] > k[lo] ? (m - k[lo]) / (k[hi] - k[lo]) : 0
  if (!yon) return [a1 + t * (a2 - a1), o1 + t * (o2 - o1)]
  // yön (derece): sapma hesabında istasyondan önceki/sonraki noktada yolun gidiş yönü
  return [
    a1 + t * (a2 - a1),
    o1 + t * (o2 - o1),
    Math.round(((Math.atan2((o2 - o1) * Math.cos((a1 * Math.PI) / 180), a2 - a1) * 180) / Math.PI + 360) % 360),
  ]
}

// Yükseklik (site/yukseklik/<enlem>_<boylam>.bin, 100×100 Int16) ve sürüş süresi profili
const YK = new Map<string, Int16Array | 0 | null | Promise<any>>()
async function ykYukle(nok: [number, number][]) {
  const k = new Set<string>()
  for (const [la, lo] of nok)
    for (const d of [-0.006, 0.006])
      for (const e of [-0.006, 0.006]) k.add(`${Math.floor(la + d)}_${Math.floor(lo + e)}`)
  return Promise.all(
    [...k].map(a => {
      if (YK.has(a)) return YK.get(a)
      const pr = (async () => {
        try {
          const r = await fetch(`/yukseklik/${a}.bin`)
          const b = r.ok ? await r.arrayBuffer() : null,
            v = b && b.byteLength === 20000 ? new Int16Array(b) : r.status === 404 ? 0 : null
          if (v === null) YK.delete(a)
          else YK.set(a, v)
          return v
        } catch {
          YK.delete(a)
          return null
        }
      })()
      YK.set(a, pr)
      return pr
    }),
  )
}
function ykDeger(la: number, lo: number) {
  const gi = la / 0.01 - 0.5,
    gj = lo / 0.01 - 0.5,
    i0 = Math.floor(gi),
    j0 = Math.floor(gj),
    ti = gi - i0,
    tj = gj - j0
  const v = (I: number, J: number) => {
    const t = YK.get(Math.floor(I / 100) + "_" + Math.floor(J / 100))
    return t instanceof Int16Array ? t[(I - Math.floor(I / 100) * 100) * 100 + (J - Math.floor(J / 100) * 100)] : 0
  }
  return (
    v(i0, j0) * (1 - ti) * (1 - tj) +
    v(i0 + 1, j0) * ti * (1 - tj) +
    v(i0, j0 + 1) * (1 - ti) * tj +
    v(i0 + 1, j0 + 1) * ti * tj
  )
}
export async function profil(y: Omit<Yol, "pr">): Promise<Profil> {
  const n = Math.max(1, Math.ceil(y.L / ADIM)),
    pos: number[] = [],
    nok: [number, number][] = []
  for (let k = 0; k <= n; k++) {
    const m = Math.min(y.L, k * ADIM)
    pos.push(m)
    nok.push(yolNokta(y, m))
  }
  let yk = true
  try {
    const l = await ykYukle(nok)
    yk = !l.some(v => v === null)
  } catch {
    yk = false
  }
  const ham = nok.map(([la, lo]) => ykDeger(la, lo)),
    h = ham.map((_, k) => {
      let t = 0,
        c = 0
      for (let d = -2; d <= 2; d++)
        if (ham[k + d] !== undefined) {
          t += ham[k + d]
          c++
        }
      return t / c
    })
  const ts = pos.map(m => {
    if (!y.t) return (m / (y.km * 1000)) * y.dk * 60
    const K = y.kum
    let lo = 0,
      hi = K.length - 1
    while (hi - lo > 1) {
      const md = (lo + hi) >> 1
      if (K[md] <= m) lo = md
      else hi = md
    }
    const t = K[hi] > K[lo] ? (m - K[lo]) / (K[hi] - K[lo]) : 0
    return y.t[lo] + (y.t[hi] - y.t[lo]) * t
  })
  return { pos, h, ts, yk }
}
function sicaklik(ms: number, h: number) {
  const d = new Date(ms),
    ay = d.getMonth(),
    g = (d.getDate() - 15) / 30,
    yan = g >= 0 ? (ay + 1) % 12 : (ay + 11) % 12
  const deniz = AY[ay] + (AY[yan] - AY[ay]) * Math.abs(g),
    saat = d.getHours() + d.getMinutes() / 60
  return deniz - (6.5 * h) / 1000 + 4 * Math.cos(((saat - 15) / 24) * 2 * Math.PI)
}
export function enerji(a: Arac, y: Yol, ay: Ayar): Enerji {
  const pr = y.pr,
    taban = (ay.tk ? ay.tk / 100 / 0.95 : a.wh / 1000) / TABAN,
    kutle = 1450 + 8.5 * a.kwh + 150
  const E = [0],
    T = [0],
    n = pr.pos.length
  let top = 0,
    yuks = 0,
    sicMin = Infinity,
    sicMax = -Infinity,
    ag = 0
  for (let k = 1; k < n; k++) {
    const d = (pr.pos[k] - pr.pos[k - 1]) / 1000
    if (d <= 0) {
      E.push(E[k - 1])
      T.push(T[k - 1])
      continue
    }
    const dt = Math.max(1, pr.ts[k] - pr.ts[k - 1]),
      v0 = d / (dt / 3600),
      v = v0 >= 90 ? ay.hz : v0 >= 80 ? Math.max(v0, Math.min(ay.hz - 10, 100)) : Math.max(15, v0)
    const sic = sicaklik(ay.t0 + T[k - 1] * 1000, (pr.h[k] + pr.h[k - 1]) / 2),
      gs = tablo(SIC, sic)
    sicMin = Math.min(sicMin, sic)
    sicMax = Math.max(sicMax, sic)
    ag += gs * d
    const dh = pr.h[k] - pr.h[k - 1],
      ep = (kutle * 9.81 * dh) / 3.6e6
    E.push(E[k - 1] + d * taban * tablo(HIZ, v) * gs + (dh > 0 ? ep / 0.88 : ep * 0.65))
    if (dh > 0) yuks += dh
    T.push(T[k - 1] + (d / v) * 3600)
    top += d
  }
  return {
    E,
    T,
    taban,
    gOrt: top ? ag / top : 1,
    sicMin,
    sicMax,
    yuks,
    ort: top ? E[n - 1] / top : taban,
  }
}
export const at = (dz: number[], m: number) => {
  const k = Math.max(0, Math.min(dz.length - 1.000001, m / ADIM)),
    i = Math.floor(k)
  return dz[i] + (dz[i + 1] - dz[i]) * (k - i)
}
const egri = (soc: number) => (soc <= 50 ? 1 : soc <= 80 ? 1 - (0.5 * (soc - 50)) / 30 : 0.5 - (0.35 * (soc - 80)) / 20)
function tepe(a: Arac) {
  const dc = a.dc || 50
  if (a.dk && a.dka) {
    const [lo, hi] = a.dka.split("-").map(Number)
    let t = 0
    for (let s = lo; s < hi; s++) t += net(a) / 100 / ((a.dc ? dc : 1) * egri(s + 0.5))
    const k = t / (a.dk / 60)
    return a.dc ? dc * Math.max(0.4, Math.min(1.3, k)) : Math.max(20, k)
  }
  return dc * 0.9
}
function sure(tp: number, kwh: number, kw: number) {
  const T = [0]
  for (let s = 0; s < 100; s++) T.push(T[s] + kwh / 100 / Math.max(3, Math.min(kw * 0.95, tp * egri(s + 0.5))))
  return T
}
const tt = (T: number[], x: number) => {
  const i = Math.min(99, Math.floor(x))
  return T[i] + (T[i + 1] - T[i]) * (x - i)
}

// Gerçek sapma: [ek yol m, ek süre sn] | false (alınamadı); yoksa yaklaşık (yola düz uzaklığın ~2,4 katı)
export type SapC = Map<string, [number, number] | false>
const SAPMA_PAY = 5000 // istasyondan önceki ve sonraki yol noktası (m)
const ilkSuz = (y: Yol, s: Istasyon, sapM: number) => {
  const r = y.m.get(s.id)
  return r && r[1] <= sapM / 2 + 300 && s.hasDc && !s.pasif && s.known ? r : null
}

// Adaylar: sapma sınırı içinde, çalışan DC istasyonlar; aynı ağın aynı yerdeki cihazlarından en güçlüsü.
// suz: "yalnızca kullandığım ağlar ve uygulamalar" (profil) seçiliyse istasyon süzgeci
// zor: haritadan "durak olarak ekle" ile seçilenler — sapma, güç ve ağ süzgecine bakılmadan aday olur
export function adaylar(
  y: Yol,
  st: Istasyon[],
  fiyat: (s: Istasyon) => Fiyat | null,
  ay: Ayar,
  sapC: SapC,
  suz: ((s: Istasyon) => boolean) | null,
  zor?: Set<string>,
): Aday[] {
  const byk = new Map<string, { s: Istasyon; pos: number; off: number }>(),
    sapM = ay.sap * 1000
  for (const s of st) {
    const zr = !!zor && zor.has(s.id),
      r = zr ? y.m.get(s.id) : ilkSuz(y, s, sapM)
    if (!r) continue
    if (!zr) {
      const g = sapC.get(s.id)
      if (Array.isArray(g) ? g[0] > sapM : r[1] * 2.4 > sapM) continue
      if ((s.kw || 50) < ay.guc) continue
      if (suz && !suz(s)) continue
    }
    const k = zr ? "z|" + s.id : s.brand + "|" + ((s.lat * 700) | 0) + "|" + ((s.lon * 550) | 0),
      o = byk.get(k)
    if (!o || (s.kw || 0) > (o.s.kw || 0)) byk.set(k, { s, pos: r[0], off: r[1] })
  }
  const l = [...byk.values()]
    .toSorted((a, b) => a.pos - b.pos)
    .map(o => {
      const g = sapC.get(o.s.id),
        gercek = Array.isArray(g)
      const det = gercek ? g[0] : Math.max(300, o.off * 2.4),
        detDk = gercek ? g[1] / 60 + 2 : (det / 1000 / 40) * 60 + 2 // +2 dk: istasyona girip park etmek
      return {
        ...o,
        f: fiyat(o.s),
        kw: o.s.kw || 50,
        kwYok: !o.s.kw,
        det,
        detDk,
        v: 0,
        gercek,
      }
    })
  const fy = l
      .filter(x => x.f)
      .map(x => x.f!.v)
      .toSorted((a, b) => a - b),
    orta = fy.length ? fy[fy.length >> 1] : 12
  for (const x of l) x.v = x.f ? x.f.v : orta
  return l
}

// Adayların gerçek sapması (/api/sapma, 40'lık gruplar, aynı anda 3 istek). Her grup bitince haber verilir.
export async function sapmaAl(
  y: Yol,
  st: Istasyon[],
  ay: Ayar,
  sapC: SapC,
  haber: (kalan: number) => void,
  sinyal: AbortSignal,
) {
  const sapM = ay.sap * 1000,
    iste = st.filter(s => ilkSuz(y, s, sapM) && !sapC.has(s.id))
  if (!iste.length) return
  const gr: Istasyon[][] = []
  for (let i = 0; i < iste.length; i += 40) gr.push(iste.slice(i, i + 40))
  let kalan = gr.length
  haber(kalan)
  const isle = async () => {
    for (let g; (g = gr.shift());) {
      const l = g.map(s => {
        const k = y.m.get(s.id)![0],
          a = yolNokta(y, k - SAPMA_PAY, true),
          b = yolNokta(y, k + SAPMA_PAY, true)
        return [s.lat, s.lon, a[0], a[1], a[2], b[0], b[1], b[2]].map(v => Math.round(v * 1e5) / 1e5)
      })
      const j = await fetch("/api/sapma", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ l }),
        signal: AbortSignal.any([sinyal, AbortSignal.timeout(20000)]),
      })
        .then(r => (r.ok ? r.json() : null))
        .catch(() => null)
      if (sinyal.aborted) return
      g.forEach((s, n) =>
        sapC.set(s.id, j && j.ok && Array.isArray(j.l) && Array.isArray(j.l[n]) ? (j.l[n] as [number, number]) : false),
      )
      haber(--kalan)
    }
  }
  await Promise.all([isle(), isle(), isle()])
}

export const AVM = /\bavm\b|al[ıi][şs]veri[şs] merkez|\bmall\b|outlet|shopping/i
export const avmMi = (s: Istasyon) => AVM.test([s.name, s.tesis].join(" "))
const avmKap = (ms: number) => {
  const a = new Date(ms).getMonth()
  return a >= 5 && a <= 8 ? 23 : 22
}
export function avmAcik(v: number, c: number) {
  const a = new Date(v),
    b = new Date(c),
    sa = (d: Date) => d.getHours() + d.getMinutes() / 60
  return a.toDateString() === b.toDateString() && sa(a) >= 10 && sa(b) <= avmKap(v)
}
export const avmTxt = (ms: number) => `AVM: 10:00–${avmKap(ms)}:00 açık (tahmini)`

type Durum = {
  a: Arac
  y: Yol
  en: Enerji
  ad: Aday[]
  ay: Ayar
  zorla: Set<string>
  haric: Set<string>
}
function coz1(D: Durum, tur: Tur, ex: Set<string>, gev = false, dusuk = false, siG?: number): Plan | null {
  const { a, y, en, ay } = D,
    kwh = net(a),
    tp = tepe(a)
  const { s0, sv } = ay,
    si = siG ?? ay.si,
    sx = gev ? 100 : ay.sx,
    sm = ay.sm,
    sa = Math.min(ay.sa, sm)
  const ad = D.ad.filter(x => !D.haric.has(x.s.id) && !ex.has(x.s.id)),
    n = ad.length,
    L = y.L
  const TS = new Map<number, number[]>(),
    Tof = (kw: number) => TS.get(kw) || TS.set(kw, sure(tp, kwh, kw)).get(kw)!
  const pos = (i: number) => (i === 0 ? 0 : i === n + 1 ? L : ad[i - 1].pos)
  const Ep = ad.map(x => at(en.E, x.pos)),
    Eof = (i: number) => (i === 0 ? 0 : i === n + 1 ? en.E[en.E.length - 1] : Ep[i - 1])
  const detE = (i: number) => (i === 0 || i === n + 1 ? 0 : (ad[i - 1].det / 1000) * en.taban * 0.85 * en.gOrt)
  const zor = (i: number) => i > 0 && i <= n && D.zorla.has(ad[i - 1].s.id)
  const menzil = (kwh / (en.taban * 0.7)) * 1000 * 1.3
  type St = {
    c: number
    tl: number
    onc: [number, number] | null
    var?: number
    kwh?: number
    sarjDk?: number
  }
  const S: Map<number, St>[] = Array.from({ length: n + 2 }, () => new Map())
  S[0].set(s0, { c: 0, tl: 0, onc: null })
  let son: {
    c: number
    tl: number
    onc: [number, number]
    var: number
  } | null = null
  for (let i = 0; i <= n; i++)
    for (const [d, st] of S[i])
      for (let j = i + 1; j <= n + 1; j++) {
        if (pos(j) - pos(i) > menzil) break
        const v = d - ((Eof(j) - Eof(i) + detE(i) / 2 + detE(j) / 2) / kwh) * 100
        if (j === n + 1) {
          if (v >= sv && (!son || st.c < son.c)) son = { c: st.c, tl: st.tl, onc: [i, d], var: v }
          break
        }
        const lim = i === 0 && dusuk ? Math.min(si, Math.max(1, Math.floor(s0 / 2))) : zor(j) ? Math.min(si, ERIS) : si
        if (v >= lim && (v <= sx || zor(j))) {
          const x = ad[j - 1],
            T = Tof(x.kw),
            olagan = Math.max(sm, Math.ceil(v / 5) * 5),
            ust = siG != null ? 100 : ay.es ? Math.max(olagan, 90) : olagan
          const alt = Math.min(100, Math.max(sa, Math.ceil((v + EN_AZ) / 5) * 5))
          for (let t = alt; t <= Math.min(100, Math.max(ust, alt)); t += 5) {
            const sh = tt(T, t) - tt(T, Math.min(99.9, v)),
              kw = ((t - v) / 100) * kwh * KAYIP,
              tl = kw * x.v,
              dk = sh * 60 + x.detDk + HAZ,
              fazla = Math.max(0, t - olagan)
            const c =
              st.c +
              (tur === "ucuz"
                ? tl + (x.f ? 0 : kw * 1.5) + dk * 1.5 + 100 + fazla * 3
                : dk + 10 + tl * 0.002 + fazla * 0.2)
            const o = S[j].get(t)
            if (!o || c < o.c)
              S[j].set(t, {
                c,
                tl: st.tl + tl,
                onc: [i, d],
                var: v,
                kwh: kw,
                sarjDk: sh * 60,
              })
          }
        }
        if (zor(j)) break
      }
  if (!son) return null
  const dur: Durak[] = []
  let [i, d] = son.onc
  while (i > 0) {
    const st = S[i].get(d)!
    const x = ad[i - 1]
    dur.unshift({
      x,
      var: st.var!,
      cik: d,
      kwh: st.kwh!,
      tl: st.kwh! * x.v,
      sarjDk: st.sarjDk!,
      var_t: 0,
      cik_t: 0,
    })
    ;[i, d] = st.onc!
  }
  let ek = 0
  for (const z of dur) {
    z.var_t = ay.t0 + (at(en.T, z.x.pos) + ek * 60 + z.x.detDk * 30) * 1000
    ek += z.x.detDk + z.sarjDk + HAZ
    z.cik_t = ay.t0 + (at(en.T, z.x.pos) + ek * 60 - z.x.detDk * 30) * 1000
  }
  const detDk = dur.reduce((t, z) => t + z.x.detDk, 0),
    sarjDk = dur.reduce((t, z) => t + z.sarjDk + HAZ, 0),
    surusDk = en.T[en.T.length - 1] / 60 + detDk
  return {
    tur,
    dur,
    varis: son.var,
    tl: son.tl,
    surusDk,
    sarjDk,
    s0,
    kwh,
    varis_t: ay.t0 + (surusDk + sarjDk) * 60000,
    avmCikan: 0,
  }
}
// Plan çıkmazsa sırayla gevşetilir (sitedekiyle aynı); AVM durağı kapalı saatteyse çıkarılıp yeniden kurulur
export function coz(D: Durum, tur: Tur): Plan | null {
  const ex = new Set<string>()
  let pl: Plan | null = null
  for (let k = 0; k < 8; k++) {
    const dusuk = D.ay.s0 < D.ay.si + 10
    pl = coz1(D, tur, ex) || coz1(D, tur, ex, true) || (dusuk ? coz1(D, tur, ex, true, true) : null)
    for (let g = D.ay.si - 5; !pl && g >= 5; g -= 5) {
      pl = coz1(D, tur, ex, true, dusuk, g)
      if (pl) pl.siG = g
    }
    const kot = pl && pl.dur.find(z => avmMi(z.x.s) && !D.zorla.has(z.x.s.id) && !avmAcik(z.var_t, z.cik_t))
    if (!kot) break
    ex.add(kot.x.s.id)
  }
  if (pl) pl.avmCikan = ex.size
  return pl
}
// "Değiştir": durağın yerine gidilebilecek istasyonlar (önceki/sonraki durakla orta noktalar arası)
export function erisim(D: Durum, i: number, pl: Plan): Alt[] {
  const { en } = D,
    kwh = pl.kwh,
    detE = (x: Aday | null) => (x ? (x.det / 1000) * en.taban * 0.85 * en.gOrt : 0),
    on = i ? pl.dur[i - 1] : null
  const sn = pl.dur[i + 1],
    pi = pl.dur[i].x.pos,
    lo = ((on ? on.x.pos : 0) + pi) / 2,
    hi = (pi + (sn ? sn.x.pos : D.y.L)) / 2
  const p0 = on ? on.x.pos : 0,
    s0 = on ? on.cik : pl.s0,
    E0 = at(en.E, p0),
    t0 = on ? on.cik_t : D.ay.t0,
    T0 = at(en.T, p0),
    ids = new Set(pl.dur.map(d => d.x.s.id))
  const l: Alt[] = []
  for (const o of D.ad) {
    if (o.pos <= p0 || o.pos < lo || o.pos > hi || ids.has(o.s.id) || D.haric.has(o.s.id)) continue
    const v = s0 - ((at(en.E, o.pos) - E0 + detE(on && on.x) / 2 + detE(o) / 2) / kwh) * 100
    if (v < ERIS) continue
    l.push({
      x: o,
      v,
      fark: o.pos - pi,
      t: t0 + (at(en.T, o.pos) - T0 + ((on ? on.x.detDk : 0) + o.detDk) * 30) * 1000,
    })
  }
  return l
}
export const alternatif = (D: Durum, i: number, pl: Plan, tur: Tur) =>
  erisim(D, i, pl)
    .filter(o => Math.abs(o.fark) <= 40000)
    .toSorted((p, q) =>
      tur === "ucuz"
        ? p.x.v - q.x.v || Math.abs(p.fark) - Math.abs(q.fark)
        : q.x.kw - p.x.kw || Math.abs(p.fark) - Math.abs(q.fark),
    )
    .slice(0, 6)
export type { Durum }

// Bulunulan yerin yol üzerindeki karşılığı (baştan kaç m ilerlendi); yoldan 3 km'den uzaktaysa null
export function ilerle(y: { p: [number, number][]; kum: number[] }, me: { lat: number; lon: number }): number | null {
  const p = y.p,
    R = 111320,
    kx = Math.cos((me.lat * Math.PI) / 180) * R
  let enU = Infinity,
    enK = 0
  for (let i = 0; i < p.length - 1; i++) {
    const [a1, o1] = p[i],
      [a2, o2] = p[i + 1]
    const x1 = (o1 - me.lon) * kx,
      y1 = (a1 - me.lat) * R,
      dx = (o2 - o1) * kx,
      dy = (a2 - a1) * R,
      L = dx * dx + dy * dy
    let t = L ? -(x1 * dx + y1 * dy) / L : 0
    t = t < 0 ? 0 : t > 1 ? 1 : t
    const u = Math.hypot(x1 + t * dx, y1 + t * dy)
    if (u < enU) {
      enU = u
      enK = y.kum[i] + t * (y.kum[i + 1] - y.kum[i])
    }
  }
  return enU > 3000 ? null : enK
}
