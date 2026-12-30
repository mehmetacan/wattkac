// Açık planın yolunu değiştiren sözler: şehre uğra, şehri çıkar, başka güzergâhı seç. Yol yeniden kurulur, farkı söylenir.
import { fold } from "@/lib/metin"
import { mesafe } from "@/lib/konum"
import type { PlanHali } from "@/lib/planHali"
import { KOSULSUZ, kosulKat, type Kosul } from "@/lib/rotaIstegi"
import { coz, guzergahYol, profilli, yolHazirla, type Yol } from "@/motor/plan"
import type { Yer } from "@/motor/veri"
import { ARA_EN_COK } from "@/rota/useAraDuraklar"
import { yerCoz } from "../cekirdek/yer"
import { tamAd } from "./baska"
import type { Sonuc } from "./calistir"
import { PLAN_DEGISTI, type Komut } from "./istek"
import { farki, farkSozu } from "./planFark"
import { bulunamadi } from "./taslak"

const KAPAT: Sonuc = { yazi: "", kapat: true }
const GERI = "İstemezsen “geri al” de."
/** Yolun bu kadarı gidildiyse yeni yol baştan kurulamaz, m. */
const YOLDA_M = 2000
const AYNI_YER_M = 3000
const SEHIR_M = 25_000

const ayni = (a: Yer, b: Yer) => fold(a.ad) === fold(b.ad) || mesafe(a, b) < AYNI_YER_M

/** Yer, yolu en az uzatacağı iki nokta arasına girer. */
function araya(nok: Yer[], y: Yer) {
  const ek = nok.slice(1).map((b, i) => mesafe(nok[i], y) + mesafe(y, b) - mesafe(nok[i], b))
  return nok.toSpliced(ek.indexOf(Math.min(...ek)) + 1, 0, y)
}

type Yeni = { nok: Yer[]; kosul?: Kosul; ne: string; gecerli: () => boolean }
/** Yol yeni noktalarla kurulup plana konur; söylenecek: ne yapıldığı, farkı ve plan çıkmadıysa bu. */
async function yoluKur(p: PlanHali, { nok, kosul = p.kosul, ne, gecerli }: Yeni) {
  const y = await yolHazirla(nok, p.st)
  if (!gecerli()) return PLAN_DEGISTI
  return typeof y === "string" ? y : yoluKoy(p, y, kosul, ne)
}
/** Kişinin eklediği ama yeni yolun üstünde olmayan duraklar: plandan düştükleri söylenir. */
function dusenler(p: PlanHali, y: Yol) {
  const l = p.st.filter(s => p.D.zorla.has(s.id) && !y.m.has(s.id)).map(tamAd)
  return l.length ? `Eklediğin ${l.join(" ve ")} bu yolun üstünde olmadığı için plandan çıktı.` : ""
}

function yoluKoy(p: PlanHali, y: Yol, kosul: Kosul, ne: string) {
  const D = p.dene(y, kosul)
  const plan = D && coz(D, p.tur)
  const fark = D ? farkSozu(farki(p, { D, plan })) : ""
  p.sakla()
  p.yolKoy(y)
  p.araKoy(y.nok.slice(1, -1))
  if (kosul !== p.kosul) p.kosulSec(() => kosul)
  p.not([`${ne}${fark && `: ${fark}`}.`, dusenler(p, y), GERI].filter(Boolean).join(" "))
  return KAPAT
}

/** "Afyon'da Domino's'ta yemek": mola o şehirde, yer de onun çevresinde aranır. */
const molaKosulu = (k: Komut, p: PlanHali, yerler: Yer[]): Kosul =>
  k.molaYeri === null
    ? p.kosul
    : { ...kosulKat({ ...KOSULSUZ, her: p.kosul.her, zincir: p.kosul.zincir }, k.birDurakta, []), yer: yerler[0] }

const adlari = (l: Yer[]) => l.map(y => y.ad).join(" ve ")

/** Adı söylenen yerler; bulunamayan varsa iletisi. */
async function yerleriCoz(k: Komut): Promise<Yer[] | string> {
  const l = await Promise.all(k.ara.map(yerCoz))
  const yok = l.findIndex(x => !x.length)
  return yok >= 0 ? bulunamadi(k.ara[yok]) : l.map(x => x[0])
}

const yoldaysa = ({ ilk }: PlanHali) =>
  (ilk ?? 0) > YOLDA_M
    ? "Yoldasın: kalan yolu bulunduğun yerden kurmam için önce şarjını söyle, ör. “şarjım %45”. Sonra şehri ekleyebilirim."
    : ""

