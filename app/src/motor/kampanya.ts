// Kampanya ve fiyat motoru: ana sitedeki (site/index.html) kuralların TypeScript karşılığı.
// Harita, kampanyalar ve rota sayfaları bunu ortak kullanır. Kurallar değişirse iki yerde aynı tutulur
// (ana site tümüyle React'e geçene kadar). Kaynak satırları: flatten, buildIndexes, brandOf, tarOf/priceFor,
// stationPrice, campRate, stationOffers, netDiscount, bestDeal, enrich, normProfile, agler/benimUyg, uygulamalarOf.

/* eslint-disable @typescript-eslint/no-explicit-any */

export const ALL = "Tüm şarj istasyonları"
const DERLEME = ["sarjharitasi", "sarjevi", "hangikredi", "sarjkampanya", "arabamsarj", "donanimhaber"]
export const PKEY = "wattkac.profil.v1"

// Eşleştirme kalıpları: boşluksuz, aksansız (fold edilmiş) yazılır; \b kelime sınırıdır (site/index.html → ALIAS, KNOWN_EXTRA ile aynı)
const ALIAS: Record<string, string[]> = { "Eşarj": ["esarj", "enerjisa"], "ASTOR Şarj": ["astor"], "Shell Recharge": ["shell"], "WAT Mobilite": ["wat mobilite", "watmobilite", "\\bwat\\b"],
  "Petrol Ofisi e-POWER": ["petrol ofisi", "\\be-power\\b"],
  "EPSIS Emobility": ["\\bepsis\\b"],
  "As Plus Şarj": ["\\bas ?plus\\b"], "i-Şarj": ["\\bi-sarj\\b", "\\bispirli sarj\\b"], "KES": ["^kes\\b( \\||$)", "\\bklr enerji\\b"],
  "Royal Şarj": ["^royal\\b( \\||$)", "\\broyal sarj\\b", "\\bfederal elektrik\\b"], "Econ": ["\\benergy charging operator network\\b", "^econ\\b( \\||$)"],
  "Spectrum": ["\\bspectrum girisimcilik\\b"], "RHG Enertürk": ["\\brhg enerturk\\b", "\\benerturk rhg\\b"], "Doğuş Dijital Enerji": ["\\bdogus dijital\\b", "\\bdgdogusgida\\b"], "Swapp": ["\\bswapp\\b"], "ŞarjPlus": ["\\bsarj ?plus\\b"], "Tam Şarj": ["\\btam ?sarj\\b"],
  "TR Charge": ["\\btr charge\\b"], "Meis Charge": ["\\bmeis charge\\b"], "Mithra Pod": ["\\bmithra pod\\b"], "Promaster": ["\\bpromaster\\b"],
  "MyPower": ["\\bmypower\\b"], "EvSolt": ["\\bevsolt\\b"], "Tripy": ["\\btripy\\b"], "Checkpoint": ["\\bcheckpoint\\b"] }
const KNOWN_EXTRA: Record<string, string[]> = { "ZES": ["\\bzes\\b"], "Ovolt": ["\\bovolt\\b", "sharz"], "Tesla": ["tesla"], "Beefull": ["beefull"], "Aksa Şarj": ["\\baksa\\b"], "Enyakıt": ["enyakit", "en yakit"],
  "Petrol Ofisi": ["petrol ofisi"], "Opet": ["\\bopet\\b"], "BP": ["\\bbp\\b"], "Aytemiz": ["aytemiz"], "Power Şarj": ["powersarj", "power sarj"],
  "Zeplin": ["zeplin"], "Otojet": ["otojet"], "Oncharge": ["oncharge"], "D-Charge": ["d-charge", "d charge"], "5 Şarj": ["\\b5 sarj"], "otoWATT": ["otowatt"],
  "Efish": ["efish"], "EPSIS": ["epsis"], "EKA Enerji": ["eka enerji"], "Magic Line": ["magic line"], "K-Şarj": ["\\bk-sarj\\b", "\\bk sarj\\b", "\\bhunat enerji"], "Neva Şarj": ["neva sarj"], "TOGG": ["\\btogg\\b"], "CV Charging": ["charging vehicles", "\\bcv charging\\b", "\\bcw enerji"],
  "Acropol Şarj": ["\\bacropol\\b", "\\bgreenleaf yenilenebilir"],
  "Lumicle": ["\\blumicle\\b", "\\blumhouse enerji"], "Ecojet": ["\\becojet\\b", "\\bekojet\\b", "\\byeni surdurulebilir enerji"],
  "Şarjon": ["\\bsarjon\\b"], "Solinved": ["\\bsolinved\\b"], "MKS Şarj": ["\\bmks-sarj\\b", "\\bmks sarj\\b", "\\bmaksem elektro"],
  "AOS Technology": ["\\baostechnology\\b", "\\baos technology\\b"],
  "VoltUp": ["\\bvolt ?up\\b"], "RST Charge Point": ["\\brst\\b ?(charge|sarj|teknoloji)"],
  "BIG Station": ["\\bbig ?station\\b", "\\bwindmark\\b", "\\bbsx enerji"] }

