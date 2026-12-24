// Söylenen şarj yüzdesinin ya da kilometrenin güvenle gidilebilecek yola çevrilmesi. Tüketim rota planıyla aynı hesaptan
// gelir (araç, hız, mevsim); eğim, rüzgâr ve trafik bilinmediği için pay bırakılır.
import { enerji, net } from "@/motor/plan/enerji"
import { ADIM } from "@/motor/plan/profil"
import type { Ayar } from "@/motor/plan/tipler"
import type { Arac } from "@/motor/veri"
import type { Komut } from "./istek"

/** Şarj yüzdesinden hesaplanan yolun kullanılan bölümü. */
const SARJ_PAYI = 0.8
/** Kişinin kendi söylediği "en fazla … km"nin kullanılan bölümü. */
const KM_PAYI = 0.9
const ORNEK_KM = 100

/** Düz yolda, kayıtlı hız tercihiyle km başına tüketim, kWh. */
function kmTuketimi(a: Arac, ay: Ayar) {
  const pos = Array.from({ length: ORNEK_KM + 1 }, (_, i) => i * ADIM)
  // 100 km/s: otoyol sayılır, hız tercihi uygulanır
  const pr = { pos, h: pos.map(() => 0), ts: pos.map(m => m * 0.036), yk: false }
  return enerji(a, { pr }, ay).ort
}

/** Şarj yüzdesiyle güvenle gidilebilecek yol, km (aşağı yuvarlanır). */
const sarjMenzili = (a: Arac, sarj: number, ay: Ayar) =>
  Math.max(1, Math.floor(((net(a) * sarj) / 100 / kmTuketimi(a, ay)) * SARJ_PAYI))

/** Söylenen en fazla kilometrenin güvenli bölümü. */
const payliKm = (km: number) => Math.max(1, Math.floor(km * KM_PAYI))

/** Gidilebilecek kilometreye karşılık gelen şarj yüzdesi (aşağı yuvarlanır, 1–100). */
const kmSarji = (a: Arac, km: number, ay: Ayar) =>
  Math.min(100, Math.max(1, Math.floor(((km * kmTuketimi(a, ay)) / net(a)) * 100)))

type Sarj = Pick<Komut, "menzilKm" | "sarj">

/** Menzil ve nasıl bulunduğu: söylenen kilometre, yoksa şarj yüzdesi ve kayıtlı araç. */
export function menzilBul(i: Sarj, arac: Arac | null, ay: Ayar) {
  if (i.menzilKm) {
    const km = payliKm(i.menzilKm)
    return { km, not: `${i.menzilKm} km dedin; güvenlik payıyla ${km} km.` }
  }
  if (i.sarj === null) return { km: null, not: "" }
  if (!arac) return { km: null, not: `Aracın kayıtlı değil: %${i.sarj} şarjla kaç km gidebileceğini söyle.` }
  const km = sarjMenzili(arac, i.sarj, ay)
  return { km, not: `${arac.marka} ${arac.model}, %${i.sarj} şarjla yaklaşık; güvenlik payı bırakıldı.` }
}

/** Rotanın başlangıç şarjı: söylenen yüzde, yoksa söylenen kilometre, o da yoksa kayıtlı tercih. */
export function sarjBul(i: Sarj, arac: Arac | null, ay: Ayar) {
  if (i.sarj !== null) return i.sarj
  return i.menzilKm && arac ? kmSarji(arac, i.menzilKm, ay) : ay.s0
}

/**
 * Planın "istasyonun en düşük gücü" tercihi söylenen koşula uyan istasyonları eleyecekse bu plan için inilecek
 * değer (tercihteki seçeneklerden); gerekmiyorsa undefined.
 */
export function planGucu(k: Pick<Komut, "guc" | "akim">, ay: Ayar) {
  if (!k.guc && k.akim?.join() !== "dc") return undefined
  const { enAz, enCok } = k.guc ?? { enAz: null, enCok: null }
  const alt = enAz ?? (enCok !== null && enCok <= 50 ? 0 : 50)
  const v = [100, 50].find(x => x <= alt) ?? 0
  return v < ay.guc ? v : undefined
}
