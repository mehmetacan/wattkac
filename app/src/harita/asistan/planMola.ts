// "Domino's'ta yemek istiyorum": seçili yolda ve öbür güzergâhlarda, yolu en çok 10 km uzatan istasyonlar tek tek plana konup
// denenir; hangisinin yolu ve varışı ne kadar uzattığı söylenir. Seçim kullanıcınındır, plan kendiliğinden değişmez.
import { sayi, uzaklik } from "@/lib/bicim"
import { cevreBit } from "@/lib/cevre"
import type { PlanHali } from "@/lib/planHali"
import { adayEkle, avmAcik, avmMi, coz, guzergahYol, molaBasi, profilli, sapmaAl } from "@/motor/plan"
import type { Durak, Plan, SapC } from "@/motor/plan"
import type { Istasyon } from "@/motor/veri"
import { mesafe } from "@/lib/konum"
import { tamAd } from "./baska"
import type { Sonuc } from "./calistir"
import { PLAN_DEGISTI, type Komut, type YoldakiSatir } from "./istek"
import { rotaDisi, yerSuzgeci } from "./komutSuz"
import { farki, farkSozu, type Fark, type Planli } from "./planFark"
import { gun, nerede, yerAdi, yerMesafe, yerVar, type Aranan } from "./planSoru"

/** Yolu en çok bu kadar uzatan istasyonlar gösterilir, km; kişi daha azını söyleyebilir. */
const UZAMA_KM = 10
const SAPMA_BEKLE_MS = 8000
/** Aynı yerdeki istasyonlardan biri denenir; gösterilen seçenekler birbirinden bu kadar uzaktır, m. */
const OBEK_M = 1500
const ARALIK_M = 25_000
/** Yolun her ARALIK_M'sinde denenen: büyük şehirdekiler yolun kalanını listeden düşürmesin. */
const DENENEN = 3
const GOSTERILEN = 3
/** Molaya bundan az şarjla varılan seçenek güvenli sayılmaz, %. */
const EN_AZ_SARJ = 10

/** no: güzergâhın sırası; uzama: kabul edilen ek yol, km; plan: yer aranmadan önceki planı. */
type Guzergah = Planli & { no: number; secili: boolean; uzama: number }
type Secenek = { g: Guzergah; s: Istasyon; z: Durak; fark: Fark | null }
/** l: yol boyunca olanlar; sonda: varışın hemen öncesindekiler. */
type Bulunan = { g: Guzergah; l: Secenek[]; sonda: Secenek[]; kapali: number; var_: number }

/** Öbür güzergâhlar da aynı tercihlerle planlanır; yola çıkıldıysa yalnızca seçili yola bakılır. */
async function guzergahlar(p: PlanHali, uzama: number): Promise<Guzergah[]> {
  const { y } = p.D
  const ai = y.ai ?? 0
  const kosul = { ...p.kosul, bir: p.D.bir ?? 0, yer: p.D.mola }
  const digerleri = (p.ilk === null ? (y.alt ?? []) : []).map(async (_, i): Promise<Guzergah[]> => {
    const y0 = i === ai ? null : guzergahYol(y, i, p.st)
    const D = y0 && p.dene(await profilli(y0), kosul)
    return D ? [{ no: i + 1, secili: false, uzama, D, plan: coz(D, p.tur) }] : []
  })
  return [{ no: ai + 1, secili: true, uzama, D: p.D, plan: p.plan }, ...(await Promise.all(digerleri)).flat()]
}

type Yerli = { s: Istasyon; pos: number; off: number }
/** Yola yakından uzağa: aynı yerdekilerden biri, yolun her bölümünden en çok DENENEN. */
function tekYer(l: Yerli[]) {
  const o: Yerli[] = []
  const bolum = (x: Yerli) => Math.floor(x.pos / ARALIK_M)
  for (const x of l.toSorted((a, b) => a.off - b.off)) {
    const yakin = o.some(y => mesafe(x.s, y.s) < OBEK_M)
    if (!yakin && o.filter(y => bolum(y) === bolum(x)).length < DENENEN) o.push(x)
  }
  return o.map(x => x.s)
}

/** Güzergâhta yakınında aranan yer olan, durulabilecek istasyonlar. */
function yerliler(k: Komut, p: PlanHali, yer: Aranan, { D }: Guzergah) {
  const disi = new Set([...D.haric, ...rotaDisi(k, p)])
  const bas = Math.max(p.ilk ?? 0, molaBasi(D.y.L))
  const uyar = (s: Istasyon) => s.known && s.hasDc && !s.pasif && !disi.has(s.id) && (!p.suz || p.suz(s))
  const l = p.st.flatMap(s => {
    const r = D.y.m.get(s.id)
    return r && r[0] > bas && yerVar(yer, s) && uyar(s) ? [{ s, pos: r[0], off: r[1] }] : []
  })
  const guclu = l.filter(x => (x.s.kw ?? 0) >= D.ay.guc)
  return tekYer(guclu.length ? guclu : l)
}