export const ARACLAR = ["Togg", "Tesla", "BYD", "Renault", "Hyundai", "Kia", "MG", "Volvo", "BMW", "Mercedes-Benz", "Volkswagen", "Skoda", "Audi", "Peugeot", "Citroën", "Opel", "Fiat", "Ford", "Toyota", "Nissan", "Chery", "Mini", "Porsche", "Diğer"]

export const fold = (s: unknown) => String(s).toLocaleLowerCase("tr").replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c")
export const tarKey = (n: string) => fold(n || "").replace(/[^a-z0-9]/g, "")
export const reEsc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
const tr = (a: string, b: string) => a.localeCompare(b, "tr")
// Kampanya kimliği (bağlantılarda #kamp=…): veride "id" varsa o; yoksa kurum kimliği + kısa ad, sadeleştirilmiş; aynı ad ikinci kez geçerse "-2"
const slug = (x?: string) => fold(x || "").replace(/[^a-z0-9]+/g, "-").replace(/^-+/, "").slice(0, 40).replace(/-+$/, "")
export function kampIdleri(C: Kamp[]) {
  const n = new Map<string, number>(), m = new WeakMap<Kamp, string>()
  C.forEach(c => {
    const id = (c as Kamp & { id?: string }).id, b = id ? String(id) : `${c.kid}-${slug(c.tip === "ag" ? (c.kisa || c.big) : c.big)}`, k = (n.get(b) || 0) + 1
    n.set(b, k); m.set(c, k > 1 ? `${b}-${k}` : b)
  })
  return m
}
export const todayIst = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10)

// Haftanın belli günleri / ayın son günü (Türkiye saati)
const GUNLER = ["pazar", "pazartesi", "sali", "carsamba", "persembe", "cuma", "cumartesi"]
const bugunGun = () => GUNLER[new Date(todayIst() + "T00:00:00Z").getUTCDay()]
const ayinSonGunu = () => { const t = new Date(todayIst() + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + 1); return t.getUTCDate() === 1 }
export const gunlu = (c: Kamp) => c.ayin_son_gunu === true || (Array.isArray(c.gunler) && c.gunler.length > 0 && c.gunler.length < 7)
const GUN_AD: Record<string, string> = { pazar: "pazar", pazartesi: "pazartesi", sali: "salı", carsamba: "çarşamba", persembe: "perşembe", cuma: "cuma", cumartesi: "cumartesi" }
export const gunTxt = (c: Kamp) => {
  if (!gunlu(c)) return ""; if (c.ayin_son_gunu === true) return "Her ayın son günü"
  const g = GUNLER.filter(x => c.gunler!.includes(x)).map(x => GUN_AD[x])
  return "Her " + (g.length > 1 ? g.slice(0, -1).join(", ") + " ve " + g[g.length - 1] : g[0])
}
export const gunOk = (c: Kamp) => !gunlu(c) || (c.ayin_son_gunu === true ? ayinSonGunu() : c.gunler!.includes(bugunGun()))

export type Kamp = {
  kid: string; kurum: string; alt?: string; tip: "banka" | "ag" | "uygulama"; st: string[]; big?: string; det?: string; kosul?: string; join?: string; kisa?: string
  bas?: string; bit?: string; son?: string; link?: string; kontrol?: boolean; herkese?: boolean; gunler?: string[]; ayin_son_gunu?: boolean; arac?: string[]; iller?: string[]; kart?: string; eklendi?: string; resmi?: boolean
}
type Fiyat1 = { min?: number; max?: number; saatli?: { bas: string; bit: string; v: number }[]; saatli_liste?: string | null } | number | null
export type Tarife = { ac?: Fiyat1; dc?: Fiyat1; adlar?: string[]; uyg_dahil?: string; [k: string]: unknown }
export type Uygulama = { id: string; ad: string; ag?: string; tur: "ag" | "coklu" | string; aglar?: { ag: string; akim?: string; ad_desen?: string }[]; ortuk?: boolean }
export type ProfilArac = { id: string; marka: string; model: string; surum: string; kwh: number; wh: number | null; ac: number | null; dc: number | null; k: string; dk?: number; dka?: string; ad?: string; tk?: number; brut?: boolean }
export type Profil = { banka: string[]; ag: string[]; uyg: string[]; arac: string; il: string; araclar: ProfilArac[]; agx: string[] }

