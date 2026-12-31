// Açık plana dair sorular ve planın yolunda arama: yanıt ekrandaki planın kendi hesabından verilir, plan kapanmaz.
import { adet, saat, sayi, sure, tl, uzaklik } from "@/lib/bicim"
import { cevre, ZINCIR } from "@/lib/cevre"
import type { PlanHali } from "@/lib/planHali"
import { yanYer, yeri } from "@/lib/yanYer"
import { adayEkle, coz, takipHesapla, YANINDA_M, type Durak } from "@/motor/plan"
import type { Istasyon } from "@/motor/veri"
import { tamAd } from "./baska"
import type { Sonuc } from "./calistir"
import type { Komut, YoldakiSatir } from "./istek"
import { rotaDisi, yerSuzgeci } from "./komutSuz"

const KAPAT: Sonuc = { yazi: "", kapat: true }
export const gun = (p: PlanHali, ms: number) => saat(ms, p.ay.t0)
/** Yol boyunca nerede: takipte kalan, değilse başlangıçtan uzaklık. */
export const nerede = (p: PlanHali, pos: number) =>
  p.ilk === null ? `${adet(pos / 1000)}. km` : `${uzaklik(Math.max(0, pos - p.ilk))} sonra`

export type Aranan = ReturnType<typeof yerSuzgeci>
export const yerVar = ({ cevre: bit, zincir }: Aranan, s: Istasyon) =>
  (s.y & bit) === bit && zincir.every(z => s.z?.some(([k]) => k === z))
export const yerAdi = ({ cevre: bit, zincir }: Aranan) => [
  ...cevre(bit).map(c => c[2]),
  ...zincir.map(z => ZINCIR[z][1]),
]
/** "Domino's 170 m". */
export const yerMesafe = ({ zincir }: Aranan, s: Istasyon) =>
  zincir.map(z => `${ZINCIR[z][1]} ${uzaklik(s.z?.find(([k]) => k === z)?.[1] ?? 0)}`)

/** Yola bu kadar yakın olanlar önce; hiç yoksa yolun çevresindeki bütün istasyonlar (en çok 5,3 km). */
const YAKIN_M = 3000
const EN_COK = 6
const FIYATSIZ = Infinity
const fiyati = (p: PlanHali, s: Istasyon) => p.fiyat(s)?.v ?? FIYATSIZ

type Yerli = { s: Istasyon; pos: number; off: number }
/** Yolun üstündeki, koşullara uyan çalışan istasyonlar; takipte geride kalanlar sayılmaz. */
function yoldakiler(k: Komut, p: PlanHali, yer: Aranan): Yerli[] {
  const disi = new Set(rotaDisi(k, p))
  const l = p.st.flatMap(s => {
    const r = p.D.y.m.get(s.id)
    if (!r || r[0] < (p.ilk ?? 0) || s.pasif || !s.known || !s.hasDc) return []
    return disi.has(s.id) || !yerVar(yer, s) ? [] : [{ s, pos: r[0], off: r[1] }]
  })
  const yakin = l.filter(x => x.off <= YAKIN_M)
  return yakin.length ? yakin : l
}

/** Gösterilecekler: istenen sıraya göre ilk altısı; sıra söylenmediyse yola en yakın altısı, yol sırasıyla. */
function secilenler(k: Komut, p: PlanHali, l: Yerli[], planda: (id: string) => boolean) {
  const f = (x: Yerli) => fiyati(p, x.s)
  if (k.sira === "guc") return l.toSorted((a, b) => (b.s.kw ?? 0) - (a.s.kw ?? 0)).slice(0, EN_COK)
  if (k.sira === "ucuz" || k.sira === "kamp") return l.toSorted((a, b) => f(a) - f(b)).slice(0, EN_COK)
  if (k.sira === "pahali") {
    const fiyatli = l.filter(x => f(x) < FIYATSIZ)
    return fiyatli.toSorted((a, b) => f(b) - f(a)).slice(0, EN_COK)
  }
  const once = (x: Yerli) => (planda(x.s.id) ? -1 : x.off)
  return l
    .toSorted((a, b) => once(a) - once(b))
    .slice(0, EN_COK)
    .toSorted((a, b) => a.pos - b.pos)
}

/** İstasyon durak olarak eklenir; eklenince plan çıkmıyorsa plan değişmez, nedeni yazılır. Eklendiyse true. */
function ekle(p: PlanHali, s: Istasyon) {
  const y = coz(adayEkle(p.D, s, p.fiyat), p.tur)
  const z = y?.dur.find(d => d.x.s.id === s.id)
  if (!z) {
    p.not(`${tamAd(s)} eklenince bu şarjla plan çıkmıyor. Planın değişmedi.`)
    return false
  }
  p.sakla()
  p.durakEkle(s.id)
  p.not(`${tamAd(s)} durak olarak eklendi. Saat ${gun(p, z.var_t)} gibi %${Math.round(z.var)} şarjla varırsın.`)
  return true
}

