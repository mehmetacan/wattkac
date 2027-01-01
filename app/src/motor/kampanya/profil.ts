// Kullanıcı profili: tarayıcıda saklanan ham kaydın doğrulanması ve profilden türeyen seçimler.
import { jsonOku } from "@/lib/depo"
import { trSira } from "@/lib/metin"
import type { Baglam, VeriBaglami } from "./baglam"
import type { Profil, ProfilArac } from "./tipler"

export const PKEY = "wattkac.profil.v1"
/** Araca özel kampanyalarda kullanılan marka listesi. */
export const ARACLAR = [
  "Togg",
  "Tesla",
  "BYD",
  "Renault",
  "Hyundai",
  "Kia",
  "MG",
  "Volvo",
  "BMW",
  "Mercedes-Benz",
  "Volkswagen",
  "Skoda",
  "Audi",
  "Peugeot",
  "Citroën",
  "Opel",
  "Fiat",
  "Ford",
  "Toyota",
  "Nissan",
  "Chery",
  "Mini",
  "Porsche",
  "Diğer",
]
const EN_COK_ARAC = 6

/** Her çağrıda yeni nesne: profil yerinde değiştirildiğinden boş profil paylaşılmaz. */
const bosProfil = (): Profil => ({ banka: [], ag: [], uyg: [], arac: "", il: "", araclar: [], agx: [] })

/** Tarayıcıdaki ham profil kaydı (doğrulanmamış). */
export const profilOku = (): unknown => jsonOku(PKEY)

type Ham = Record<string, unknown>
const nesne = (x: unknown): x is Ham => !!x && typeof x === "object"
const secilen = (arr: unknown, izinli: string[]) => [
  ...new Set((Array.isArray(arr) ? arr : []).filter((x): x is string => typeof x === "string" && izinli.includes(x))),
]
const tek = (v: unknown, izinli: string[]) => (typeof v === "string" && izinli.includes(v) ? v : "")
const metin = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "")
const sayi = (v: unknown, a: number, b: number) =>
  typeof v === "number" && Number.isFinite(v) && v >= a && v <= b ? v : null

function aracOku(x: Ham): ProfilArac {
  const o: ProfilArac = {
    id: String(x.id),
    marka: metin(x.marka, 40),
    model: metin(x.model, 60),
    surum: metin(x.surum, 80),
    kwh: sayi(x.kwh, 5, 250) ?? 0,
    wh: sayi(x.wh, 80, 500),
    ac: sayi(x.ac, 1, 50),
    dc: sayi(x.dc, 5, 1000),
    k: x.k === "resmi" || x.k === "db" ? x.k : "oed",
  }
  const dk = sayi(x.dk, 5, 240)
  const dka = metin(x.dka, 20)
  if (dk && /^\d{1,2}-\d{2,3}$/.test(dka)) Object.assign(o, { dk, dka })
  const ad = metin(x.ad, 30).trim()
  const tk = sayi(x.tk, 80, 500)
  if (ad) o.ad = ad
  if (tk) o.tk = tk
  if (typeof x.brut === "boolean") o.brut = x.brut
  return o
}

/** Profildeki araçlar: geçersiz kayıtlar atılır, değerler makul aralıkta tutulur. */
export const aracNorm = (arr: unknown): ProfilArac[] =>
  (Array.isArray(arr) ? arr : [])
    .filter((x): x is Ham => nesne(x) && typeof x.id === "string" && /^[a-z0-9-]{1,90}$/.test(x.id))
    .slice(0, EN_COK_ARAC)
    .map(aracOku)
    .filter(o => o.marka && o.model && o.kwh)

/** Adı kampanyası olan bir uygulamanın adıyla aynı olan ağ (ör. uygulama da olan ağ). */
export const appNet = (b: VeriBaglami, ad: string) => b.uygulamaKurumlari.find(u => u.name === ad)

/** Profilde seçilebilen uygulamalar: kampanyası olanlar ve çok ağlı uygulamalar. */
export function uygSecenek(b: VeriBaglami) {
  const kurumlar = b.uygulamaKurumlari
  const coklu = b.uygulamalar
    .filter(a => a.tur === "coklu" && !kurumlar.some(u => u.id === a.id))
    .map(a => ({ id: a.id, name: a.ad }))
  return [...kurumlar, ...coklu].toSorted((x, y) => trSira(x.name, y.name))
}

const agSecenek = (b: VeriBaglami) => [
  ...b.kampanyaAglari,
  ...b.uygulamalar.flatMap(a => (a.tur === "ag" && a.ag ? [a.ag] : [])),
]
/** Profilde seçilebilen bütün şarj ağları. */
export const agTum = (b: VeriBaglami) => [...new Set([...Object.keys(b.tarifeler), ...agSecenek(b)])].toSorted(trSira)

/** Ham profil kaydını doğrular; uygulama adıyla seçilen ağ uygulama seçimine çevrilir. */
export function normProfile(b: VeriBaglami, ham: unknown): Profil {
  const j: Ham = nesne(ham) ? ham : {}
  const tum = agTum(b)
  const ag = secilen(j.ag, tum)
  const uyg = secilen(
    j.uyg,
    uygSecenek(b).map(u => u.id),
  )
  for (const n of ag) {
    const u = appNet(b, n)
    if (u && !uyg.includes(u.id)) uyg.push(u.id)
  }
  const araclar = aracNorm(j.araclar)
  return {
    banka: secilen(
      j.banka,
      b.bankalar.map(x => x.id),
    ),
    ag: ag.filter(n => !appNet(b, n)),
    uyg,
    // Aracı kalmamış eski kayıtta marka da sayılmaz: sahip olunmayan markanın kampanyası eşleşmesin
    arac: araclar.length ? tek(j.arac, ARACLAR) : "",
    il: metin(j.il, 40),
    araclar,
    agx: secilen(j.agx, tum).filter(n => !ag.includes(n)),
  }
}

/** Yalnızca sürümü bilinen kayıt okunur; diğerleri boş profil sayılır. */
export const profilKur = (b: VeriBaglami, ham: unknown): Profil =>
  nesne(ham) && ham.v === 1 ? normProfile(b, ham) : bosProfil()

/** Kayıtlı profil motordakinden farklıysa (başka bölümde değiştirildi) motorun profiline yazılır; yazıldıysa true. */
export function profilEsitle(b: Baglam) {
  const p = profilKur(b, profilOku())
  if (JSON.stringify(p) === JSON.stringify(b.profil)) return false
  Object.assign(b.profil, p)
  return true
}

/** Profilde banka, ağ ya da uygulama seçilmemiş. */
export const profileEmpty = (b: Baglam) => !b.profil.banka.length && !b.profil.ag.length && !b.profil.uyg.length

/** Profilde seçilen ağlar ve seçilen uygulamalardan adı bir şarj ağı olanlar. */
export const agler = (b: Baglam) => [
  ...new Set([
    ...b.profil.ag,
    ...b.uygulamaKurumlari
      .filter(u => b.profil.uyg.includes(u.id) && b.kampanyaAglari.includes(u.name))
      .map(u => u.name),
  ]),
]
