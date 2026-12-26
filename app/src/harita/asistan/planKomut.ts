// Rota planı açıkken söylenenler: durağı değiştirme ve çıkarma, "yoldayım", bu planın tercihleri ve geri alma.
import type { PlanHali } from "@/lib/planHali"
import { durum } from "@/motor/durum"
import { alternatif, coz, type Alt, type Durak } from "@/motor/plan"
import { farkYazisi } from "@/rota/metin"
import { tamAd } from "./baska"
import type { Sonuc } from "./calistir"
import type { Komut } from "./istek"
import { durumBekle, rotaDisi } from "./komutSuz"
import { maske, planAyari } from "./taslak"

const KAPAT: Sonuc = { yazi: "", kapat: true }
const HANGI = "Hangi durak? Önce durağa dokun ya da “ikinci durağı değiştir” de."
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

/** Durağın yerine geçince planı bozmayan ilk istasyon; dolu ya da arızalı olduğu bilinen atlanır. */
function uygunu(p: PlanHali, z: Durak, l: Alt[]) {
  const olur = ({ x: { s } }: Alt) => {
    if (["dolu", "ariza"].includes(durum(s) ?? "")) return false
    const zorla = new Set(p.D.zorla).add(s.id)
    zorla.delete(z.x.s.id)
    const y = coz({ ...p.D, zorla, haric: new Set(p.D.haric).add(z.x.s.id) }, p.tur)
    return !!y && y.siG === undefined
  }
  return l.find(olur)
}

async function degistir(k: Komut, p: PlanHali, gecerli: () => boolean): Promise<Cevap> {
  const b = durakBul(k, p)
  if (!b || !p.plan) return HANGI
  const disi = new Set(rotaDisi(k, p))
  const l = alternatif(p.D, b.i, p.plan, turu(k) ?? p.tur).filter(o => !disi.has(o.x.s.id))
  await durumBekle(l.map(o => o.x.s))
  if (!gecerli()) return KAPAT
  const y = uygunu(p, b.z, l)
  if (!y) return "Bu durağın yakınında plana uyan başka istasyon bulunamadı."
  p.sakla()
  p.degistir(b.z.x.s.id, y.x.s.id)
  const bos = durum(y.x.s) === "bos" ? "Şu an müsait." : "Müsait olduğu bilinmiyor."
  p.not(`${tamAd(b.z.x.s)} yerine ${tamAd(y.x.s)} (${farkYazisi(y.fark)}), %${Math.round(y.v)} şarjla varırsın. ${bos}`)
  return KAPAT
}

function cikar(k: Komut, p: PlanHali): Cevap {
  const b = durakBul(k, p)
  if (!b) return HANGI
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
  const { s0: _, ...ayar } = planAyari(k, null, p.ay)
  const bir = maske(k.birDurakta)
  const her = maske(k.herDurakta)
  const o = { ayar, bir, her, haric: rotaDisi(k, p), tur: turu(k) }
  const var_ = bir || her || o.haric.length || o.tur || k.molaSaat !== null || Object.keys(ayar).length
  return var_ ? o : null
}

/** Tercih, koşul ve şarj değişikliği. */
async function ayarla(k: Komut, p: PlanHali): Promise<Cevap> {
  const d = degisen(k, p)
  if (!d && k.sarj === null) return null
  p.sakla()
  const hata = k.sarj === null ? "" : await p.yoldayim(k.sarj)
  if (hata) return hata
  if (d) {
    p.ayar(d.ayar)
    if (d.haric.length) p.haric(d.haric)
    if (d.tur) p.turSec(d.tur)
    p.kosulSec(o => ({ ...o, bir: o.bir | d.bir, her: o.her | d.her, saat: k.molaSaat ?? o.saat }))
  }
  const l = k.yapilamayan.join(", ")
  const yazi = k.sarj === null ? "Plan güncellendi." : `Kalan yol %${k.sarj} şarjla yeniden planlandı.`
  p.not(l ? `${yazi} Hesaba katılmadı: ${l}.` : yazi)
  return KAPAT
}

const ISLEV: Record<string, (k: Komut, p: PlanHali, gecerli: () => boolean) => Cevap | Promise<Cevap>> = {
  REPLACE_STATION: degistir,
  REMOVE_STOP: cikar,
  FOLLOW_UP: geri,
  PLAN_ROUTE: ayarla,
  SEARCH_ALONG_ROUTE: ayarla,
  FILTER_STATIONS: ayarla,
  SORT_STATIONS: ayarla,
  FIND_NEARBY_POI: ayarla,
}

/** Komutu açık planda çalıştırır; plan ekranının işi değilse (başka yolculuk, fiyat sorusu) null. */
export const planKomut = (k: Komut, p: PlanHali, gecerli: () => boolean) =>
  k.varis || k.yer || k.ara.length ? null : (ISLEV[k.niyet]?.(k, p, gecerli) ?? null)
