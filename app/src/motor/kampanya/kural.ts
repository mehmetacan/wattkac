// Kampanya metninden çıkarılan kurallar: geçerlilik günleri, oran, sabit fiyat, koşul ve birleşme.
import { fold } from "@/lib/metin"
import { trDakika, trGun } from "@/lib/trSaat"
import type { Akim, Hesap, Kamp, KampanyaDosyasi } from "./tipler"

/** Bütün ağlarda geçerli kampanyanın "st" değeri. */
export const ALL = "Tüm şarj istasyonları"
/** Derleme siteleri kaynak sayılmaz (CLAUDE.md → Kaynak). */
const DERLEME = ["sarjharitasi", "sarjevi", "hangikredi", "sarjkampanya", "arabamsarj", "donanimhaber"]

/** Hesabın yapıldığı an: rota planında durağa varış, diğer her yerde şimdi (null). */
const AN: { ms: number | null } = { ms: null }
/** f içindeki gün ve saat kurallarını (geçerli gün, saatli tarife) verilen ana göre hesaplar. */
export function anda<T>(ms: number, f: () => T): T {
  const onceki = AN.ms
  AN.ms = ms
  try {
    return f()
  } finally {
    AN.ms = onceki
  }
}

/** Bugünün tarihi binlerce istasyonda defalarca sorulur: dakikada bir hesaplanır. */
const BUGUN = { t: -Infinity, g: "" }
const BUGUN_ARALIK_MS = 60_000
/** Türkiye saatine göre bugünün (anda içinde o anın) tarihi (YYYY-AA-GG). */
export function todayIst() {
  if (AN.ms !== null) return trGun(AN.ms)
  const simdi = Date.now()
  if (simdi - BUGUN.t >= BUGUN_ARALIK_MS || simdi < BUGUN.t) {
    BUGUN.t = simdi
    BUGUN.g = trGun(simdi)
  }
  return BUGUN.g
}
/** Türkiye saatine göre şu anki (anda içinde o anın) dakika (gün içinde). */
export const dakikaIst = () => trDakika(AN.ms ?? Date.now())

const GUNLER = ["pazar", "pazartesi", "sali", "carsamba", "persembe", "cuma", "cumartesi"]
const GUN_AD: Record<string, string> = {
  sali: "salı",
  carsamba: "çarşamba",
  persembe: "perşembe",
}
/** Günün adı ve ayın son günü olup olmadığı; gün değişince yeniden hesaplanır. */
const GUN = { g: "", ad: "", son: false }
function gun() {
  const g = todayIst()
  if (GUN.g !== g) {
    const t = new Date(g + "T00:00:00Z")
    GUN.ad = GUNLER[t.getUTCDay()]
    t.setUTCDate(t.getUTCDate() + 1)
    Object.assign(GUN, { g, son: t.getUTCDate() === 1 })
  }
  return GUN
}
const bugunGun = () => gun().ad
const ayinSonGunu = () => gun().son

/** Kampanya yalnızca haftanın belli günlerinde ya da ayın son günü mü geçerli. */
export const gunlu = (c: Kamp) => c.ayin_son_gunu === true || (!!c.gunler?.length && c.gunler.length < 7)

/** Geçerli günlerin okunur hâli ("Her salı ve perşembe"); her gün geçerliyse boş. */
export function gunTxt(c: Kamp) {
  if (!gunlu(c)) return ""
  if (c.ayin_son_gunu === true) return "Her ayın son günü"
  const g = GUNLER.filter(x => c.gunler?.includes(x)).map(x => GUN_AD[x] ?? x)
  return "Her " + (g.length > 1 ? g.slice(0, -1).join(", ") + " ve " + g[g.length - 1] : g[0])
}

/** Kampanya bugün geçerli mi (gün kuralı açısından). */
export const gunOk = (c: Kamp) =>
  !gunlu(c) || (c.ayin_son_gunu === true ? ayinSonGunu() : (c.gunler ?? []).includes(bugunGun()))

/** Kampanya sürüyor mu: uygulama gece yarısını geçince de açık kalabildiği için yüklerken değil, sorulurken bakılır. */
export const bitmedi = (c: Kamp) => !c.bit || c.bit >= todayIst()
/** Kampanya doğrulanmış, başlamış ve bitmemiş mi. */
export const hazir = (c: Kamp) => !c.kontrol && !(c.bas && c.bas > todayIst()) && bitmedi(c)

