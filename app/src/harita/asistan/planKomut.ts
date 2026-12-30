// Rota planı açıkken söylenenler: durağı değiştirme ve çıkarma, "yoldayım", bu planın tercihleri ve geri alma.
import type { PlanHali } from "@/lib/planHali"
import { fold } from "@/lib/metin"
import { kosulKat } from "@/lib/rotaIstegi"
import { durum } from "@/motor/durum"
import { alternatif, coz, type Alt, type Durak } from "@/motor/plan"
import { farkYazisi } from "@/rota/metin"
import { tamAd } from "./baska"
import { PROFIL_BOS, type Sonuc } from "./calistir"
import { PLAN_DEGISTI, type Komut } from "./istek"
import { durumBekle, rotaDisi } from "./komutSuz"
import { molaSec } from "./planMola"
import { guzergahKoy, sehirCikar, sehirEkle } from "./planYol"
import { bilgi, durakGoster, yoldaAra, yoldanEkle } from "./planSoru"
import { planAyari } from "./taslak"
import type { Devir } from "./yolUstu"

const KAPAT: Sonuc = { yazi: "", kapat: true }
const HANGI = "Hangi durak? Önce durağa dokun ya da “ikinci durağı değiştir” de."
/** Durak bulunamadığında: olmayan sıra söylendiyse planda kaç durak olduğu yazılır. */
function hangi({ siraNo }: Komut, { plan }: PlanHali) {
  const n = plan?.dur.length ?? 0
  if (!n) return "Planında şarj durağı yok."
  if (!siraNo) return HANGI
  if (n === 1) return "Rotanda 1 şarj durağı var. Onun için “ilk durağı değiştir” de."
  const l = Array.from({ length: n }, (_, i) => i + 1)
  return `Rotanda ${n} şarj durağı var. ${l.slice(0, -1).join(", ")} ya da ${n}. duraklardan hangisi?`
}
type Cevap = Sonuc | string | null

/** Söylenen sıradaki, açık olan ya da tek durak. */
function durakBul(k: Komut, { plan, acik }: PlanHali) {
  const l = plan?.dur ?? []
  const acikOlan = l.length === 1 ? 0 : acik
  const i = k.siraNo ? k.siraNo - 1 : acikOlan
  return l[i] && { i, z: l[i] }
}

const TUR = { ucuz: "ucuz", kamp: "ucuz", guc: "hizli" } as const
const turu = (k: Komut) => k.tercih ?? TUR[k.sira as keyof typeof TUR]

/** Durağın yerine geçince planı bozmayan ilk istasyon ve kesinleşen yeni plan durağı; dolu ya da arızalı olan atlanır. */
function uygunu(p: PlanHali, z: Durak, l: Alt[]) {
  for (const alt of l) {
    const s = alt.x.s
    if (["dolu", "ariza"].includes(durum(s) ?? "")) continue
    const zorla = new Set(p.D.zorla).add(s.id)
    zorla.delete(z.x.s.id)
    const plan = coz({ ...p.D, zorla, haric: new Set(p.D.haric).add(z.x.s.id) }, p.tur)
    const durak = plan && plan.siG === undefined ? plan.dur.find(d => d.x.s.id === s.id) : undefined
    if (durak) return { alt, durak }
  }
  return undefined
}

async function degistir(k: Komut, p: PlanHali, gecerli: () => boolean): Promise<Cevap> {
  const b = durakBul(k, p)
  if (!b || !p.plan) return hangi(k, p)
  const disi = new Set(rotaDisi(k, p))
  const l = alternatif(p.D, b.i, p.plan, turu(k) ?? p.tur).filter(o => !disi.has(o.x.s.id))
  await durumBekle(l.map(o => o.x.s))
  if (!gecerli()) return PLAN_DEGISTI
  const y = uygunu(p, b.z, l)
  if (!y) return "Bu durağın yakınında plana uyan başka istasyon bulunamadı."
  p.sakla()
  p.degistir(b.z.x.s.id, y.alt.x.s.id)
  const bos = durum(y.alt.x.s) === "bos" ? "Şu an müsait." : "Müsait olduğu bilinmiyor."
  p.not(
    `${tamAd(b.z.x.s)} yerine ${tamAd(y.alt.x.s)} (${farkYazisi(y.alt.fark)}), %${Math.round(y.durak.var)} şarjla varırsın. ${bos}`,
  )
  return KAPAT
}

function cikar(k: Komut, p: PlanHali): Cevap {
  const b = durakBul(k, p)
  if (!b) return hangi(k, p)
  p.sakla()
  p.cikar(b.z.x.s.id)
  p.not(`${tamAd(b.z.x.s)} plandan çıkarıldı.`)
  return KAPAT
}