/** "Afyon'a da uğrayalım": şehir yola girer, duraklar yeni yola göre seçilir. */
export async function sehirEkle(k: Komut, p: PlanHali, gecerli: () => boolean) {
  const l = await yerleriCoz(k)
  if (typeof l === "string" || !gecerli()) return typeof l === "string" ? l : PLAN_DEGISTI
  const { nok } = p.D.y
  const yeni = l.filter(y => !nok.some(n => ayni(n, y)))
  const kosul = molaKosulu(k, p, l)
  if (!yeni.length && kosul === p.kosul) return `${adlari(l)} zaten yolunda.`
  if (yeni.length && yoldaysa(p)) return yoldaysa(p)
  if (nok.length - 2 + yeni.length > ARA_EN_COK)
    return `En çok ${ARA_EN_COK} yere uğrayabilirsin. Önce birini çıkar, ör. “${nok[1].ad}'ı çıkar”.`
  const ne = k.molaYeri === null ? `${adlari(l)} yola eklendi` : `Mola ${adlari(l)} çevresine alındı`
  return yoluKur(p, { nok: yeni.reduce(araya, nok), kosul, ne, gecerli })
}

const yakinda = (l: Yer[], s: { lat: number; lon: number }) => l.some(y => mesafe(y, s) < SEHIR_M)
const gecer = (cizgi: Yol["p"], l: Yer[]) => cizgi.some(([lat, lon]) => yakinda(l, { lat, lon }))

/** Şehirden geçmeyen bir güzergâh varsa ona geçilir; yoksa null. */
async function sehirsizYol(p: PlanHali, l: Yer[], gecerli: () => boolean) {
  const { y } = p.D
  if (!gecer(y.p, l)) return `Yolun ${adlari(l)} çevresinden geçmiyor.`
  const i = yoldaysa(p) ? -1 : (y.alt?.findIndex(a => !gecer(a.p, l)) ?? -1)
  const y0 = i < 0 ? null : guzergahYol(y, i, p.st)
  if (!y0) return null
  const yeni = await profilli(y0)
  if (!gecerli()) return PLAN_DEGISTI
  return yoluKoy(p, yeni, p.kosul, `${adlari(l)} çevresinden geçmeyen ${i + 1}. güzergâha geçildi`)
}

/** Yol aynı kalır, şehrin çevresinde durulmaz; bu şarjla olmuyorsa plan değişmez. */
function duraksiz(p: PlanHali, l: Yer[]) {
  const ids = p.D.ad.filter(x => yakinda(l, x.s)).map(x => x.s.id)
  if (!p.plan?.dur.some(z => yakinda(l, z.x.s)))
    return `${adlari(l)} çevresinde durağın yok; yol oradan yalnızca geçiyor.`
  const D = {
    ...p.D,
    haric: new Set([...p.D.haric, ...ids]),
    zorla: new Set([...p.D.zorla].filter(id => !ids.includes(id))),
  }
  const plan = coz(D, p.tur)
  if (!plan) return `${adlari(l)} çevresinde durmadan bu şarjla varılamıyor. Planın değişmedi.`
  p.sakla()
  p.haric(ids, [])
  p.not(`${adlari(l)} çevresinde durulmayacak: ${farkSozu(farki(p, { D, plan }))}. ${GERI}`)
  return KAPAT
}

/** "Afyon'u çıkar", "Konya'dan geçmeyelim": uğranacak yer yoldan çıkar; değilse oradan geçmeyen güzergâh, o da yoksa orada durmayan plan. */
export async function sehirCikar(k: Komut, p: PlanHali, gecerli: () => boolean) {
  const l = await yerleriCoz(k)
  if (typeof l === "string" || !gecerli()) return typeof l === "string" ? l : PLAN_DEGISTI
  const { nok } = p.D.y
  const kalan = nok.filter((n, i) => i === 0 || i === nok.length - 1 || !l.some(y => ayni(n, y)))
  if (kalan.length < nok.length) {
    if (yoldaysa(p)) return yoldaysa(p)
    const kosul = p.kosul.yer ? { ...p.kosul, yer: undefined } : p.kosul
    return yoluKur(p, { nok: kalan, kosul, ne: `${adlari(l)} yoldan çıkarıldı`, gecerli })
  }
  return (k.durakta ? null : await sehirsizYol(p, l, gecerli)) ?? duraksiz(p, l)
}

const tekGuzergah = (y: Yol) =>
  y.nok.length > 2
    ? "Ara durak varken tek güzergâh var. Ara durağı çıkarırsan öbür güzergâhlar da gelir."
    : "Bu yolculuk için tek güzergâh var."

/** "İkinci güzergâhı seç". */
export async function guzergahKoy(k: Komut, p: PlanHali, gecerli: () => boolean) {
  const { y } = p.D
  const sayi = y.alt?.length ?? 1
  const n = k.siraNo || (((y.ai ?? 0) + 1) % sayi) + 1
  if (sayi === 1) return tekGuzergah(y)
  if (yoldaysa(p)) return "Yoldayken güzergâh baştan seçilemez."
  if (n - 1 === y.ai) return `Zaten ${n}. güzergâhtasın.`
  const y0 = guzergahYol(y, n - 1, p.st)
  if (!y0) return `Bu yolculukta ${sayi} güzergâh var.`
  const yeni = await profilli(y0)
  return gecerli() ? yoluKoy(p, yeni, p.kosul, `${n}. güzergâha geçildi`) : PLAN_DEGISTI
}
