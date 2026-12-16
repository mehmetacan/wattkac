// Veri: istasyonlar, tarifeler, kampanyalar, uygulamalar, araçlar, yerler.
// İstasyon okuma, marka eşleştirme ve fiyat kuralları ana siteyle (site/index.html → fromRec, mergeAll, enrich) aynıdır; fiyat motoru kampanya.ts'de.

import { motorKur, profilOku, fold as fold0 } from "./kampanya"
import type { KIst, Kamp, Motor } from "./kampanya"

export type Istasyon = KIst & {
  id: string; lat: number; lon: number; known: boolean
  kw: number | null; pasif: boolean; ariza: number; y: number; tesis: string
  cih: (string | number)[] | null; eid: string | null   // anlık durum (durum.ts): ağın cihaz kimlikleri, EPDK kaydı
}
export type Fiyat = { v: number; liste: number; c: Kamp | null }
export type Arac = { id: string; marka: string; model: string; surum: string; kwh: number; wh: number; ac?: number | null; dc?: number | null; dk?: number; dka?: string; brut?: boolean; k?: string; menzil?: number; ad?: string; tk?: number }
export type Yer = { ad: string; alt?: string; tur?: string; lat: number; lon: number }

export const fold = fold0

export type Veri = { st: Istasyon[]; fiyat: (s: Istasyon) => Fiyat | null; araclar: Arac[]; yerler: Yer[]; motor: Motor }