function geri(_: Komut, p: PlanHali): Cevap {
  if (!p.geri()) return "Geri alınacak bir değişiklik yok."
  p.not("Son değişiklik geri alındı.")
  return KAPAT
}

/** Komutta bu plana uygulanabilecekler; hiçbiri yoksa null. */
function degisen(k: Komut, p: PlanHali) {
  const { s0, ...ayar } = planAyari(k, null, p.ay)
  if (k.cikis) Object.assign(ayar, { s0 })
  const o = { ayar, yer: k.birDurakta.length + k.herDurakta.length > 0, haric: rotaDisi(k, p), tur: turu(k) }
  const var_ = o.yer || o.haric.length || o.tur || k.molaSaat !== null || Object.keys(ayar).length
  return var_ ? o : null
}

/** "Sadece Tesla" için dışarıda bırakılanlar: sonra "sadece Trugo" denirse yerine geçilir. */
let agDisi: string[] = []

/** Koşul önce aynı yolculukta denenir: plan çıkmıyorsa eskisi, koşulu karşılamadığı söylenerek kalır. */
function denenen(p: PlanHali, haric: string[], birak: string[], olcut: string) {
  const { D } = p
  const yeni = new Set([...[...D.haric].filter(id => !birak.includes(id)), ...haric])
  const y = coz(
    {
      ...D,
      haric: yeni,
      zorla: new Set([...D.zorla].filter(id => !yeni.has(id))),
    },
    p.tur,
  )
  if (y)
    return y.dur.length ? "" : `${olcut} koşuluyla şarj durağı gerekmiyor: %${Math.round(y.varis)} şarjla varırsın.`
  const var_ = D.ad.some(x => !yeni.has(x.s.id))
  const neden = var_ ? "uyan istasyonlarla varışa güvenle ulaşılamıyor" : "sapma sınırın içinde uyan istasyon yok"
  return {
    yazi: `${olcut} koşuluyla plan çıkmadı: ${neden}. Önceki planın duruyor; bu koşulu karşılamıyor.`,
  }
}

type Degisen = NonNullable<ReturnType<typeof degisen>>
const agli = (k: Komut) => k.ag.length + k.uygulama.length > 0 || k.profil

/** Yalnızca istasyon koşulu değişiyorsa önce denenir; başka tercih ya da şarj da değişiyorsa sonuç ancak yeni planda belli olur. */
const once = (k: Komut, p: PlanHali, d: Degisen | null, olcut: string) =>
  d?.haric.length && k.sarj === null && !Object.keys(d.ayar).length
    ? denenen(p, d.haric, agli(k) ? agDisi : [], olcut)
    : ""

function isle(k: Komut, p: PlanHali, d: Degisen) {
  p.ayar(d.ayar)
  if (d.haric.length) p.haric(d.haric, agli(k) ? agDisi : [])
  if (agli(k)) agDisi = d.haric
  if (d.tur) p.turSec(d.tur)
  p.kosulSec(o => ({
    ...kosulKat(o, k.birDurakta, k.herDurakta),
    saat: k.molaSaat ?? o.saat,
  }))
}

function ayarNotu({ sarj, cikis, yapilamayan: l }: Komut, deneme: string) {
  const yazi =
    sarj === null
      ? deneme || "Plan güncellendi."
      : `${cikis ? "Plan" : "Kalan yol"} %${sarj} ${cikis ? "çıkış şarjıyla" : "şarjla"} yeniden planlandı.`
  return l.length ? `${yazi} Hesaba katılmadı: ${l.join(", ")}.` : yazi
}

/** Yoldaki şarj söylendiyse bulunulan yerden yeniden planlanır; çıkış şarjında başlangıç değişmez. */
const kalanYol = async ({ sarj, cikis }: Komut, p: PlanHali) => (sarj === null || cikis ? "" : p.yoldayim(sarj))

/** Tercih, koşul ve şarj değişikliği. */
async function ayarla(k: Komut, p: PlanHali, _: () => boolean, olcut = "Bu"): Promise<Cevap> {
  if (k.profil && p.K.agOzet().bos) return PROFIL_BOS
  const d = degisen(k, p)
  if (!d && k.sarj === null) return null
  const deneme = once(k, p, d, olcut)
  if (typeof deneme !== "string") return deneme
  p.sakla()
  const hata = await kalanYol(k, p)
  if (hata) return hata
  if (d) isle(k, p, d)
  p.not(ayarNotu(k, deneme))
  return KAPAT
}