function satir(p: PlanHali, yer: Aranan, { s, pos, off }: Yerli): YoldakiSatir {
  const i = p.plan?.dur.findIndex(d => d.x.s.id === s.id) ?? -1
  const f = p.fiyat(s)
  const guc = s.kw ? `${Math.round(s.kw)} kW` : "gücü bilinmiyor"
  return {
    id: s.id,
    baslik: tamAd(s),
    bilgi: [nerede(p, pos), ...yerMesafe(yer, s)].join(" · "),
    ek: [
      guc,
      f ? `${sayi(f.v)} TL/kWh` : "fiyat ?",
      off < 150 ? "yolun yanında" : `yola ${uzaklik(off)}`,
      yeri(p.D.y, s, pos),
    ]
      .filter(Boolean)
      .join(" · "),
    dugme: i < 0 ? "Ekle" : `${i + 1}. durak`,
    planda: i >= 0,
    sec: () => {
      if (i < 0) ekle(p, s)
      else if (p.acik !== i) p.durakAc(i)
    },
  }
}

const duragi = (z: Durak): Yerli => ({ s: z.x.s, pos: z.x.pos, off: z.x.off })

/** Aranan, planın kendi duraklarında var mı. */
function duraktakiler(k: Komut, p: PlanHali, yer: Aranan) {
  const disi = new Set(rotaDisi(k, p))
  return (p.plan?.dur ?? []).map(duragi).filter(x => !disi.has(x.s.id) && yerVar(yer, x.s))
}

const NE: Record<string, string> = {
  ucuz: "En ucuzu",
  pahali: "En pahalısı",
  kamp: "Sana en uygunu",
  guc: "En hızlısı",
}
/** Yanıtın başı: "Yakınında Domino's olan istasyonlar". */
const ne = (yer: Aranan, olcut?: string) => {
  const l = yerAdi(yer)
  if (l.length) return `yakınında ${l.join(" ve ")} olan`
  return olcut ? `istediğin gibi (${olcut})` : "şarj edebileceğin"
}
const buyuk = (t: string) => t[0].toLocaleUpperCase("tr") + t.slice(1)

const duraktaYazisi = (l: Yerli[], p: PlanHali, yer: Aranan) => {
  const no = l.map(x => `${(p.plan?.dur.findIndex(d => d.x.s.id === x.s.id) ?? 0) + 1}.`).join(" ve ")
  const ad = yerAdi(yer)
  return ad.length ? `${no} durağının yakınında ${ad.join(" ve ")} var.` : `${no} durağın buna uyuyor.`
}

/** "Domino's hangi istasyonda", "en ucuz istasyon hangisi": plan değişmez, istasyonlar yolun üstünde aranır. */
export function yoldaAra(k: Komut, p: PlanHali, _: () => boolean, olcut?: string): Sonuc {
  const yer = yerSuzgeci(k.cevre)
  const d = duraktakiler(k, p, yer)
  const planda = new Set(p.plan?.dur.map(z => z.x.s.id))
  const secili = k.durakta && d.length ? d : yoldakiler(k, p, yer)
  const l = secilenler(k, p, secili, id => planda.has(id))
  if (!l.length) return { yazi: `Bu yolun üstünde ${ne(yer, olcut)} hızlı şarj istasyonu yok.` }
  const yolda = l.map(x => satir(p, yer, x))
  if (k.sira) return { yazi: `${NE[k.sira] ?? "En yakını"} ${yolda[0].baslik} (${yolda[0].bilgi}).`, yolda }
  if (d.length) return { yazi: duraktaYazisi(d, p, yer), yolda }
  const yok = planda.size ? " Planındaki duraklarda yok; istersen birini ekleyebilirim." : ""
  return { yazi: `${buyuk(ne(yer, olcut))} ${secili.length} istasyon var yolunda.${yok}`, yolda }
}

