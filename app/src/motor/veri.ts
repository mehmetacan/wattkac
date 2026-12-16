// Veri: istasyonlar, tarifeler, kampanyalar (ağın herkese açık indirimi), araçlar, yerler.
// Sitedeki (site/index.html) okuma kurallarının sadeleştirilmiş TS karşılığı.

export type Istasyon = {
  id: string; lat: number; lon: number; brand: string; name: string; known: boolean
  kw: number | null; hasDc: boolean; pasif: boolean; ariza: number; y: number; tesis: string
  pr: { ac?: number; dc?: number } | null
}
export type Fiyat = { v: number; liste: number; c: { kurum: string; big: string } | null }
export type Arac = { id: string; marka: string; model: string; surum: string; kwh: number; wh: number; ac?: number; dc?: number | null; dk?: number; dka?: string; brut?: boolean; k?: string; menzil?: number }
export type Yer = { ad: string; alt?: string; tur?: string; lat: number; lon: number }

export const fold = (s: string) => String(s).toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c")
const tarKey = (n: string) => fold(n || "").replace(/[^a-z0-9]/g, "")

type Tarif = { ac?: { min: number; max: number } | number; dc?: { min: number; max: number } | number; adlar?: string[] }
type Kamp = { big: string; det?: string; kosul?: string; bas?: string; bit?: string; herkese?: boolean; gunler?: string[]; ayin_son_gunu?: boolean; kontrol?: boolean }

export type Veri = { st: Istasyon[]; fiyat: (s: Istasyon) => Fiyat | null; araclar: Arac[]; yerler: Yer[] }

const GUN = ["pazar", "pazartesi", "sali", "carsamba", "persembe", "cuma", "cumartesi"]
const bugunIst = () => new Date(Date.now() + 3 * 3600e3)

// Kampanyanın oranı (%X) ya da sabit fiyatı ("DC 10,90 TL/kWh")
function oran(c: Kamp) { const m = /%\s*(\d+(?:[.,]\d+)?)/.exec(c.big || ""); const r = m ? parseFloat(m[1].replace(",", ".")) / 100 : null; return r && r > 0 && r < .9 ? r : null }
function sabit(c: Kamp) {
  const t = [c.big, c.det].join(" · "), m = /\bDC\s*(\d{1,2}[,.]\d{1,2})\s*TL\s*\/\s*kWh/i.exec(t) || /^\s*(\d{1,2}[,.]\d{1,2})\s*TL\s*\/\s*kWh/i.exec(c.big || "")
  return m ? parseFloat(m[1].replace(",", ".")) : null
}
function bugunGecerli(c: Kamp) {
  const d = bugunIst(), gun = d.toISOString().slice(0, 10)
  if (c.kontrol || (c.bas && c.bas > gun) || (c.bit && c.bit < gun)) return false
  if (c.gunler && c.gunler.length && !c.gunler.includes(GUN[d.getUTCDay()])) return false
  if (c.ayin_son_gunu) { const y = new Date(d); y.setUTCDate(d.getUTCDate() + 1); if (y.getUTCDate() !== 1) return false }
  return true
}
const dcYalniz = (c: Kamp) => { const t = [c.big, c.det].join(" "); return !(/\bAC\b/.test(t) && !/\bDC\b/.test(t)) }

export async function veriYukle(): Promise<Veri> {
  const [ist, tar, kamp, ara, yer] = await Promise.all(["istasyonlar.json", "tarifeler.json", "kampanyalar.json", "araclar.json", "yerler.json"].map(u => fetch(u).then(r => r.ok ? r.json() : null).catch(() => null)))
  const aglar: Record<string, Tarif> = (tar && tar.aglar) || {}
  const tx = new Map<string, Tarif>(); Object.entries(aglar).forEach(([k, x]) => [k, ...(x.adlar || [])].forEach(a => tx.set(tarKey(a), x)))
  const tarOf = (b: string) => aglar[b] || tx.get(tarKey(b)) || null
  // ağın kendi, herkese açık (kendiliğinden uygulanan) kampanyaları
  const agK = new Map<string, Kamp[]>()
  for (const a of (kamp && kamp.istasyonlar) || []) {
    const l = (a.own || []).filter((c: Kamp) => c.herkese === true && bugunGecerli(c) && dcYalniz(c))
    if (l.length) agK.set(tarKey(a.name), l)
  }
  const st: Istasyon[] = ((ist && ist.istasyonlar) || []).filter((r: any) => !/^test\b/i.test(r.n || "")).map((r: any) => ({
    id: r.i, lat: r.a, lon: r.o, brand: r.b || "", name: r.n || r.b || "Şarj istasyonu", known: !!r.b && (!!tarOf(r.b) || !!r.e || r.q === "r"),
    kw: r.k || null, hasDc: !!r.dc, pasif: !!r.pasif || !!r.bakim, ariza: r.ariza || 0, y: r.y || 0, tesis: r.tesis || "", pr: r.pr || null,
  }))
  const fiyat = (s: Istasyon): Fiyat | null => {
    const t = tarOf(s.brand), d = t && t.dc
    const liste = typeof s.pr?.dc === "number" ? s.pr.dc : typeof d === "number" ? d : d && typeof d.max === "number" ? d.max : null
    if (!liste) return null
    let v = liste, c: Fiyat["c"] = null
    for (const k of agK.get(tarKey(s.brand)) || []) {
      const sf = sabit(k), r = oran(k), yeni = sf && sf < liste ? sf : r ? liste * (1 - r) : null
      if (yeni && yeni < v) { v = yeni; c = { kurum: s.brand, big: k.big } }
    }
    return { v, liste, c }
  }
  const yerler: Yer[] = []
  if (yer) {
    for (const [ad, lat, lon] of yer.iller || []) yerler.push({ ad, tur: "İl", lat, lon })
    for (const [ad, il, lat, lon] of yer.ilceler || []) yerler.push({ ad, alt: (yer.iller[il] || [])[0] || "", tur: "İlçe", lat, lon })
  }
  return { st, fiyat, araclar: (ara && ara.araclar) || [], yerler }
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
