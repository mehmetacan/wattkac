// Yükseklik (site/yukseklik/<enlem>_<boylam>.bin: 1°×1° karo, 100×100 Int16, metre) ve sürüş süresi profili.
import type { Profil, Yol } from "./tipler"
import { yolNokta } from "./yol"

/** Profil örnek aralığı, m. */
export const ADIM = 1000
const KARO_BAYT = 20_000
const KARO_KENAR = 100
const YUMUSATMA = 2

/** Karo: yüklendi (Int16Array), denizde ya da yok (0), yükleniyor (Promise). Alınamayan karo saklanmaz. */
type Karo = Int16Array | 0
const YK = new Map<string, Karo | Promise<Karo | null>>()

async function karoAl(a: string): Promise<Karo | null> {
  try {
    const r = await fetch(`/yukseklik/${a}.bin`)
    const b = r.ok ? await r.arrayBuffer() : null
    if (b && b.byteLength === KARO_BAYT) return new Int16Array(b)
    return r.status === 404 ? 0 : null
  } catch {
    return null
  }
}

function karoYukle(a: string) {
  const eski = YK.get(a)
  if (eski !== undefined) return eski
  const pr = karoAl(a).then(v => {
    if (v === null) YK.delete(a)
    else YK.set(a, v)
    return v
  })
  YK.set(a, pr)
  return pr
}

/** Noktaların (ve 0,006° çevresinin) karolarını yükler. */
function ykYukle(nok: [number, number][]) {
  const k = new Set<string>()
  for (const [la, lo] of nok)
    for (const d of [-0.006, 0.006])
      for (const e of [-0.006, 0.006]) k.add(`${Math.floor(la + d)}_${Math.floor(lo + e)}`)
  return Promise.all([...k].map(karoYukle))
}

/** 0,01° ızgara hücresinin yüksekliği; karo yoksa 0. */
function hucre(I: number, J: number) {
  const ki = Math.floor(I / KARO_KENAR)
  const kj = Math.floor(J / KARO_KENAR)
  const t = YK.get(ki + "_" + kj)
  return t instanceof Int16Array ? t[(I - ki * KARO_KENAR) * KARO_KENAR + (J - kj * KARO_KENAR)] : 0
}

/** Noktanın yüksekliği: dört komşu hücreden çift doğrusal ara değer. */
function ykDeger(la: number, lo: number) {
  const gi = la / 0.01 - 0.5
  const gj = lo / 0.01 - 0.5
  const i0 = Math.floor(gi)
  const j0 = Math.floor(gj)
  const ti = gi - i0
  const tj = gj - j0
  return (
    hucre(i0, j0) * (1 - ti) * (1 - tj) +
    hucre(i0 + 1, j0) * ti * (1 - tj) +
    hucre(i0, j0 + 1) * (1 - ti) * tj +
    hucre(i0 + 1, j0 + 1) * ti * tj
  )
}

/** Komşu ±2 örneğin ortalaması (yükseklik verisindeki sıçramaları yumuşatır). */
const yumusat = (ham: number[]) =>
  ham.map((_, k) => {
    let t = 0
    let c = 0
    for (let d = -YUMUSATMA; d <= YUMUSATMA; d++)
      if (ham[k + d] !== undefined) {
        t += ham[k + d]
        c++
      }
    return t / c
  })

/** m metreye varış süresi (sn): rota hizmetinin nokta süreleri, yoksa ortalama hızla. */
function varisSuresi(y: Omit<Yol, "pr">, m: number) {
  if (!y.t) return (m / (y.km * 1000)) * y.dk * 60
  const K = y.kum
  let lo = 0
  let hi = K.length - 1
  while (hi - lo > 1) {
    const md = (lo + hi) >> 1
    if (K[md] <= m) lo = md
    else hi = md
  }
  const t = K[hi] > K[lo] ? (m - K[lo]) / (K[hi] - K[lo]) : 0
  return y.t[lo] + (y.t[hi] - y.t[lo]) * t
}

/** Yükseklik profili eklenmiş yol. */
export const profilli = async (y: Omit<Yol, "pr">): Promise<Yol> => ({ ...y, pr: await profil(y) })

/** Yolun ADIM metrede bir yükseklik ve süre profili; yükseklik karosu alınamadıysa yk false. */
async function profil(y: Omit<Yol, "pr">): Promise<Profil> {
  const n = Math.max(1, Math.ceil(y.L / ADIM))
  const pos = Array.from({ length: n + 1 }, (_, k) => Math.min(y.L, k * ADIM))
  const nok = pos.map(m => yolNokta(y, m))
  const l = await ykYukle(nok)
  const yk = !l.some(v => v === null)
  const h = yumusat(nok.map(([la, lo]) => ykDeger(la, lo)))
  return { pos, h, ts: pos.map(m => varisSuresi(y, m)), yk }
}
