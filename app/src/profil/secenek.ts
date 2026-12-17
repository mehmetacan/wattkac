// "Şarj uygulamalarım" ve "Şarj ağlarım" seçenekleri. Kendi uygulaması olan her şarj ağı da uygulama olarak listelenir;
// seçimi ağ olarak (P.ag) saklanır. Seçili uygulamaların şarj başlatabildiği ağlar kendiliğinden ("otomatik") sayılır.
import { fold } from "@/motor/kampanya"
import type { Motor, Uygulama } from "@/motor/kampanya"
import { trSira } from "@/lib/metin"
import { tersle } from "./kayit"

/** Profilde saklandığı yer: uygulama kimliği (P.uyg) ya da ağ adı (P.ag). */
export type ProfilAnahtari = "uyg" | "ag"
export type UygSecenegi = {
  v: string
  ad: string
  pk: ProfilAnahtari
  /** Öne çıkanlardaki sırası; yoksa -1. */ one: number
}

/** Kendi uygulamasıyla başka ağlarda da şarj başlatılabilen ağlar (Trugo, ZES …). */
const agUygulamalari = (K: Motor) => [
  ...new Set(
    K.uygulamalar.flatMap(a => (a.tur === "ag" && a.ag && (a.aglar || []).length > 1 && !K.appNet(a.ag) ? [a.ag] : [])),
  ),
]

/** Öne çıkanlar: istasyon sayısına göre en çok kullanılan ağların uygulamaları ve çok ağlı uygulamalar. */
const ONE_CIKAN = [
  "ZES",
  "Trugo",
  "Eşarj",
  "WAT Mobilite",
  "Otopriz",
  "ASTOR",
  "Voltrun",
  "Ovolt",
  "Shell Recharge",
  "Rotawatt",
  "Voltla",
  "ChargeMate",
].map(fold)
const oneSira = (ad: string) => {
  const f = fold(ad)
  return ONE_CIKAN.findIndex(x => f === x || f.startsWith(x + " "))
}

/** Tek "Şarj uygulamaları" listesi: uygulamalar ve kendi uygulaması olan şarj ağları, alfabetik. */
export function uygListesi(K: Motor): UygSecenegi[] {
  const l: Omit<UygSecenegi, "one">[] = [
    ...K.uygSecenek().map(u => ({ v: u.id, ad: u.name, pk: "uyg" as const })),
    ...agUygulamalari(K).map(n => ({ v: n, ad: n, pk: "ag" as const })),
  ]
  const var_ = new Set(l.map(x => fold(x.ad)))
  for (const n of K.agTum())
    if (!var_.has(fold(n)) && !K.appNet(n)) {
      var_.add(fold(n))
      l.push({ v: n, ad: n, pk: "ag" })
    }
  return l.map(x => Object.assign({}, x, { one: oneSira(x.ad) })).toSorted((a, b) => trSira(a.ad, b.ad))
}

/** Öne çıkanlar sırasıyla, sonra diğerleri. */
export function oneCikanlar<T extends { one: number }>(l: T[]) {
  return {
    one: l.filter(x => x.one >= 0).toSorted((a, b) => a.one - b.one),
    dig: l.filter(x => x.one < 0),
  }
}

const etiket = (a: Uygulama, akim?: string) => a.ad + (akim ? " · yalnızca " + akim.toUpperCase() : "")

/** Uygulamalardan gelen ağlar: ağ adı → uygulama etiketleri ("" = ağın kendi uygulaması). Elle çıkarılanlar (agx) sayılmaz. */
export function otoAglar(K: Motor) {
  const tum = K.agTum()
  const m = new Map<string, string[]>()
  const ekle = (n: string, e: string) => m.set(n, [...(m.get(n) || []), e])
  for (const a of [...K.benimUyg()].flatMap(id => K.uygBul(id) || []))
    for (const g of a.aglar || []) {
      const n = tum.find(x => K.agEsit(x, g.ag)) || g.ag
      if (a.ag && K.agEsit(a.ag, g.ag)) ekle(n, "")
      else if (!K.profil.agx.some(x => K.agEsit(x, n))) ekle(n, etiket(a, g.akim))
    }
  return m
}

/** Seçili ağlar: uygulamalardan gelenler ve elle seçilenler. */
export const agSecili = (K: Motor) => [...new Set([...otoAglar(K).keys(), ...K.profil.ag])].toSorted(trSira)

const altListe = (l: string[], ag?: string) => {
  if (!l.length) return ""
  if (l.length > 6) return `${l.length} ağda şarj başlatılır`
  return (ag ? ag + " + " : "") + l.join(", ")
}

/** Uygulama satırının alt yazısı: uygulamayla şarj başlatılabilen diğer ağlar. */
export function uygAlt(K: Motor, v: string, pk: ProfilAnahtari) {
  const a = pk === "ag" ? K.uygulamalar.find(x => x.ag && K.agEsit(x.ag, v)) : K.uygBul(v)
  if (!a) return (K.veri.uygulamalar || []).find(x => x.id === v)?.sub || ""
  const l = (a.aglar || [])
    .filter(x => !(a.ag && K.agEsit(a.ag, x.ag)))
    .map(x => x.ag + (x.akim ? ` (${x.akim.toUpperCase()})` : ""))
  return altListe(l, a.ag)
}

/** Seçim penceresindeki satır türü: banka, uygulama, uygulama olarak listelenen ağ ("uag") ya da ağ. */
export type SecimTuru = "banka" | "uyg" | "uag" | "ag"

/** Ağ listesinde dokunma: uygulamadan gelen ağ çıkarılırsa agx'e yazılır (uygulama seçili kalır); ağın kendi uygulaması seçiliyse uygulama kaldırılır. */
function agDegistir(K: Motor, v: string) {
  const P = K.profil
  const o = otoAglar(K).get(v)
  if (!o) return tersle(P.agx.includes(v) ? P.agx : P.ag, v)
  const elle = P.ag.includes(v)
  if (elle) tersle(P.ag, v)
  if (!o.includes("")) P.agx.push(v)
  else if (!elle) {
    const u = K.appNet(v)
    if (u) tersle(P.uyg, u.id)
  }
}

/** Seçim penceresinde bir satıra dokunma. */
export function secimDegistir(K: Motor, k: SecimTuru, v: string) {
  const P = K.profil
  if (k === "ag") return agDegistir(K, v)
  tersle({ banka: P.banka, uyg: P.uyg, uag: P.ag }[k], v)
  P.agx = P.agx.filter(n => !P.ag.includes(n))
}
