// Komuttaki süzgeçlerin haritaya uygulanması: yeni aramada baştan, takip cümlesinde mevcut süzgeçlerin üstüne.
import { ZINCIR, cevreBit } from "@/lib/cevre"
import type { PlanHali } from "@/lib/planHali"
import { durum, durumBekleniyor, durumIste, durumSurumu, type DIst } from "@/motor/durum"
import type { Istasyon } from "@/motor/veri"
import { M, bosFiltre, motor } from "../cekirdek/depo"
import { ekDisi } from "../cekirdek/ek"
import { HIZLI_KW, akimUyar } from "../cekirdek/hesap"
import { bastan } from "../cekirdek/suzme"
import type { Ek, Filtre } from "../cekirdek/tipler"
import type { Komut } from "./istek"

/** İstasyonlar ve kampanya motoru: haritanınki ya da açık planınki. */
type Kaynak = Pick<PlanHali, "st" | "K">
const harita = (): Kaynak => ({ st: M.all, K: motor.K })

/** Söylenen ağların istasyonlardaki marka adları. */
export const markalar = (l: string[], { st, K }: Kaynak = harita()) =>
  new Set(l.length ? [...new Set(st.map(s => s.brand))].filter(b => l.some(a => K.agEsit(a, b))) : [])

/** "Trugo uygulaması" → uygulama kimlikleri. */
const uygulamalar = (l: string[], { K }: Kaynak = harita()) =>
  l.length ? K.uygulamalar.filter(a => a.ag && l.some(x => K.agEsit(x, a.ag))).map(a => a.id) : []

const BOS_EK: Ek = {
  enAz: null,
  enCok: null,
  dahil: true,
  haric: new Set(),
  haricAd: "",
  yakin: null,
  sapDk: null,
  musait: null,
}

/** Önceki koşulların üstüne yalnızca söylenenler yazılır. */
export function ekKur(f: Filtre, k: Komut): Ek | null {
  if (!k.guc && !k.agHaric.length && !k.yakinKm && !k.sapmaDk) return f.ek
  const e = { ...(f.ek ?? BOS_EK), ...k.guc }
  if (k.agHaric.length) {
    e.haric = new Set([...e.haric, ...markalar(k.agHaric)])
    e.haricAd = [...new Set([...e.haricAd.split(", "), ...k.agHaric])].filter(Boolean).join(", ")
  }
  if (k.yakinKm) e.yakin = k.yakinKm * 1000
  if (k.sapmaDk) e.sapDk = k.sapmaDk
  return e
}

function agSec(f: Filtre, k: Komut) {
  const secili = markalar(k.ag.length ? k.ag : k.agTercih)
  const haric = markalar(k.agHaric)
  const l = secili.size && !k.agEkle ? secili : new Set([...f.brands, ...secili])
  return new Set([...l].filter(b => !haric.has(b)))
}

/** Planda durulacak tek DC sınıfı; ikisi de uyuyorsa null (AC'de plan yapılmaz). */
export function rotaSinifi(k: Komut) {
  const l = (k.akim ?? []).filter(a => a !== "ac")
  return l.length === 1 ? l[0] : null
}
export const SINIF_AD: Record<string, string> = { dc: "DC (120 kW altı)", hpc: "DC+ (120 kW ve üstü)" }

/** Rota planında durulmayacak istasyonlar: söylenen ağ, güç ve akım koşuluna uymayanlar. */
export function rotaDisi(k: Komut, x = harita()) {
  const ek = ekKur(bosFiltre(), { ...k, agHaric: [], yakinKm: null, sapmaDk: null })
  const ag = markalar(k.ag, x)
  const yok = markalar(k.agHaric, x)
  const uyg = uygulamalar(k.uygulama, x)
  const sinif = rotaSinifi(k)
  const akim = sinif && new Set([sinif])
  const benim = k.profil && x.K.kullandigim()
  const disi: ((s: Istasyon) => unknown)[] = [
    s => ag.size && !ag.has(s.brand),
    s => yok.has(s.brand),
    s => uyg.length && !uyg.some(id => x.K.uygIdleri(s).has(id)),
    s => benim && !benim(s),
    s => ek && ekDisi(ek, s),
    s => akim && !akimUyar(akim, s),
  ]
  return x.st.filter(s => disi.some(f => f(s))).map(s => s.id)
}

/** Fiyat kişinin kartıyla hesaplanabilir mi: söylenen banka, söylenmediyse herhangi bir kart ya da uygulama profilde. */
export function kartVar(k: Komut) {
  const { banka, uyg } = motor.K.profil
  return k.banka.length ? k.banka.some(b => banka.includes(b)) : !!(banka.length || uyg.length)
}