/** Plan molayla güvenli mi: yeterli şarjla varılıyor ve istasyona varış sınırı bu mola için düşürülmüyor. */
const guvenli = (p: PlanHali, plan: Plan, z: Durak) =>
  z.var >= EN_AZ_SARJ && (plan.siG === undefined || p.plan?.siG !== undefined)

/** İstasyon plana konunca: durağı ve planın farkı; yol çok uzuyorsa ya da şarj yetmiyorsa null, AVM kapalıysa "kapali". */
function denenen(p: PlanHali, g: Guzergah, s: Istasyon, sapC: SapC): Secenek | "kapali" | null {
  const D = adayEkle(g.D, s, p.fiyat, sapC)
  const x = D.ad.find(a => a.s.id === s.id)
  if (!x || x.det > g.uzama * 1000) return null
  const plan = coz(D, p.tur)
  const z = plan?.dur.find(d => d.x.s.id === s.id)
  if (!plan || !z || !guvenli(p, plan, z)) return null
  if (avmMi(s) && !avmAcik(z.var_t, z.cik_t)) return "kapali"
  return { g, s, z, fark: farki(p, { D, plan }) }
}

const sonaKalan = ({ g, z }: Secenek) => g.D.y.L - z.x.pos
/** Varışa bu kadar kala verilen mola yolda sayılmaz: yemek varınca da yenir. */
const sondaMi = (o: Secenek) => sonaKalan(o) < molaBasi(o.g.D.y.L)
const puan = (o: Secenek) => o.fark?.dk ?? 0
/** En az geciktirenler, birbirine yakın olmayanlar. */
function ayikla(l: Secenek[]) {
  const o: Secenek[] = []
  for (const x of l.toSorted((a, b) => puan(a) - puan(b)))
    if (!o.some(y => Math.abs(y.z.x.pos - x.z.x.pos) < ARALIK_M)) o.push(x)
  return o
}

async function ara(k: Komut, p: PlanHali, yer: Aranan, g: Guzergah): Promise<Bulunan> {
  const l = yerliler(k, p, yer, g)
  const sapC: SapC = new Map()
  const sinyal = AbortSignal.timeout(SAPMA_BEKLE_MS)
  await sapmaAl(g.D.y, l, { sap: g.uzama, istenen: {}, sapC, haber: () => undefined, sinyal })
  const o = l.map(s => denenen(p, g, s, sapC))
  const uyan = o.filter(x => x !== null && x !== "kapali")
  const yolda = uyan.filter(x => !sondaMi(x))
  return {
    g,
    l: ayikla(yolda),
    sonda: ayikla(uyan.filter(sondaMi)),
    kapali: o.filter(x => x === "kapali").length,
    var_: l.length,
  }
}

/** Seçenek plana konur; başka güzergâhtaysa önce o yola geçilir. */
function sec(p: PlanHali, { g, s, z, fark }: Secenek) {
  p.sakla()
  if (!g.secili) p.yolKoy(g.D.y)
  p.durakEkle(s.id)
  const yol = g.secili ? "" : `${g.no}. güzergâha geçildi. `
  const f = farkSozu(fark)
  p.not(
    `${yol}${tamAd(s)} durak olarak eklendi: saat ${gun(p, z.var_t)} gibi %${Math.round(z.var)} şarjla varırsın${f && `; ${f}`}. İstemezsen “geri al” de.`,
  )
}

function satir(p: PlanHali, yer: Aranan, o: Secenek): YoldakiSatir {
  const { g, s, z, fark } = o
  const f = p.fiyat(s)
  return {
    id: `${g.no}|${s.id}`,
    baslik: tamAd(s),
    bilgi: [g.secili ? "" : `${g.no}. güzergâh`, nerede(p, z.x.pos), ...yerMesafe(yer, s)].filter(Boolean).join(" · "),
    fark: farkSozu(fark),
    ek: [
      `${gun(p, z.var_t)} gibi, %${Math.round(z.var)} şarjla`,
      s.kw ? `${Math.round(s.kw)} kW` : "gücü bilinmiyor",
      f ? `${sayi(f.v)} TL/kWh` : "fiyat ?",
    ].join(" · "),
    dugme: g.secili ? "Ekle" : "Bu yola geç",
    is: g.secili ? "durak olarak ekle" : `${g.no}. güzergâha geç ve durak olarak ekle`,
    planda: false,
    sec: () => sec(p, o),
  }
}