/** Saat bazlı kampanya (ör. "22:00–04:59", gece tarifesi). */
export const saatli = (c: Kamp) =>
  /\d{1,2}[:.]\d{2}\s*[–-]\s*\d{1,2}[:.]\d{2}/.test([c.kisa, c.big].join(" ")) || /\bgece\b/i.test(c.big || "")

const sayi = (x: string) => parseFloat(x.replace(/\./g, "").replace(",", "."))
const ORAN = new WeakMap<Kamp, number | null>()

/** "75 TL bonus" + "350 TL+ şarjda" → 75/350; birden çok eşik ("350 + 350 TL") varsa eşik sayısına bölünür. */
function tutarOrani(big: string, det: string) {
  if (/mil\b|TL\/kWh/i.test(big)) return null
  const tutar = /(\d[\d.]*)\s*TL/i.exec(big)
  const esik = /(\d[\d.]*)\s*TL\s*\+/i.exec(det)
  if (!tutar || !esik) return null
  const parcalar = /:\s*([\d\s+]+?)\s*TL/.exec(det)?.[1]
  const adet = parcalar ? parcalar.split("+").filter(x => x.trim()).length : 1
  return sayi(tutar[1]) / (sayi(esik[1]) * Math.max(1, adet))
}

/** Kampanyanın kWh fiyatına etkisi (0–0,9 arası oran); mil ve fiyat duyuruları için null. */
export function campRate(c: Kamp) {
  const onceki = ORAN.get(c)
  if (onceki !== undefined) return onceki
  const big = String(c.big || "")
  const yuzde = /%\s*(\d+(?:[.,]\d+)?)/.exec(big)
  const r = yuzde ? sayi(yuzde[1]) / 100 : tutarOrani(big, String(c.det || ""))
  const sonuc = r && r > 0 && r < 0.9 ? r : null
  ORAN.set(c, sonuc)
  return sonuc
}

const ondalik = (x: string) => parseFloat(x.replace(",", "."))
/** Sabit kampanya fiyatı ("DC 10,90 TL/kWh"): akım türüne göre TL/kWh; yoksa null. */
export function sabitFiyat(c: Kamp, mode: string | null) {
  const t = [c.big, c.det].join(" · ")
  const akimli = new RegExp(
    "\\b" + (mode || "").toUpperCase() + "\\s*(\\d{1,2}[,.]\\d{1,2})\\s*TL\\s*/\\s*kWh",
    "i",
  ).exec(t)
  if (mode && akimli) return ondalik(akimli[1])
  const tek = /^\s*(\d{1,2}[,.]\d{1,2})\s*TL\s*\/\s*kWh/i.exec(String(c.big || ""))
  return tek ? ondalik(tek[1]) : null
}

/** Metinde yalnızca DC ya da yalnızca AC geçiyorsa o akım; ikisi de geçmiyor ya da ikisi de geçiyorsa null. */
function kampAkimi(c: Kamp): Akim | null {
  const t = [c.big, c.det].join(" ")
  const dc = /\bDC\b/.test(t)
  const ac = /\bAC\b/.test(t)
  if (dc === ac) return null
  return dc ? "dc" : "ac"
}
/** Kampanya istasyonun şu anki akım türünde geçerli mi. */
export const modeOk = (c: Kamp, s: Hesap) => {
  const a = kampAkimi(c)
  return !a || s.mode === a
}
/** Kampanya istasyonun sahip olduğu akım türlerinden birinde geçerli mi. */
export const akimOk = (c: Kamp, s: { hasAc: boolean; hasDc: boolean }) => {
  const a = kampAkimi(c)
  return !a || (a === "dc" ? s.hasDc : s.hasAc)
}

/** Herkese açık olmayan kampanya metni (seçili istasyon, araç sahibi, abone, üye…). */
export const KOSUL =
  /seçili|listedeki istasyon|sahiplerine|sahibi olan|yalnızca .*müşteri|müşterilerine|abonelerine|abonesi|üyelerine|çalışanlarına|öğrencilere|togg/i
const kosulMetni = (c: Kamp) => [c.det, c.kosul].join(" ")
export const birlesmez = (c: Kamp) => /birleş(mez|tirilemez|tirilmez)/i.test(kosulMetni(c))
export const birlesir = (c: Kamp) => /\bbirleşir\b|birlikte (de )?(kullanılabilir|geçerli)/i.test(kosulMetni(c))