/** Yalnızca "yolda bir kez şurada durayım" dendi: başka tercih de söylendiyse hepsi birlikte plana uygulanır. */
function yalnizMola(k: Komut, p: PlanHali) {
  const d = degisen(k, p)
  // "10 km uzasa da olur" seçeneklerin sınırıdır
  const { sap: _, kesin: __, ...ayar } = d?.ayar ?? {}
  const baska = !d || d.haric.length > 0 || !!d.tur || Object.keys(ayar).length > 0
  return k.birDurakta.length > 0 && !k.herDurakta.length && k.molaSaat === null && k.sarj === null && !baska
}

/** Yolculuğa dair istek: güzergâh seçimi, istenen yerde mola ya da tercih değişikliği. */
function yolculuk(k: Komut, p: PlanHali, gecerli: () => boolean, olcut?: string) {
  if (k.niyet === "PLAN_ROUTE" && k.siraNo !== null) return guzergahKoy(k, p, gecerli)
  return yalnizMola(k, p) ? molaSec(k, p, gecerli) : ayarla(k, p, gecerli, olcut)
}

const ISLEV: Record<string, (k: Komut, p: PlanHali, gecerli: () => boolean, olcut?: string) => Cevap | Promise<Cevap>> =
  {
    REPLACE_STATION: degistir,
    REMOVE_STOP: cikar,
    FOLLOW_UP: geri,
    PLAN_ROUTE: yolculuk,
    SEARCH_ALONG_ROUTE: yolculuk,
    FILTER_STATIONS: yolculuk,
    SORT_STATIONS: ayarla,
    FIND_NEARBY_POI: yolculuk,
    PLAN_INFO: bilgi,
    LIST_ON_ROUTE: yoldaAra,
    ADD_STOP: yoldanEkle,
    STATION_DETAILS: durakGoster,
  }

const ayniAd = (ad: string, y: { ad: string }) => fold(ad.split(",")[0]) === fold(y.ad)
/** "Ankara'ya giderken Afyon'a da uğrayalım", plan zaten Ankara'ya: yeni yolculuk değil, bu planda değişikliktir. */
export function planaGore(k: Komut, { D }: PlanHali): Komut {
  const [bas, son] = [D.y.nok[0], D.y.nok[D.y.nok.length - 1]]
  const buYolculuk = k.varis && ayniAd(k.varis, son) && (!k.baslangic || ayniAd(k.baslangic, bas))
  if (!buYolculuk || k.sarj !== null || !(k.ara.length || k.birDurakta.length)) return k
  return { ...k, varis: null, baslangic: null, niyet: k.ara.length ? "ADD_STOP" : "FIND_NEARBY_POI" }
}

/** Adı geçen şehre dair istekler. */
const SEHIR: Record<string, typeof sehirEkle | undefined> = { ADD_STOP: sehirEkle, REMOVE_STOP: sehirCikar }

/** Komutu açık planda çalıştırır; plan ekranının işi değilse (başka yolculuk, fiyat sorusu) null. */
export function planKomut(k: Komut, p: PlanHali, gecerli: () => boolean, olcut?: string) {
  if (k.varis || k.yer) return null
  if (k.ara.length) return SEHIR[k.niyet]?.(k, p, gecerli) ?? null
  return ISLEV[k.niyet]?.(k, p, gecerli, olcut) ?? null
}

const YOLDA = new Set(["SEARCH_ALONG_ROUTE", "RESET_FILTERS"])
/** Haritadaki yolun gösteremediği plan koşulu var mı: ara durak, çıkarılan ya da eklenen istasyon, durak koşulu. */
const tasinmaz = ({ D, kosul }: PlanHali) =>
  !!D.y.nok[2] || D.haric.size + D.zorla.size > 0 || [kosul.bir, kosul.her, kosul.yer].some(Boolean)
function devirYap({ D, ay }: PlanHali): Devir {
  const { nok, ai } = D.y
  return {
    yer: nok[nok.length - 1],
    bas: nok[0].ad === "Konumum" ? undefined : nok[0],
    kor: ay.sap * 1000,
    ai,
  }
}

/** Planın yapamadığı cümle haritada yapılabilir: yola dair olanda yolculuk da taşınır, haritanın gösteremediği koşul varsa plan kalır. */
export function haritaya(k: Komut, p: PlanHali, metin: string): Sonuc {
  const devir = k.varis || !YOLDA.has(k.niyet) ? undefined : devirYap(p)
  if (devir && tasinmaz(p))
    return {
      yazi: "Haritadaki yol, plandaki ara durakları ve durak koşullarını taşıyamaz. Planın açık kaldı.",
    }
  return {
    yazi: `Bunu haritada yapabilirim; açık plan kapanır${devir ? ", yolun haritada açılır" : ""}.`,
    metin,
    devir,
  }
}
