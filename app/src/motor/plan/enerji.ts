// Enerji ve süre: hız, sıcaklık ve yükseklik farkına göre yol boyunca biriken tüketim; şarj eğrisi ve süresi.
import { trAn, trDakika } from "@/lib/trSaat"
import type { Arac } from "../veri"
import { ADIM } from "./profil"
import type { Ayar, Enerji, Yol } from "./tipler"

/** WLTP değerinin otoyol dışı karışık sürüşe göre payı. */
const TABAN = 0.92
/** Brüt kapasite verilen araçta kullanılabilir pay. */
const NET = 0.95
/** Bataryasız araç kütlesi, kWh başına batarya kütlesi ve yolcu/yük, kg. */
const ARAC_KUTLE = 1450
const KUTLE_KWH = 8.5
const YUK_KUTLE = 150

/** Hız (km/s) → tüketim çarpanı. */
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
/** Sıcaklık (°C) → tüketim çarpanı. */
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
/** Ayların deniz seviyesindeki ortalama sıcaklığı (°C). */
const AY = [6, 7, 10, 14, 19, 24, 27, 27, 23, 17, 12, 8]

/** Tablodan doğrusal ara değer; uçlarda sınır değer. */
function tablo(t: number[][], x: number) {
  if (x <= t[0][0]) return t[0][1]
  for (let i = 1; i < t.length; i++)
    if (x <= t[i][0]) {
      const [a, p] = t[i - 1]
      const [b, q] = t[i]
      return p + ((q - p) * (x - a)) / (b - a)
    }
  return t[t.length - 1][1]
}

/** Aracın kullanılabilir batarya kapasitesi, kWh. */
export const net = (a: Arac) => (a.brut ? a.kwh * NET : a.kwh)

/** Tahmini hava sıcaklığı: ay ortalaması (ay ortasından uzaklığa göre komşu ayla), yükseklik ve günün saati. */
function sicaklik(ms: number, h: number) {
  const d = trAn(ms)
  const ay = d.getUTCMonth()
  const g = (d.getUTCDate() - 15) / 30
  const yan = g >= 0 ? (ay + 1) % 12 : (ay + 11) % 12
  const deniz = AY[ay] + (AY[yan] - AY[ay]) * Math.abs(g)
  const saat = trDakika(ms) / 60
  return deniz - (6.5 * h) / 1000 + 4 * Math.cos(((saat - 15) / 24) * 2 * Math.PI)
}

/** Parçanın ortalama hızı otoyolda seçilen hıza, şehir dışı hızlı yolda en az ona yakın bir değere çekilir. */
function surusHizi(v0: number, hz: number) {
  if (v0 >= 90) return hz
  return v0 >= 80 ? Math.max(v0, Math.min(hz - 10, 100)) : Math.max(15, v0)
}

type Birikim = { E: number[]; T: number[]; top: number; yuks: number; sicMin: number; sicMax: number; ag: number }
type Sabit = { taban: number; kutle: number; ay: Ayar }

/** Profilin k. adımında tüketim ve süre eklenir; yokuşta potansiyel enerji, inişte geri kazanım. */
function adim(b: Birikim, pr: Yol["pr"], k: number, c: Sabit) {
  const d = (pr.pos[k] - pr.pos[k - 1]) / 1000
  if (d <= 0) {
    b.E.push(b.E[k - 1])
    b.T.push(b.T[k - 1])
    return
  }
  const dt = Math.max(1, pr.ts[k] - pr.ts[k - 1])
  const v = surusHizi(d / (dt / 3600), c.ay.hz)
  const sic = sicaklik(c.ay.t0 + b.T[k - 1] * 1000, (pr.h[k] + pr.h[k - 1]) / 2)
  const gs = tablo(SIC, sic)
  b.sicMin = Math.min(b.sicMin, sic)
  b.sicMax = Math.max(b.sicMax, sic)
  b.ag += gs * d
  const dh = pr.h[k] - pr.h[k - 1]
  const ep = (c.kutle * 9.81 * dh) / 3.6e6
  b.E.push(b.E[k - 1] + d * c.taban * tablo(HIZ, v) * gs + (dh > 0 ? ep / 0.88 : ep * 0.65))
  if (dh > 0) b.yuks += dh
  b.T.push(b.T[k - 1] + (d / v) * 3600)
  b.top += d
}

/** Yol boyunca biriken tüketim (kWh) ve süre (sn); tüketim elle girildiyse o, yoksa aracın WLTP değeri esas. */
export function enerji(a: Arac, y: Pick<Yol, "pr">, ay: Ayar): Enerji {
  const taban = (ay.tk ? ay.tk / 100 / 0.95 : a.wh / 1000) / TABAN
  const c = { taban, kutle: ARAC_KUTLE + KUTLE_KWH * a.kwh + YUK_KUTLE, ay }
  const b: Birikim = { E: [0], T: [0], top: 0, yuks: 0, sicMin: Infinity, sicMax: -Infinity, ag: 0 }
  const n = y.pr.pos.length
  for (let k = 1; k < n; k++) adim(b, y.pr, k, c)
  return {
    E: b.E,
    T: b.T,
    taban,
    gOrt: b.top ? b.ag / b.top : 1,
    sicMin: b.sicMin,
    sicMax: b.sicMax,
    yuks: b.yuks,
    ort: b.top ? b.E[n - 1] / b.top : taban,
  }
}

/** Biriken dizide (ADIM metrede bir) m metredeki ara değer. */
export const at = (dz: number[], m: number) => {
  const k = Math.max(0, Math.min(dz.length - 1.000001, m / ADIM))
  const i = Math.floor(k)
  return dz[i] + (dz[i + 1] - dz[i]) * (k - i)
}

/** Şarj eğrisi: doluluğa göre tepe gücün kullanılabilen payı (%50'ye kadar tam, %80'den sonra hızla düşer). */
function egri(soc: number) {
  if (soc <= 50) return 1
  if (soc <= 80) return 1 - (0.5 * (soc - 50)) / 30
  return 0.5 - (0.35 * (soc - 80)) / 20
}

/** Aracın etkin tepe şarj gücü (kW): üreticinin "x–y% n dakika" verisi varsa ondan, yoksa DC tepe gücünden. */
export function tepe(a: Arac) {
  const dc = a.dc || 50
  if (!a.dk || !a.dka) return dc * 0.9
  const [lo, hi] = a.dka.split("-").map(Number)
  let t = 0
  for (let s = lo; s < hi; s++) t += net(a) / 100 / ((a.dc ? dc : 1) * egri(s + 0.5))
  const k = t / (a.dk / 60)
  return a.dc ? dc * Math.max(0.4, Math.min(1.3, k)) : Math.max(20, k)
}

/** %0'dan her yüzdeye şarj süresi (saat), istasyon gücü kw ile. */
export function sure(tp: number, kwh: number, kw: number) {
  const T = [0]
  for (let s = 0; s < 100; s++) T.push(T[s] + kwh / 100 / Math.max(3, Math.min(kw * 0.95, tp * egri(s + 0.5))))
  return T
}

/** Şarj süresi dizisinde x yüzdesindeki ara değer. */
export const tt = (T: number[], x: number) => {
  const i = Math.min(99, Math.floor(x))
  return T[i] + (T[i + 1] - T[i]) * (x - i)
}