/** Kampanyanın kurum anahtarı (istasyon verisindeki sk listesiyle eşleşir). */
export const kampKey = (c: Kamp) => fold(c.kurum).replace(/[^a-z0-9]/g, "")
/** Ağın yalnızca seçili istasyonlarında geçerli kampanyası. */
const SECILI = new WeakMap<Kamp, boolean>()
/** Ağın yalnızca seçili istasyonlarda geçerli kampanyası mı (her istasyonda sorulduğu için kampanya başına bir kez hesaplanır). */
export function seciliKamp(c: Kamp) {
  let v = SECILI.get(c)
  if (v === undefined) {
    v = c.tip === "ag" && /seçili|listedeki istasyon/i.test([c.det, c.kosul, c.join, c.big, c.kisa].join(" "))
    SECILI.set(c, v)
  }
  return v
}

const slug = (x?: string) =>
  fold(x || "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, 40)
    .replace(/-+$/, "")

/** Bağlantılardaki (#kamp=…) kampanya kimlikleri: veride id varsa o; yoksa kurum + kısa ad, aynısı tekrar ederse "-2". */
export function kampIdleri(C: Kamp[]) {
  const sayac = new Map<string, number>()
  const kimlik = new WeakMap<Kamp, string>()
  for (const c of C) {
    const taban = c.id ? String(c.id) : `${c.kid}-${slug(c.tip === "ag" ? c.kisa || c.big : c.big)}`
    const n = (sayac.get(taban) || 0) + 1
    sayac.set(taban, n)
    kimlik.set(c, n > 1 ? `${taban}-${n}` : taban)
  }
  return kimlik
}

const bankaKampanyalari = (d: KampanyaDosyasi): Kamp[] =>
  (d.bankalar || []).flatMap(b =>
    (b.offers || []).map(o =>
      Object.assign({ kid: b.id, kurum: b.name, alt: b.sub, tip: "banka" as const, st: [] }, o),
    ),
  )

const agKampanyalari = (d: KampanyaDosyasi): Kamp[] =>
  (d.istasyonlar || []).flatMap(s =>
    (s.own || []).map(o =>
      Object.assign(
        {
          kid: s.id,
          kurum: s.name,
          tip: "ag" as const,
          st: [s.name],
          join: o.kosul,
        },
        o,
      ),
    ),
  )

/** Kampanyası olan ve olmayan bütün bankalar, her biri bir kez. */
export function tumBankalar(d: KampanyaDosyasi): { id: string; name: string }[] {
  const olan = d.bankalar || []
  return [...olan, ...(d.banka_listesi || []).filter(x => !olan.some(b => b.id === x.id))]
}

/** Uygulama kampanyası; kartla sınırlıysa alt alanında "<banka> kartıyla" yazar (kartta şart olarak gösterilir). */
function uygulamaKampanyalari(d: KampanyaDosyasi): Kamp[] {
  const bankaAdi = (id: string) => tumBankalar(d).find(b => b.id === id)?.name || id
  return (d.uygulamalar || []).flatMap(u =>
    (u.offers || []).map(o =>
      Object.assign({ kid: u.id, kurum: u.name, tip: "uygulama" as const, st: [] }, o, {
        alt: o.kart ? bankaAdi(o.kart) + " kartıyla" : "",
      }),
    ),
  )
}

/** Süresi dolmamış ve resmi kaynaklı (derleme sitesine bağlanmayan) kampanya. */
const yayinda = (c: Kamp, bugun: string) =>
  (!c.bit || c.bit >= bugun) && !!c.link && !DERLEME.some(h => c.link?.includes(h))

/** Dosyadaki kurum ve teklifleri tek kampanya listesine çevirir; süresi dolanlar ve derleme sitesi kaynaklılar atılır. */
export function kampanyalariDuzlestir(d: KampanyaDosyasi): Kamp[] {
  const bugun = todayIst()
  const out = [...bankaKampanyalari(d), ...agKampanyalari(d), ...uygulamaKampanyalari(d)].filter(c => yayinda(c, bugun))
  for (const c of out) {
    c.st ||= []
    c.resmi = true
  }
  return out
}