const typeFromName = (n: string) => ({ dc: /(^|[^a-z])dc([^a-z]|$)/i.test(n || ""), ac: /(^|[^a-z])ac([^a-z]|$)/i.test(n || "") })
function uzak(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const R = 6371000, t = (x: number) => x * Math.PI / 180, dLa = t(b.lat - a.lat), dLo = t(b.lon - a.lon)
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(t(a.lat)) * Math.cos(t(b.lat)) * Math.sin(dLo / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}
// Aynı yerdeki (60 m) aynı ağın kayıtları tek istasyon olur (ana sitedeki mergeAll)
function birlestir(l: Istasyon[]) {
  const G = new Map<string, Istasyon[]>(), out: Istasyon[] = []
  for (const s of l) {
    const ca = Math.round(s.lat * 1000), co = Math.round(s.lon * 1000); let m: Istasyon | null = null
    for (let i = -1; i <= 1 && !m; i++) for (let j = -1; j <= 1 && !m; j++)
      for (const o of G.get((ca + i) + ":" + (co + j)) || []) if (o.brand === s.brand && uzak(o, s) < 60) { m = o; break }
    if (!m) { out.push(s); const k = ca + ":" + co; (G.get(k) || G.set(k, []).get(k)!).push(s); continue }
    m.hasAc ||= s.hasAc; m.hasDc ||= s.hasDc
    if (s.pr) m.pr = { ...s.pr, ...(m.pr || {}) }
    m.y = (m.y || 0) | (s.y || 0)
    if (s.sk.length) m.sk = [...new Set([...m.sk, ...s.sk])]
    if (s.tz.length) m.tz = [...new Set([...m.tz, ...s.tz])]
    if (s.ts && !m.ts) m.ts = s.ts
    if (s.cih) m.cih = [...new Set([...(m.cih || []), ...s.cih])]
    if (s.eid && !m.eid) m.eid = s.eid
    if (m.pasif && !s.pasif) m.pasif = false
    m.kw = Math.max(m.kw || 0, s.kw || 0) || null
  }
  return out
}

export async function veriYukle(): Promise<Veri> {
  const [ist, tar, kamp, ara, yer, uyg] = await Promise.all(["istasyonlar.json", "tarifeler.json", "kampanyalar.json", "araclar.json", "yerler.json", "uygulamalar.json"].map(u => fetch("/" + u).then(r => r.ok ? r.json() : null).catch(() => null)))
  if (!ist || !ara) throw new Error("veri yok")
  const motor = motorKur(kamp, tar, uyg, profilOku())
  const isl: string[] = ist.isletmeciler || []
  const st = birlestir((ist.istasyonlar || []).map((r: any): Istasyon => {
    const t = { brand: r.b, operator: typeof r.p === "number" ? isl[r.p] : r.p, network: r.w, name: r.n }
    const b = motor.brandOf(t), nm = r.n || "", tf = typeFromName(nm)
    return { id: r.i, lat: r.a, lon: r.o, brand: b.name, known: b.known || (!!r.e && !!b.name), name: nm || b.name || "Şarj istasyonu", addr: r.ad || "",
      kw: r.k || null, hasAc: !!r.ac || (!r.ac && !r.dc && tf.ac), hasDc: !!r.dc || (!r.ac && !r.dc && tf.dc), pasif: !!r.pasif || !!r.bakim, ariza: r.ariza || 0,
      y: r.y || 0, tesis: r.tesis || "", pr: r.pr || null, sk: r.sk || [], tz: r.tz || [], ts: r.ts || null, camp: [],
      cih: Array.isArray(r.cih) && r.cih.length ? r.cih : null, eid: r.eid || null }
  }).filter((s: Istasyon) => !/^test\b/i.test(s.name)))
  st.forEach(motor.enrich)
  const yerler: Yer[] = []
  if (yer) {
    for (const [ad, lat, lon] of yer.iller || []) yerler.push({ ad, tur: "İl", lat, lon })
    for (const [ad, il, lat, lon] of yer.ilceler || []) yerler.push({ ad, alt: (yer.iller[il] || [])[0] || "", tur: "İlçe", lat, lon })
  }
  return { st, fiyat: motor.rotaFiyat, araclar: (ara && ara.araclar) || [], yerler, motor }
}

// Ana sitedeki marka renkleri (harita işaretleri)
export const MARKA: Record<string, [string, string, string]> = {
  "Trugo": ["#1D4ED8", "#fff", "T"], "ZES": ["#E11D2E", "#fff", "Z"], "Shell Recharge": ["#FFD500", "#DD1D21", "S"],
  "Eşarj": ["#4F2EDB", "#fff", "E"], "Voltrun": ["#111827", "#A3E635", "V"], "WAT Mobilite": ["#F97316", "#fff", "W"],
  "Ovolt": ["#0EA5E9", "#fff", "O"], "Otopriz": ["#16A34A", "#fff", "Op"], "ASTOR Şarj": ["#0B3B60", "#fff", "A"], "Tesla": ["#CC0000", "#fff", "T"],
  "Beefull": ["#FACC15", "#111827", "B"], "Enyakıt": ["#0F766E", "#fff", "EY"], "Aksa Şarj": ["#005BAC", "#fff", "Ak"], "Zeplin": ["#7C3AED", "#fff", "Ze"],
  "Otojet": ["#B91C1C", "#fff", "Oj"], "TOGG": ["#111827", "#fff", "Tg"], "Petrol Ofisi": ["#E30613", "#fff", "PO"], "Opet": ["#0057A8", "#fff", "Op"],
  "BP": ["#009B3A", "#FFE600", "bp"], "Powerşarj": ["#2563EB", "#fff", "P"], "Tunçmatik": ["#DC2626", "#fff", "Tm"], "VoltUp": ["#FF5714", "#fff", "VU"],
  "RST Charge Point": ["#0B213E", "#00D26A", "R"], "CV Charging": ["#96C94F", "#211E19", "CV"], "K-Şarj": ["#0972A9", "#fff", "K"], "Lumicle": ["#0E9F6E", "#fff", "L"],
}
const PALET = ["#2563EB", "#DB2777", "#059669", "#D97706", "#7C3AED", "#0891B2", "#B45309", "#4338CA", "#BE123C", "#0D9488"]
export function markaRenk(b: string): [string, string] {
  const m = MARKA[b]; if (m) return [m[0], m[1]]
  let h = 0; for (const ch of b) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return [PALET[h % PALET.length], "#fff"]
}
export const kisaAd = (b: string) => b.replace(/ Şarj$| Recharge$| Charge Point$| Mobilite$| Charging$/, "") || b
