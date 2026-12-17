// Kampanyalar sayfasının durumu (adres çubuğunda: #banka=…&ag=…&tip=…&q=…&sirala=…&bana=…), süzme ve sıralama.
import { ALL, fold, todayIst } from "@/motor/kampanya"
import type { Kamp, Motor } from "@/motor/kampanya"

export type Sira = "son" | "yeni" | "kurum"
const SIRALAR = new Set(["son", "yeni", "kurum"])

export type Durum = {
  banka: Set<string>
  ag: Set<string>
  tip: Set<string>
  q: string
  sort: Sira
  /** "Bana uyanlar": seçilmediyse profil doluysa açık. */
  bana: boolean | null
}

export const SECIMLER = ["banka", "ag", "tip"] as const
export type SecimAlani = (typeof SECIMLER)[number]

export const tr = (a: string, b: string) => a.localeCompare(b, "tr")

const ayrik = (p: URLSearchParams, x: string) => new Set((p.get(x) || "").split(",").filter(Boolean))

function banaOku(v: string | null) {
  if (v === "1") return true
  return v === "0" ? false : null
}

export function hashOku(): Durum {
  const p = new URLSearchParams(location.hash.slice(1))
  const sort = p.get("sirala") || ""
  return {
    banka: ayrik(p, "banka"),
    ag: ayrik(p, "ag"),
    // Eski bağlantılardaki tip=ag, "Şarj uygulaması" türüdür
    tip: new Set([...ayrik(p, "tip")].map(t => (t === "ag" ? "uygulama" : t))),
    q: p.get("q") || "",
    sort: SIRALAR.has(sort) ? (sort as Sira) : "son",
    bana: banaOku(p.get("bana")),
  }
}

export function hashYaz(S: Durum) {
  const p = new URLSearchParams()
  for (const k of SECIMLER) if (S[k].size) p.set(k, [...S[k]].join(","))
  if (S.q) p.set("q", S.q)
  if (S.sort !== "son") p.set("sirala", S.sort)
  if (S.bana !== null) p.set("bana", S.bana ? "1" : "0")
  const h = p.toString()
  history.replaceState(null, "", h ? "#" + h : location.pathname + location.search)
}

/** Kümede varsa çıkarır, yoksa ekler. */
export function degistir(s: Set<string>, v: string) {
  const n = new Set(s)
  if (n.has(v)) n.delete(v)
  else n.add(v)
  return n
}

/** Bugünden verilen güne kalan gün (İstanbul saatiyle). */
export const kalanGun = (gun: string) =>
  Math.round((+new Date(gun + "T00:00:00Z") - +new Date(todayIst() + "T00:00:00Z")) / 864e5)

/** Son 7 günde eklenen (ya da başlayan) kampanya "Yeni" etiketi alır. */
export function yeniMi(c: Kamp) {
  const t = c.eklendi || c.bas
  if (!t) return false
  const d = -kalanGun(t)
  return d >= 0 && d <= 7
}

/** Kart koşullu uygulama kampanyası (ör. Shell Recharge + Garanti BBVA) banka süzgecinde ve "Banka kartı" türünde de görünür. */
export const kartKid = (c: Kamp) => (c.tip === "banka" ? c.kid : c.kart || "")

/** Görülen kampanya anahtarı (alt çubuktaki yeni kampanya sayısı için). */
export const gorulenAnahtari = (c: Kamp) => `${c.kid}|${c.big}|${c.bas || ""}`

/** "Uygulama" türü şarj ağlarının kendi kampanyalarını da, "Banka kartı" türü kart koşullu uygulama kampanyalarını da kapsar. */
function turUyar(c: Kamp, tip: Set<string>) {
  if (!tip.size || tip.has(c.tip)) return true
  return (!!c.kart && tip.has("banka")) || (c.tip === "ag" && tip.has("uygulama"))
}

function metinUyar(c: Kamp, kelimeler: string[]) {
  if (!kelimeler.length) return true
  const h = fold([c.kurum, c.alt, c.big, c.det, c.join, c.kosul, ...c.st].join(" "))
  return kelimeler.every(w => h.includes(w))
}

/** Durumdaki süzgeçlere uyan kampanya mı. */
export function suzgec(K: Motor, S: Durum) {
  const bana = S.bana ?? !K.profileEmpty()
  const kelimeler = fold(S.q).split(/\s+/).filter(Boolean)
  return (c: Kamp) =>
    (!S.banka.size || S.banka.has(kartKid(c))) &&
    (!S.ag.size || c.st.includes(ALL) || c.st.some(s => S.ag.has(s))) &&
    turUyar(c, S.tip) &&
    (!bana || K.kampUyar(c)) &&
    metinUyar(c, kelimeler)
}

const bitis = (c: Kamp) => c.bit || "9"
const eklenme = (c: Kamp) => c.eklendi || c.bas || ""

/** Sıralama: seçili (yoksa profildeki) ağa özel kampanyalar "tüm istasyonlar" kampanyalarından önce; "Yeniden eskiye"de eklenme tarihi. */
export function siralama(S: Durum, aglar: string[]) {
  const sec = S.ag.size ? S.ag : new Set(aglar)
  const ilgisiz = (c: Kamp) => (sec.size && c.st.some(s => sec.has(s)) ? 0 : 1)
  if (S.sort === "yeni")
    return (a: Kamp, b: Kamp) =>
      eklenme(b).localeCompare(eklenme(a)) || bitis(a).localeCompare(bitis(b)) || tr(a.kurum, b.kurum)
  if (S.sort === "kurum") return (a: Kamp, b: Kamp) => ilgisiz(a) - ilgisiz(b) || tr(a.kurum, b.kurum)
  return (a: Kamp, b: Kamp) => ilgisiz(a) - ilgisiz(b) || bitis(a).localeCompare(bitis(b)) || tr(a.kurum, b.kurum)
}

/** Şarj uygulaması kampanyası mı (ağın kendi uygulaması ya da kart koşulsuz uygulama). */
export const uygulamaMi = (c: Kamp) => c.tip === "ag" || (c.tip === "uygulama" && !c.kart)

const AY = [
  "Ocak",
  "Şubat",
  "Mart",
  "Nisan",
  "Mayıs",
  "Haziran",
  "Temmuz",
  "Ağustos",
  "Eylül",
  "Ekim",
  "Kasım",
  "Aralık",
]

/** Son kontrol tarihinin yazısı. */
export function kontrolYazisi(sk: string) {
  if (!sk) return ""
  const fark = -kalanGun(sk)
  if (fark <= 0) return "Bugün kontrol edildi"
  if (fark === 1) return "Dün kontrol edildi"
  const [, ay, gun] = sk.split("-")
  return `Son kontrol: ${+gun} ${AY[+ay - 1]}`
}

/** Kalan süre yazısı: bitiş günü varsa kalan gün, yoksa kampanyanın kendi süre yazısı. */
export function kalanYazi(c: Kamp) {
  if (!c.bit) return { dl: null, txt: c.son || "" }
  const dl = kalanGun(c.bit)
  return { dl, txt: dl === 0 ? "Son gün bugün" : `${dl} gün kaldı` }
}