/** Yol boyunca uygun seçenek çıkmamasının nedeni. */
function neden({ g, kapali, var_, sonda }: Bulunan, ad: string) {
  const kalan = var_ - sonda.length
  if (sonda.length || !kalan) return `yolu ${g.uzama} km uzatsan da yakınında ${ad} olan hızlı şarj yok`
  if (kapali === kalan) return `${ad} olan istasyonlar AVM'de ve sen vardığında kapalı oluyor`
  return `${ad} var ama bu şarjla ya da yolu ${g.uzama} km'den çok uzatmadan plana sığmıyor`
}

/** Seçili yolda seçenek var: en az geciktiren ve öbür güzergâhların hâli. */
function varSozu(bu: Bulunan, diger: Bulunan[], ad: string) {
  const en = `Yolunda ${ad} için en az geciktiren ${tamAd(bu.l[0].s)}: ${farkSozu(bu.l[0].fark)}.`
  if (!diger.length) return en
  const no = nolari(diger)
  return `${en} ${no ? `${no} güzergâhta da var, farkı aşağıda.` : `Öbür güzergâhta yol boyunca ${ad} yok.`}`
}
const nolari = (l: Bulunan[]) =>
  l
    .filter(b => b.l.length)
    .map(b => `${b.g.no}.`)
    .join(" ve ")

/** Aranan yolda yoksa: planın hangi durağında restoran var. */
function restoranli(p: PlanHali) {
  const z = p.plan?.dur.find(d => d.x.pos > molaBasi(p.D.y.L) && d.x.s.y & (cevreBit("restoran") ?? 0))
  return z ? ` Yolda acıkırsan ${(p.plan?.dur.indexOf(z) ?? 0) + 1}. durağında restoran var (${gun(p, z.var_t)}).` : ""
}

function soz(p: PlanHali, [bu, ...diger]: Bulunan[], ad: string) {
  if (bu.l.length) return varSozu(bu, diger, ad)
  const yok = `Bu güzergâhta ${neden(bu, ad)}.`
  const obur = diger.find(b => b.l.length)
  if (obur) return `${yok} ${nolari(diger)} güzergâhta var: ${farkSozu(obur.l[0].fark)}.`
  const oburde = diger.length ? " Öbür güzergâhta da yok." : ""
  const son = bu.sonda.at(0)
  const sonda = son ? ` Yalnızca varışa ${uzaklik(sonaKalan(son))} kala var.` : ""
  return `${yok}${oburde}${sonda}${restoranli(p)} Planın değişmedi.`
}

/** Aranan zaten bir durağın yanındaysa o durak; yolun başındaki sayılmaz. */
const hazirDurak = (p: PlanHali, yer: Aranan) =>
  p.plan?.dur.findIndex(z => z.x.pos > molaBasi(p.D.y.L) && yerVar(yer, z.x.s)) ?? -1

/** İstenen yerde mola: planda varsa hangi durakta olduğu, yoksa güzergâh güzergâh seçenekleri. */
export async function molaSec(k: Komut, p: PlanHali, gecerli: () => boolean): Promise<Sonuc | string> {
  const yer = yerSuzgeci(k.birDurakta)
  const ad = yerAdi(yer).join(" ve ")
  const i = hazirDurak(p, yer)
  const z = p.plan?.dur[i]
  if (z)
    return {
      yazi: `Planında zaten var: ${i + 1}. durağın ${tamAd(z.x.s)} yakınında ${ad} var. Saat ${gun(p, z.var_t)} gibi oradasın, yolun uzamıyor.`,
    }
  const b = await Promise.all(
    (await guzergahlar(p, Math.min(k.sapmaKm ?? UZAMA_KM, UZAMA_KM))).map(g => ara(k, p, yer, g)),
  )
  if (!gecerli()) return PLAN_DEGISTI
  const [bu, ...diger] = b
  const buraya = bu.l.slice(0, GOSTERILEN)
  const oraya = diger.flatMap(x => x.l.slice(0, buraya.length ? 1 : GOSTERILEN))
  const secenek = [...buraya, ...oraya]
  const yolda = (secenek.length ? secenek : bu.sonda.slice(0, 1)).map(o => satir(p, yer, o))
  return { yazi: soz(p, b, ad), ...(yolda.length && { yolda }) }
}