/** "Domino's olan bir durak ekle": yola en yakınından başlanır, planı bozmayan ilki eklenir. */
export function yoldanEkle(k: Komut, p: PlanHali, _: () => boolean, olcut?: string): Sonuc {
  const yer = yerSuzgeci(k.cevre)
  const planda = new Set(p.plan?.dur.map(z => z.x.s.id))
  const tum = yoldakiler(k, p, yer)
  const l = k.sira || k.tek ? secilenler({ ...k, sira: k.sira ?? "guc" }, p, tum, () => false) : yolaYakin(tum)
  const yeni = l.filter(x => !planda.has(x.s.id))
  if (!yeni.length) {
    const neden = l.length ? "zaten planında" : "yok"
    return { yazi: `Bu yolun üstünde ${ne(yer, olcut)} ${l.length ? "istasyon" : "hızlı şarj istasyonu"} ${neden}.` }
  }
  const uyan = yeni.find(x => coz(adayEkle(p.D, x.s, p.fiyat), p.tur))
  if (uyan && ekle(p, uyan.s)) return KAPAT
  return {
    yazi: `${buyuk(ne(yer, olcut))} istasyonlar var ama hiçbiri bu şarjla plana sığmıyor. Planın değişmedi.`,
    yolda: yeni.map(x => satir(p, yer, x)),
  }
}
const yolaYakin = (l: Yerli[]) => l.toSorted((a, b) => a.off - b.off).slice(0, EN_COK)

const TAKIPSIZ = "Yola çıkınca planda “Takip et”e dokun, kalan mesafeyi canlı gör."

function sonraki(p: PlanHali) {
  const { plan, ilk } = p
  if (!plan?.dur.length) return "Planında şarj durağı yok; bu şarjla varıyorsun."
  if (ilk === null) {
    const z = plan.dur[0]
    return `İlk durağın ${tamAd(z.x.s)}: başlangıçtan ${uzaklik(z.x.pos)}, saat ${gun(p, z.var_t)} gibi %${Math.round(z.var)} şarjla. ${TAKIPSIZ}`
  }
  const t = takipHesapla(p.D, plan, { ilk, dog: 0, t: Date.now() })
  if (!t.siradaki) return `Şarj durakların bitti. Varışa ${uzaklik(t.m)} kaldı.`
  const { z, m, dk } = t.siradaki
  const yan = yanYer(p.D.y, z.x.s, z.x.pos)
  if (m <= YANINDA_M) return `Durağa geldin: ${tamAd(z.x.s)}. ${yan && `${yan}.`}`.trim()
  return `Sıradaki durağın ${tamAd(z.x.s)}: ${uzaklik(m)}, yaklaşık ${sure(dk)} sonra. ${yan && `${yan}. `}`.trim()
}

function varis(p: PlanHali) {
  const { plan, ilk } = p
  if (!plan) return ""
  const yer = p.D.y.nok[p.D.y.nok.length - 1].ad
  if (ilk === null)
    return `${yer}: saat ${gun(p, plan.varis_t)} gibi, yaklaşık %${Math.round(plan.varis)} şarjla. Yol ${sure(plan.surusDk + plan.sarjDk)} (${sure(plan.sarjDk)} şarj molası).`
  const t = takipHesapla(p.D, plan, { ilk, dog: 0, t: Date.now() })
  return `${yer}: ${uzaklik(t.m)} kaldı, saat ${gun(p, t.varis_t)} gibi varırsın.`
}

function maliyet({ plan }: PlanHali) {
  if (!plan?.dur.length) return "Yolda şarj durağın yok, şarj ücreti de yok."
  const bilinmeyen = plan.dur.some(z => !z.x.f) ? " Fiyatı bilinmeyen durak var, onda ortalama fiyat sayıldı." : ""
  const l = plan.dur.map((z, i) => `${i + 1}. durak ${tl(z.tl)}`).join(", ")
  return `Yolda şarj yaklaşık ${tl(plan.tl)}: ${l}.${bilinmeyen}`
}

function durak(p: PlanHali) {
  const l = p.plan?.dur ?? []
  if (!l.length) return "Bu şarjla durmadan varıyorsun."
  return `${l.length} kez duracaksın: ${l.map((z, i) => `${i + 1}. ${tamAd(z.x.s)} (${gun(p, z.var_t)})`).join(", ")}.`
}

const ozet = (p: PlanHali) =>
  `${adet(p.D.y.km)} km. ${[durak(p), varis(p), p.plan?.dur.length ? maliyet(p) : ""].join(" ")}`

const BILGI = { sonraki, varis, maliyet, durak, ozet }
/** Plana dair soru; plan çıkmadıysa bu söylenir. */
export function bilgi(k: Komut, p: PlanHali): Sonuc {
  if (!p.plan) return { yazi: "Bu ayarlarla plan çıkmadı. Başlangıç şarjını ya da sapma sınırını değiştirmeyi dene." }
  return { yazi: BILGI[k.bilgi ?? "ozet"](p) }
}

/** "İkinci durağı göster": durağın kartı açılır. */
export function durakGoster(k: Komut, p: PlanHali): Sonuc | null {
  const i = (k.siraNo ?? 0) - 1
  if (i < 0 || !p.plan?.dur[i]) return null
  if (p.acik !== i) p.durakAc(i)
  return KAPAT
}