// Fiyat hesabında kullanılan istasyon alanları
export type KIst = {
  brand: string; name: string; addr: string; hasAc: boolean; hasDc: boolean
  pr: { ac?: number; dc?: number } | null; sk: string[]; tz: string[]; ts: Record<string, { bas: string; bit: string; v: number }[]> | null
  camp: Kamp[]; viaShell?: Kamp[]; gunDisi?: Kamp[]; shellTrugo?: boolean
}
// Saat bazlı kampanya (ör. "22:00–04:59", gece tarifesi): rozet ve listede saat simgesi
export const saatli = (c: Kamp) => /\d{1,2}[:.]\d{2}\s*[–-]\s*\d{1,2}[:.]\d{2}/.test([c.kisa, c.big].join(" ")) || /\bgece\b/i.test(c.big || "")
export type Fiyat = { v: number; max: number; min?: number; kind: "ac" | "dc"; own?: boolean; range?: boolean; tou?: unknown; touNow?: unknown }
export type Hesap = KIst & { mode: "ac" | "dc" | null; price: Fiyat | null; net?: Indirim | null }
export type Indirim = { v: number; r: number; c: Kamp; ek?: boolean }

export function kampanyalariDuzlestir(d: any): Kamp[] {
  const out: Kamp[] = []
  ;(d.bankalar || []).forEach((b: any) => (b.offers || []).forEach((o: any) => out.push({ kid: b.id, kurum: b.name, alt: b.sub, tip: "banka", ...o })))
  ;(d.istasyonlar || []).forEach((s: any) => (s.own || []).forEach((o: any) => out.push({ kid: s.id, kurum: s.name, alt: "Kendi uygulamasıyla şarjda", tip: "ag", st: [s.name], join: o.kosul, ...o })))
  ;(d.uygulamalar || []).forEach((u: any) => (u.offers || []).forEach((o: any) => out.push({ kid: u.id, kurum: u.name, tip: "uygulama", st: [], ...o,
    alt: "Uygulama kampanyası" + (o.kart ? ` · ${((d.bankalar || []).find((b: any) => b.id === o.kart) || {}).name || o.kart} kartıyla` : "") })))
  const today = todayIst()
  return out.filter(c => (!c.bit || c.bit >= today) && c.link && !DERLEME.some(h => c.link!.includes(h))).map(c => ({ ...c, st: c.st || [], resmi: true }))
}

