// Rota sayfasının kayıtlı tercihleri ve aracı.
import { jsonOku, jsonYaz } from "@/lib/depo"
import { trAn } from "@/lib/trSaat"
import type { Ayar } from "@/motor/plan"
import type { Arac, Veri } from "@/motor/veri"

const AYAR = "wk.rota.ayar"
const ESKI_AYAR = "wk.rota"
const ARAC = "wk.rota.arac"

const VARSAYILAN: Ayar = {
  s0: 80,
  sv: 15,
  si: 15,
  sx: 30,
  sa: 65,
  sm: 85,
  es: true,
  guc: 100,
  sap: 1,
  hz: 130,
  tk: null,
  t0: 0,
  ag: false,
}

const SAYILAR = ["s0", "sv", "si", "sx", "sa", "sm", "guc", "sap", "hz"] as const
const SECIMLER = ["es", "ag"] as const

/** Ana sitedeki eski rota planlamanın kaydı ("wk.rota", sürüm 2): bilinen alanlar türü tutuyorsa alınır. */
function eskiAyar(e: Record<string, unknown>): Partial<Ayar> {
  const o: Partial<Ayar> = {}
  for (const k of SAYILAR) if (typeof e[k] === "number") o[k] = e[k]
  for (const k of SECIMLER) if (typeof e[k] === "boolean") o[k] = e[k]
  return o
}

const nesneMi = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object"

function kayitliAyar(): Partial<Ayar> {
  const y = jsonOku(AYAR)
  if (nesneMi(y)) return y as Partial<Ayar>
  const e = jsonOku(ESKI_AYAR)
  return nesneMi(e) && e.v === 2 ? eskiAyar(e) : {}
}

/** Kayıtlı tercihler (çıkış zamanı kaydedilmez, her açılışta şimdi olur). */
export const ayarOku = (): Ayar => ({ ...VARSAYILAN, ...kayitliAyar(), t0: Date.now() })

const GECICI = ["guc", "sap", "hz", "sv", "si", "sx"] as const
/** Tercihler, asistanın yalnızca bu plan için değiştirdikleri kayıtlı hâliyle. */
export function kalici(ay: Ayar, kayitli: Ayar, plan: Partial<Ayar> = {}): Ayar {
  const o = { ...ay }
  for (const k of GECICI) if (o[k] === plan[k]) o[k] = kayitli[k]
  return o
}

export function ayarYaz(a: Ayar) {
  const { t0: _, kesin: __, ...kayit } = a
  jsonYaz(AYAR, kayit)
}

type AracVerisi = Pick<Veri, "motor" | "araclar">

/** Profildeki araç: araclar.json'daki güncel kaydı, yoksa profildeki kopyası; takma ad korunur. */
export function aracBul(v: AracVerisi, id: string): Arac | null {
  const p = v.motor.profil.araclar.find(x => x.id === id)
  const x = v.araclar.find(r => r.id === id)
  if (x) return p?.ad ? { ...x, ad: p.ad } : x
  return p?.wh ? { ...p, wh: p.wh } : null
}

const varsayilanArac = (v: AracVerisi) => v.motor.profil.araclar[0]?.id ?? ""

/** Rota sayfasında seçilen araç; profildeki varsayılan araç o seçimden sonra değiştiyse profildeki. */
export function kayitliArac(v: AracVerisi) {
  const k = jsonOku(ARAC)
  const p = varsayilanArac(v)
  // Önceki sürüm yalnızca kimliği yazardı: profilde araç varsa o geçerlidir
  const { id, profil } = nesneMi(k) ? k : { id: k, profil: "" }
  const sec = typeof id === "string" && profil === p ? id : p
  return sec ? aracBul(v, sec) : null
}

export const aracYaz = (v: AracVerisi, a: Arac) => jsonYaz(ARAC, { id: a.id, profil: varsayilanArac(v) })

/** datetime-local alanının Türkiye saatli değeri. */
export const trZaman = (ms: number) => trAn(ms).toISOString().slice(0, 16)
/** Çıkış alanındaki Türkiye saatinin anı; alan boşsa NaN. */
export const trZamandan = (x: string) => Date.parse(`${x}:00+03:00`)