/** İstenen sıralama. Profilde kart varsa "en ucuz", kişinin gerçekten ödeyeceği kartlı fiyata göredir. */
export function siraSec(k: Komut) {
  const fiyat = k.sira === "ucuz" || k.sira === "kamp" || (!k.sira && k.kampanya)
  if (!fiyat) return k.sira
  if (kartVar(k)) return "kamp"
  return k.sira && "ucuz"
}

/**
 * Haritadaki AC/DC/DC+ düğmeleri. Yalnızca güç söylenen takip cümlesinde ("50 kW altı olsun") DC sınıfı güce göre
 * yeniden seçilir: önceki DC+ seçimi kalsaydı hiç istasyon kalmazdı.
 */
function akimSec(f: Filtre, k: Komut) {
  if (k.akim) return new Set(k.akim)
  if (!k.guc || !(f.akim.has("dc") || f.akim.has("hpc"))) return f.akim
  const s = new Set<string>(f.akim.has("ac") ? ["ac"] : [])
  if ((k.guc.enAz ?? 0) < HIZLI_KW) s.add("dc")
  if ((k.guc.enCok ?? HIZLI_KW) >= HIZLI_KW) s.add("hpc")
  return s
}

/** Ağ ya da uygulama: yeni söylenen, öncekinin yerine geçer. */
function agVeUyg(f: Filtre, k: Komut) {
  const uyg = uygulamalar(k.uygulama)
  if (uyg.length) return { brands: new Set<string>(), uyg: new Set(uyg) }
  return { brands: agSec(f, k), uyg: k.ag.length ? new Set<string>() : f.uyg }
}

/** Yeni aramada öncekiler bırakılır; "bana uygun" denince haritada seçili uygulamalar ve "Bana özel" kalır. */
const yeniFiltre = (k: Komut): Filtre =>
  k.sira === "kamp" ? { ...bosFiltre(), uyg: M.f.uyg, bana: M.f.bana } : bosFiltre()

/** Söylenen yerlerin süzgeci: tesisler maskede, zincirler ayrı. */
export const yerSuzgeci = (l: string[]) => ({
  cevre: l.reduce((m, ad) => m | (cevreBit(ad) ?? 0), 0),
  zincir: l.filter(ad => ad in ZINCIR && cevreBit(ad) === undefined),
})

/** Süzgeçler; `yeni` ise öncekiler bırakılır. */
export function suz(k: Komut, yeni: boolean) {
  const f = yeni ? yeniFiltre(k) : M.f
  // "Kartıma en uygun" sıralamadır; indirimsiz ama daha ucuz istasyonlar gizlenmez
  const indirimli = k.kampanya && !k.banka.length && k.sira !== "kamp"
  const yer = yerSuzgeci([...k.cevre, ...k.herDurakta])
  M.f = {
    ...f,
    akim: akimSec(f, k),
    ...agVeUyg(f, k),
    bana: f.bana || k.profil,
    cevre: f.cevre | yer.cevre,
    zincir: new Set([...f.zincir, ...yer.zincir]),
    ek: ekKur(f, k),
    kbk: f.kbk || indirimli,
    kuy: f.kuy || indirimli,
  }
  // "Mümkünse Trugo": hiç yoksa ağ koşulu bırakılır
  bastan()
  if (k.agTercih.length && !M.filtered.length) {
    M.f = { ...M.f, brands: f.brands }
    bastan()
  }
}

const DURUM_BEKLE_MS = 6000
const SESSIZ_MS = 3000
const YOKLAMA_MS = 100
const bekle = (ms: number) => new Promise(ok => setTimeout(ok, ms))
/** Anlık durumlar istenir; hepsi gelince, yanıtlar kesilince ya da süre dolunca döner. */
export async function durumBekle(l: DIst[]) {
  durumIste(l)
  const son = Date.now() + DURUM_BEKLE_MS
  const tur = async (surum: number, sessiz: number): Promise<void> => {
    await bekle(YOKLAMA_MS)
    const v = durumSurumu()
    const kalan = v === surum ? sessiz : Date.now() + SESSIZ_MS
    if (durumBekleniyor(l) && Date.now() < Math.min(son, kalan)) return tur(v, kalan)
  }
  await tur(-1, 0)
}

const SORULAN = 40
/** Listenin başındaki istasyonların durumu sorulur, yalnızca müsait görünenler kalır. Bilinmeyen müsait sayılmaz. */
export async function musaitSuz() {
  const l = M.view.slice(0, SORULAN)
  await durumBekle(l)
  const musait = new Set(l.filter(s => durum(s) === "bos").map(s => s.id))
  if (musait.size) {
    M.f = { ...M.f, ek: { ...(M.f.ek ?? BOS_EK), musait } }
    bastan()
  }
  return musait.size
}