// Kampanyanın kWh fiyatına etkisi (oran): %X → X/100; "75 TL bonus" + "350 TL+ şarjda" → 75/350; mil ve fiyat duyuruları hesaba katılmaz
const RATE = new WeakMap<Kamp, number | null>()
export function campRate(c: Kamp) {
  if (RATE.has(c)) return RATE.get(c)!
  let r: number | null = null
  const big = String(c.big || ""), det = String(c.det || "")
  const num = (x: string) => parseFloat(String(x).replace(/\./g, "").replace(",", "."))
  const pct = /%\s*(\d+(?:[.,]\d+)?)/.exec(big)
  if (pct) r = num(pct[1]) / 100
  else if (!/mil\b|TL\/kWh/i.test(big)) {
    const amt = /(\d[\d.]*)\s*TL/i.exec(big), thr = /(\d[\d.]*)\s*TL\s*\+/i.exec(det)
    if (amt && thr) {
      const parts = (/:\s*([\d\s+]+?)\s*TL/.exec(det) || [])[1]
      const n = parts ? parts.split("+").filter(x => x.trim()).length : 1
      r = num(amt[1]) / (num(thr[1]) * Math.max(1, n))
    }
  }
  r = r && r > 0 && r < .9 ? r : null
  RATE.set(c, r); return r
}
// Sabit kampanya fiyatı ("DC 10,90 TL/kWh"): akım türüne göre TL/kWh; yoksa null
export function sabitFiyat(c: Kamp, mode: string | null) {
  const t = [c.big, c.det].join(" · "), num = (x: string) => parseFloat(String(x).replace(",", "."))
  const m = new RegExp("\\b" + (mode || "").toUpperCase() + "\\s*(\\d{1,2}[,.]\\d{1,2})\\s*TL\\s*/\\s*kWh", "i").exec(t)
  if (mode && m) return num(m[1])
  const tek = /^\s*(\d{1,2}[,.]\d{1,2})\s*TL\s*\/\s*kWh/i.exec(String(c.big || ""))
  return tek ? num(tek[1]) : null
}
const COND = /seçili|listedeki istasyon|sahiplerine|sahibi olan|yalnızca .*müşteri|müşterilerine|abonelerine|abonesi|üyelerine|çalışanlarına|öğrencilere|togg/i
export const modeOk = (c: Kamp, s: Hesap) => { const t = [c.big, c.det].join(" "), dc = /\bDC\b/.test(t), ac = /\bAC\b/.test(t); return dc === ac || (dc ? s.mode === "dc" : s.mode === "ac") }
const birlesmez = (c: Kamp) => /birleş(mez|tirilemez|tirilmez)/i.test([c.det, c.kosul].join(" "))
const birlesir = (c: Kamp) => /\bbirleşir\b|birlikte (de )?(kullanılabilir|geçerli)/i.test([c.det, c.kosul].join(" "))
export const kampKey = (c: Kamp) => fold(c.kurum).replace(/[^a-z0-9]/g, "")
export const seciliKamp = (c: Kamp) => c.tip === "ag" && /seçili|listedeki istasyon/i.test([c.det, c.kosul, c.join, c.big, c.kisa].join(" "))

export type Motor = ReturnType<typeof motorKur>

