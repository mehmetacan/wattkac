// Kampanyalar sayfasının durumu (adres çubuğunda: #tip=…&banka=…&ag=…&q=…&sirala=…&bana=…), süzme ve sıralama.
import { ALL, bitmedi, fold, todayIst } from "@/motor/kampanya"
import type { Kamp, Motor } from "@/motor/kampanya"

/** Sıralama seçenekleri; ilki varsayılan. */
export const SIRALAR = [
  ["cok", "Kampanyası çok olan"],
  ["son", "Son günü yakın olan"],
  ["yeni", "Yeniden eskiye"],
  ["kurum", "Ada göre (A-Z)"],
] as const
type Sira = (typeof SIRALAR)[number][0]
export const siraOku = (v: string | null): Sira => SIRALAR.find(x => x[0] === v)?.[0] ?? "cok"

/** Sekmeler; ilki varsayılan. */
export const SEKMELER = [
  ["ag", "Şarj ağları"],
  ["banka", "Bankalar"],
  ["diger", "Diğer"],
] as const
type Sekme = (typeof SEKMELER)[number][0]

export type Durum = {
  banka: Set<string>
  ag: Set<string>
  /** Şarj ağları, Bankalar ya da Diğer (adreste tip=banka, tip=diger). */
  sekme: Sekme
  q: string
  sort: Sira
  /** "Bana uyanlar": yalnızca kullanıcı seçince ya da bildirimden gelince (bana=1) açık (kullanıcı kararı, 25 Aralık 2026). */
  bana: boolean
}

const SECIMLER = ["banka", "ag"] as const
export type SecimAlani = (typeof SECIMLER)[number]

export const tr = (a: string, b: string) => a.localeCompare(b, "tr")

const ayrik = (p: URLSearchParams, x: string) => new Set((p.get(x) || "").split(",").filter(Boolean))

export function hashOku(): Durum {
  const p = new URLSearchParams(location.hash.slice(1))
  return {
    banka: ayrik(p, "banka"),
    ag: ayrik(p, "ag"),
    sekme: SEKMELER.find(x => x[0] === p.get("tip"))?.[0] ?? "ag",
    q: p.get("q") || "",
    sort: siraOku(p.get("sirala")),
    bana: p.get("bana") === "1",
  }
}

export function hashYaz(S: Durum) {
  const p = new URLSearchParams()
  if (S.sekme !== "ag") p.set("tip", S.sekme)
  for (const k of SECIMLER) if (S[k].size) p.set(k, [...S[k]].join(","))
  if (S.q) p.set("q", S.q)
  if (S.sort !== "cok") p.set("sirala", S.sort)
  if (S.bana) p.set("bana", "1")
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
const kalanGun = (gun: string) =>
  Math.round((+new Date(gun + "T00:00:00Z") - +new Date(todayIst() + "T00:00:00Z")) / 864e5)

/** Son 7 günde eklenen (ya da başlayan) kampanya "Yeni" etiketi alır. */
export function yeniMi(c: Kamp) {
  const t = c.eklendi || c.bas
  if (!t) return false
  const d = -kalanGun(t)
  return d >= 0 && d < 7
}

/** Kart koşullu uygulama kampanyası (ör. Shell Recharge + Garanti BBVA) banka süzgecinde ve bankanın satırında da görünür. */
export const kartKid = (c: Kamp) => (c.tip === "banka" ? c.kid : c.kart || "")

/** Görülen kampanya anahtarı (alt çubuktaki yeni kampanya sayısı için). */
export const gorulenAnahtari = (c: Kamp) => `${c.kid}|${c.big}|${c.bas || ""}`

function metinUyar(c: Kamp, kelimeler: string[]) {
  if (!kelimeler.length) return true
  const h = fold([c.kurum, c.alt, c.big, c.det, c.join, c.kosul, c.marka, ...c.st].join(" "))
  return kelimeler.every(w => h.includes(w))
}

/** Durumdaki süzgeçlere uyan kampanya mı. */
export function suzgec(K: Motor, S: Durum) {
  const kelimeler = fold(S.q).split(/\s+/).filter(Boolean)
  const aglar = new Set([...S.ag].map(K.agAdi))
  return (c: Kamp) =>
    bitmedi(c) &&
    (!S.banka.size || S.banka.has(kartKid(c))) &&
    (!S.ag.size || c.st.includes(ALL) || c.st.some(s => aglar.has(s))) &&
    (!S.bana || K.kampUyar(c)) &&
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
  return (a: Kamp, b: Kamp) => ilgisiz(a) - ilgisiz(b) || bitis(a).localeCompare(bitis(b)) || tr(a.kurum, b.kurum)
}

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