// kamp: kampanyalar.json, tar: tarifeler.json, uygv: uygulamalar.json, profil: localStorage'daki ham profil
export function motorKur(kamp: any, tar: any, uygv: any, profilHam: any) {
  const D = kamp || { bankalar: [], istasyonlar: [], uygulamalar: [] }
  const C = kampanyalariDuzlestir(D)
  const TAR: Record<string, Tarife> = (tar && tar.aglar) || {}
  const UYGV: Uygulama[] = (uygv && uygv.uygulamalar) || []
  const NETS: string[] = (D.istasyonlar || []).map((s: any) => s.name)
  const BANKS: { id: string; name: string }[] = (D.bankalar || []).map((b: any) => ({ id: b.id, name: b.name })).sort((a: any, b: any) => tr(a.name, b.name))
  const UYGS: { id: string; name: string }[] = (D.uygulamalar || []).map((u: any) => ({ id: u.id, name: u.name })).sort((a: any, b: any) => tr(a.name, b.name))
  const NETC: Record<string, Kamp[]> = {}
  C.forEach(c => c.st.forEach(s => { if (s !== ALL) (NETC[s] = NETC[s] || []).push(c) }))
  const NET_RES: [string, RegExp][] = []
  const pat = (p: string) => p.includes("\\b") ? p : reEsc(p)
  const add = (name: string, pats: string[]) => NET_RES.push([name, new RegExp(pats.map(pat).join("|"))])
  NETS.forEach(n => add(n, ALIAS[n] || KNOWN_EXTRA[n] || [fold(n)]))
  const names = new Set<string>()
  C.forEach(c => c.st.forEach(s => { if (s !== ALL && !NETS.includes(s) && !/uygulama/i.test(s)) names.add(s) }))
  names.forEach(n => add(n, ALIAS[n] || KNOWN_EXTRA[n] || [fold(n)]))
  Object.entries(KNOWN_EXTRA).forEach(([n, p]) => { if (!NET_RES.some(([x]) => x === n)) add(n, p) })

  // Önce marka / işletmeci / ağ alanları, bunlarda bilinen marka yoksa istasyon adı aranır
  function brandOf(t: { brand?: string; operator?: string; network?: string; name?: string }) {
    for (const parts of [[t.brand, t.operator, t.network], [t.name]]) {
      const hay = fold(parts.filter(Boolean).join(" | "))
      if (hay) for (const [n, re] of NET_RES) if (re.test(hay)) return { name: n, known: true }
    }
    return { name: (t.brand || t.operator || t.network || "").trim().slice(0, 28), known: false }
  }

  const TARX = new Map<string, Tarife>()
  Object.entries(TAR).forEach(([k, x]) => [k, ...(x.adlar || [])].forEach(a => TARX.set(tarKey(a), x)))
  const tarOf = (net: string) => !net ? null : TAR[net] || TARX.get(tarKey(net)) || null

  function priceFor(net: string, mode: "ac" | "dc" | null, st?: KIst): Fiyat | null {
    const x = tarOf(net)
    if (!x) return null
    const pick = (k: "ac" | "dc"): Fiyat | null => {
      let p: any = x[k]; if (p === null || p === undefined) return null
      if (st && st.ts && Array.isArray(st.ts[k]) && st.ts[k].length) p = { ...(typeof p === "object" ? p : {}), saatli: st.ts[k], saatli_liste: null }
      if (Array.isArray(p.saatli) && p.saatli.length && (!p.saatli_liste || (st && st.tz && st.tz.includes(p.saatli_liste)))) {
        const now = new Date(Date.now() + 3 * 3600e3), m = now.getUTCHours() * 60 + now.getUTCMinutes()
        const mins = (t: string) => { const [h, mm] = t.split(":").map(Number); return h * 60 + mm }
        const cur = p.saatli.find((z: any) => { const a = mins(z.bas), b = mins(z.bit); return a <= b ? m >= a && m < b : m >= a || m < b }) || p.saatli[0]
        return { v: cur.v, max: cur.v, min: cur.v, kind: k, range: false, tou: p.saatli, touNow: cur }
      }
      const min = typeof p === "number" ? p : p.min, max = typeof p === "number" ? p : (p.max ?? p.min)
      return typeof min === "number" && typeof max === "number" ? { v: max, max, min, kind: k, range: max > min } : null
    }
    if (mode) return pick(mode)
    const a = pick("ac"), d = pick("dc")
    return a && d ? (d.v >= a.v ? d : a) : (a || d)
  }
  // İstasyonun kendi (ağın resmi haritasından gelen) fiyatı varsa o, yoksa ağın liste fiyatı
  function stationPrice(s: KIst, mode: "ac" | "dc" | null): Fiyat | null {
    const own = s.pr, k = mode || (own && (own.ac != null ? "ac" : own.dc != null ? "dc" : null))
    if (own && k && typeof own[k] === "number") return { v: own[k]!, max: own[k]!, kind: k, own: true }
    return priceFor(s.brand, mode, s)
  }

  /* ---- Profil ---- */
  const sanitize = (arr: unknown, allowed: string[]) => [...new Set((Array.isArray(arr) ? arr : []).filter((x): x is string => typeof x === "string" && allowed.includes(x)))]
  const appNet = (n: string) => UYGS.find(u => u.name === n)
  const uygSecenek = () => [...UYGS, ...UYGV.filter(a => a.tur === "coklu" && !UYGS.some(u => u.id === a.id)).map(a => ({ id: a.id, name: a.ad }))].sort((a, b) => tr(a.name, b.name))
  const agSecenek = () => [...new Set([...NETS, ...UYGV.filter(a => a.tur === "ag" && a.ag).map(a => a.ag!)])]
  const agTum = () => [...new Set([...Object.keys(TAR), ...agSecenek()])].sort(tr)
  const one = (v: unknown, allowed: string[]) => typeof v === "string" && allowed.includes(v) ? v : ""
  function aracNorm(arr: unknown): ProfilArac[] {
    const str = (v: unknown, n: number) => typeof v === "string" ? v.slice(0, n) : ""
    const num = (v: unknown, a: number, b: number) => typeof v === "number" && isFinite(v) && v >= a && v <= b ? v : null
    return (Array.isArray(arr) ? arr : []).filter((x: any) => x && typeof x === "object" && /^[a-z0-9-]{1,90}$/.test(x.id || "")).slice(0, 6).map((x: any) => {
      const o: ProfilArac = { id: x.id, marka: str(x.marka, 40), model: str(x.model, 60), surum: str(x.surum, 80), kwh: num(x.kwh, 5, 250)!, wh: num(x.wh, 80, 500),
        ac: num(x.ac, 1, 50), dc: num(x.dc, 5, 1000), k: x.k === "resmi" || x.k === "db" ? x.k : "oed" }
      const dk = num(x.dk, 5, 240); if (dk && /^\d{1,2}-\d{2,3}$/.test(x.dka || "")) { o.dk = dk; o.dka = x.dka }
      const ad = str(x.ad, 30).trim(), tk = num(x.tk, 80, 500)
      if (ad) o.ad = ad; if (tk) o.tk = tk
      if (typeof x.brut === "boolean") o.brut = x.brut
      return o
    }).filter(o => o.marka && o.model && o.kwh)
  }
  function normProfile(j: any): Profil {
    const tum = agTum(), ag = sanitize(j.ag, tum), uyg = sanitize(j.uyg, uygSecenek().map(u => u.id))
    ag.filter(appNet).forEach(n => { if (!uyg.includes(appNet(n)!.id)) uyg.push(appNet(n)!.id) })
    return { banka: sanitize(j.banka, BANKS.map(b => b.id)), ag: ag.filter(n => !appNet(n)), uyg, arac: one(j.arac, ARACLAR), il: typeof j.il === "string" ? j.il.slice(0, 40) : "", araclar: aracNorm(j.araclar),
      agx: sanitize(j.agx, tum).filter(n => !ag.includes(n)) }
  }
  const P: Profil = profilHam && profilHam.v === 1 ? normProfile(profilHam) : { banka: [], ag: [], uyg: [], arac: "", il: "", araclar: [], agx: [] }
  const profileEmpty = () => !P.banka.length && !P.ag.length && !P.uyg.length
  // Profilde seçilen şarj ağları + seçilen uygulamalardan adı bir şarj ağı olanlar
  const agler = () => [...new Set([...P.ag, ...UYGS.filter(u => P.uyg.includes(u.id) && NETS.includes(u.name)).map(u => u.name)])]

  /* ---- Uygulamalar (uygulamalar.json) ---- */
  const agEsit = (a?: string, b?: string) => !!a && !!b && (a === b || tarKey(a) === tarKey(b) || (!!tarOf(a) && tarOf(a) === tarOf(b)))
  const DESEN = new Map<string, RegExp | null>()
  const desenOk = (d: string | undefined, s: KIst) => {
    if (!d) return true
    if (!DESEN.has(d)) { let r: RegExp | null = null; try { r = new RegExp(d) } catch { /* geçersiz desen */ } DESEN.set(d, r) }
    const r = DESEN.get(d); return !!r && r.test(fold([s.name, s.addr].join(" ")))
  }
  function uygulamalarOf(s: KIst) {
    if (!s || !s.brand) return []
    const own = UYGV.find(a => a.tur !== "coklu" && agEsit(a.ag, s.brand))
    const out: { app: Uygulama; tip: string; akim: string | null; ok: boolean }[] = [{ app: own || { id: "ag:" + tarKey(s.brand), ad: s.brand, ag: s.brand, tur: "ag", ortuk: true }, tip: "kendi", akim: null, ok: true }]
    for (const a of UYGV) {
      if (a === own) continue
      const m = (a.aglar || []).find(x => agEsit(x.ag, s.brand) && desenOk(x.ad_desen, s))
      if (!m) continue
      const akim = m.akim === "ac" || m.akim === "dc" ? m.akim : null
      out.push({ app: a, tip: a.tur === "coklu" ? "coklu" : "ortak", akim, ok: !akim || (akim === "dc" ? !!s.hasDc : !!s.hasAc) })
    }
    return out
  }
  const UYH = new WeakMap<KIst, Set<string>>()
  const uygIdleri = (s: KIst) => { let x = UYH.get(s); if (!x) { x = new Set(uygulamalarOf(s).filter(o => o.ok && !o.app.ortuk).map(o => o.app.id)); UYH.set(s, x) } return x }
  const uygBul = (id: string) => UYGV.find(a => a.id === id) || null
  // Kullanıcının uygulamaları: profilde seçilenler + seçilen ağların kendi uygulamaları
  const benimUyg = () => { const m = new Set(P.uyg), ag = agler(); for (const a of UYGV) if (a.ag && ag.some(n => agEsit(n, a.ag))) m.add(a.id); return m }
  function dolasimAglar() {
    const ag = agler(), out: [string, string[]][] = []
    for (const id of benimUyg()) {
      const a = uygBul(id); if (!a) continue
      const l = (a.aglar || []).filter(x => !ag.some(n => agEsit(n, x.ag)) && !P.agx.some(n => agEsit(n, x.ag))).map(x => x.ag + (x.akim ? ` (yalnızca ${x.akim.toUpperCase()})` : ""))
      if (l.length) out.push([a.ad, l])
    }
    return out
  }
  // "Yalnızca kullandığım ağlar" özeti: profildeki ağ ve uygulamalar, uygulamalarla gelen ağ sayısı
  function agOzet() {
    const ag = agler().filter(n => !appNet(n)), uy = uygSecenek().filter(u => P.uyg.includes(u.id)).map(u => u.name)
    const ek = new Set(dolasimAglar().flatMap(([, l]) => l.map(x => x.replace(/ \(.*\)$/, "")))).size
    return { bos: !ag.length && !uy.length, adlar: [...ag, ...uy], ek }
  }
  // Rota planlamada "yalnızca kullandığım ağlar ve uygulamalar" süzgeci
  function kullandigim() {
    const ag = agler(), uy = benimUyg(), haf = new Map<string, boolean>()
    const var_ = (b: string) => { let v = haf.get(b); if (v === undefined) { v = ag.some(n => agEsit(n, b)); haf.set(b, v) } return v }
    const cik = (b: string) => P.agx.length > 0 && P.agx.some(n => agEsit(n, b)) && !var_(b)
    return (s: KIst) => !cik(s.brand) && (var_(s.brand) || (uy.size > 0 && [...uygIdleri(s)].some(id => uy.has(id))))
  }

  /* ---- Kampanyaların istasyona uygulanması ---- */
  const conditional = (c: Kamp) => (c.arac && c.arac.length) ? !c.arac.includes(P.arac) : typeof c.herkese === "boolean" ? !c.herkese : COND.test([c.det, c.kosul].join(" "))
  const bankCond = (c: Kamp) => (c.arac && c.arac.length && !c.arac.includes(P.arac)) || COND.test([c.det, c.kosul].join(" ").replace(/seçili (şarj )?ağ\S*/gi, ""))
  const generalOffers = () => C.filter(c => (c.tip === "banka" || c.tip === "uygulama") && c.st.includes(ALL) && !c.kontrol && gunOk(c))
  const uygOk = (c: Kamp) => profileEmpty() || (c.kart ? (P.banka.length ? P.banka.includes(c.kart) : true) : (P.uyg.length ? P.uyg.includes(c.kid) : true))
  function stationOffers(s: KIst) {
    const own = s.camp || [], general = generalOffers()
    const all = [...own, ...general.filter(c => !own.includes(c))]
    return profileEmpty() ? all : all.filter(c => c.tip === "ag" || (c.tip === "uygulama" ? uygOk(c) : (P.banka.length ? P.banka.includes(c.kid) : true)))
  }
  // Ağın kendi indirimi: yalnızca geçerli olduğu kesin bilinen istasyonlarda
  function netDiscount(s: Hesap): Indirim | null {
    if (!s.price) return null
    let best: Indirim | null = null
    for (const c of s.camp) {
      if (c.tip !== "ag") continue
      const listed = seciliKamp(c) ? s.sk && s.sk.includes(kampKey(c)) : !conditional(c)
      const sf = sabitFiyat(c, s.price.kind || s.mode)
      if (sf && listed && sf < s.price.v && !(s.viaShell && s.viaShell.includes(c))) {
        if (!best || sf < best.v) best = { v: sf, r: 1 - sf / s.price.v, c }
        continue
      }
      const r = campRate(c); if (!r || !listed || !modeOk(c, s) || (s.viaShell && s.viaShell.includes(c))) continue
      const v = s.price.v * (1 - r)
      if (!best || v < best.v) best = { v, r, c }
    }
    return best
  }
  // Kartla: ağın indirimi varsa kart indirimi onun üzerine (kart kampanyası "birleşmez" demiyorsa)
  const cardPrice = (s: Hesap, c: Kamp, r: number) => { const ek = !!(s.net && !birlesmez(c)); return { v: (ek ? s.net!.v : s.price!.v) * (1 - r), ek } }
  // Uygulamayla: liste fiyatına (kampanya açıkça "birleşir" demiyorsa); fiyata zaten işlenmişse (uyg_dahil) yeniden uygulanmaz
  function appPrice(s: Hesap, c: Kamp, r: number) {
    const td = tarOf(s.brand)
    if (td && td.uyg_dahil === c.kid) return { v: s.price!.v, ek: false }
    const ek = !!(s.net && birlesir(c))
    return { v: (ek ? s.net!.v : s.price!.v) * (1 - r), ek }
  }
  function bestDeal(s: Hesap): Indirim | null {
    if (!s.price) return null
    let best: Indirim | null = null
    for (const c of stationOffers(s)) {
      if (c.tip !== "banka" && c.tip !== "uygulama") continue
      const r = campRate(c); if (!r || bankCond(c) || (s.viaShell && s.viaShell.includes(c))) continue
      const k = c.tip === "uygulama" ? appPrice(s, c, r) : cardPrice(s, c, r)
      if (!best || k.v < best.v) best = { v: k.v, r, c, ek: k.ek }
    }
    return best
  }
  // Saat bazlı ağ kampanyası (ör. Shell gece tarifesi) ağın tarifesinde istasyon listesine bağlıysa (saatli_liste) yalnızca o listedeki
  // istasyonlarda (tz) geçerlidir: listede olmayan istasyonda — Shell sahasındaki Trugo dahil — gösterilmez
  function listeDisi(c: Kamp, s: { tz?: string[] | null }) {
    if (c.tip !== "ag" || !saatli(c)) return false
    const x: any = tarOf(c.kurum), l = (x && ((x.dc && x.dc.saatli_liste) || (x.ac && x.ac.saatli_liste))) || null
    return !!l && !(s.tz || []).includes(l)
  }
  // İstasyona geçerli kampanyaları bağlar (ana sitedeki fromRec + enrich)
  function enrich(s: KIst) {
    s.camp = NETC[s.brand] || []
    s.sk = s.sk || []
    const hazir = (c: Kamp) => !c.kontrol && !(c.bas && c.bas > todayIst())
    s.gunDisi = s.camp.filter(c => hazir(c) && !gunOk(c))
    s.camp = s.camp.filter(c => hazir(c) && gunOk(c) && (!seciliKamp(c) || s.sk.includes(kampKey(c))) && !listeDisi(c, s))
    s.viaShell = []
    if (/trugo/i.test(s.brand) && /shell/i.test(fold([s.name, s.addr].join(" ")))) {
      s.shellTrugo = true
      s.viaShell = (NETC["Shell Recharge"] || []).filter(c => hazir(c) && gunOk(c) && !s.camp.includes(c) && !listeDisi(c, s))
      s.camp = [...s.camp, ...s.viaShell]
    }
  }
  // Rota planlama: istasyonun DC fiyatı (liste, ağ indirimi, profildeki kart / uygulama kampanyası)
  function rotaFiyat(s: KIst) {
    const x: Hesap = { ...s, mode: "dc", price: stationPrice(s, "dc") }; if (!x.price) return null
    x.net = netDiscount(x)
    const deal = profileEmpty() ? null : bestDeal(x)
    let v = x.net ? x.net.v : x.price.v, c: Kamp | null = x.net ? x.net.c : null
    if (deal && deal.v < v) { v = deal.v; c = deal.c }
    return { v, liste: x.price.v, c }
  }

  return { C, NETS, BANKS, UYGS, NETC, P, profileEmpty, agler, brandOf, tarOf, listeDisi, priceFor, stationPrice, stationOffers, netDiscount, bestDeal, enrich, rotaFiyat,
    agEsit, uygulamalarOf, uygIdleri, benimUyg, dolasimAglar, agOzet, kullandigim, conditional,
    generalOffers, cardPrice, appPrice, uygBul, desenOk, UYGV, D, TAR, agTum, appNet, uygSecenek, agSecenek, aracNorm, normProfile, bankName: (id: string) => (BANKS.find(b => b.id === id) || { name: id }).name }
}

// Kampanya profile uyuyor mu (site/index.html → mine / uygMine): Kampanyalar'daki "Bana uyanlar" ve Profilim'deki sayı
export function kampUyar(K: Motor, c: Kamp) {
  const P = K.P, agler = K.agler()
  if (c.arac && c.arac.length && P.arac && !c.arac.includes(P.arac)) return false
  if (c.iller && c.iller.length && P.il && !c.iller.includes(P.il)) return false
  if (K.profileEmpty()) return true
  if (c.tip === "banka") {
    if (P.banka.length && !P.banka.includes(c.kid || "")) return false
    if (agler.length && !(c.st.includes(ALL) || c.st.some(s => agler.includes(s)))) return false
    return true
  }
  if (c.tip === "uygulama") {
    if (c.kart && P.banka.length && !P.banka.includes(c.kart)) return false
    return P.uyg.includes(c.kid || "") || c.st.includes(ALL) || c.st.some(s => agler.includes(s)) || (!P.uyg.length && !P.ag.length)
  }
  return agler.length ? agler.includes(c.kurum) : true
}

export function profilOku(): any {
  try { return JSON.parse(localStorage.getItem(PKEY) || "null") } catch { return null }
}
