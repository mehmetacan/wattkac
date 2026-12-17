// Profilim ortak işlevleri: profil kaydı, profil kodu, hesap eşitleme (Google girişi) ve kampanya bildirimleri.
// Ana sitedeki (site/index.html) saveProfile, encodeProfile/decodeProfile, HS (hesap), push* ile aynı kurallar ve aynı localStorage anahtarları.
import { ARACLAR, PKEY, fold } from "@/motor/kampanya"
import type { Motor, Profil, ProfilArac } from "@/motor/kampanya"
import { an } from "@/lib/olay"

export const ILLER = [
  "Adana",
  "Adıyaman",
  "Afyonkarahisar",
  "Ağrı",
  "Aksaray",
  "Amasya",
  "Ankara",
  "Antalya",
  "Ardahan",
  "Artvin",
  "Aydın",
  "Balıkesir",
  "Bartın",
  "Batman",
  "Bayburt",
  "Bilecik",
  "Bingöl",
  "Bitlis",
  "Bolu",
  "Burdur",
  "Bursa",
  "Çanakkale",
  "Çankırı",
  "Çorum",
  "Denizli",
  "Diyarbakır",
  "Düzce",
  "Edirne",
  "Elazığ",
  "Erzincan",
  "Erzurum",
  "Eskişehir",
  "Gaziantep",
  "Giresun",
  "Gümüşhane",
  "Hakkari",
  "Hatay",
  "Iğdır",
  "Isparta",
  "İstanbul",
  "İzmir",
  "Kahramanmaraş",
  "Karabük",
  "Karaman",
  "Kars",
  "Kastamonu",
  "Kayseri",
  "Kilis",
  "Kırıkkale",
  "Kırklareli",
  "Kırşehir",
  "Kocaeli",
  "Konya",
  "Kütahya",
  "Malatya",
  "Manisa",
  "Mardin",
  "Mersin",
  "Muğla",
  "Muş",
  "Nevşehir",
  "Niğde",
  "Ordu",
  "Osmaniye",
  "Rize",
  "Sakarya",
  "Samsun",
  "Şanlıurfa",
  "Siirt",
  "Sinop",
  "Sivas",
  "Şırnak",
  "Tekirdağ",
  "Tokat",
  "Trabzon",
  "Tunceli",
  "Uşak",
  "Van",
  "Yalova",
  "Yozgat",
  "Zonguldak",
]
export const ARAC_EN_COK = 6
export const tr = (a: string, b: string) => a.localeCompare(b, "tr")
export const vg = (x: number) => String(Math.round(x * 10) / 10).replace(".", ",")
export const lsGet = (k: string) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
export const lsSet = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v)
  } catch {
    /* yok */
  }
}
export const bosProfil = (): Profil => ({
  banka: [],
  ag: [],
  uyg: [],
  arac: "",
  il: "",
  araclar: [],
  agx: [],
})

// araclar.json'daki marka adı → kampanya eşleşmesindeki marka (ARACLAR); listede yoksa "Diğer"
const MARKA_ES: Record<string, string> = { "MG Motor": "MG", Škoda: "Skoda" }
export const aracMarka = (m: string) => {
  const x = MARKA_ES[m] || m
  return ARACLAR.includes(x) ? x : "Diğer"
}
export const aracAd = (a: ProfilArac) => a.ad || `${a.marka} ${a.model}`

export type AracKayit = {
  id: string
  marka: string
  model: string
  surum?: string
  kwh: number
  wh: number
  ac?: number
  dc?: number
  k: string
  u?: string
  dk?: number
  dka?: string
  brut?: boolean
  menzil: number
  yil: [number, number]
  dongu?: string
}
let AR: Promise<{ araclar: AracKayit[] }> | null = null
export const aracVeri = (): Promise<{ araclar: AracKayit[] }> =>
  AR ||
  (AR = fetch("/araclar.json")
    .then(r => (r.ok ? r.json() : Promise.reject(r.status)))
    .catch(e => {
      AR = null
      throw e
    }))
// araclar.json kaydından profile yazılan kopya (rota planlama için gereken değerler)
export const aracKopya = (k: AracKayit) => ({
  id: k.id,
  marka: k.marka,
  model: k.model,
  surum: k.surum || "",
  kwh: k.kwh,
  wh: k.wh,
  ac: k.ac || null,
  dc: k.dc || null,
  k: k.k,
  dk: k.dk || null,
  dka: k.dk ? k.dka || "10-80" : null,
  brut: !!k.brut,
})

export const profilVeri = (P: Profil) => ({
  v: 1,
  banka: P.banka,
  ag: P.ag,
  uyg: P.uyg,
  arac: P.arac,
  il: P.il,
  araclar: P.araclar,
  agx: P.agx,
})
export function profilKaydet(P: Profil) {
  lsSet(
    PKEY,
    JSON.stringify({
      v: 1,
      banka: P.banka,
      ag: P.ag,
      uyg: P.uyg,
      arac: P.arac,
      il: P.il,
      araclar: P.araclar,
      agx: P.agx.length ? P.agx : undefined,
    }),
  )
}
export function profilKodu(P: Profil) {
  const bytes = new TextEncoder().encode(
    JSON.stringify({
      b: P.banka,
      a: P.ag,
      u: P.uyg,
      r: P.arac,
      i: P.il,
      c: P.araclar.length ? P.araclar : undefined,
      x: P.agx.length ? P.agx : undefined,
    }),
  )
  let bin = ""
  bytes.forEach(x => (bin += String.fromCharCode(x)))
  return "WK1." + btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}
export function profilCoz(K: Motor, code: string): Profil | null {
  const m = /^WK1\.([A-Za-z0-9_-]+)$/.exec(code.trim())
  if (!m) return null
  try {
    const b64 = m[1].replace(/-/g, "+").replace(/_/g, "/")
    const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4))
    const j = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))))
    return normalle(K, {
      banka: j.b,
      ag: j.a,
      uyg: j.u,
      arac: j.r,
      il: j.i,
      araclar: j.c,
      agx: j.x,
    })
  } catch {
    return null
  }
}
export const normalle = (K: Motor, j: unknown): Profil => {
  const p = K.normProfile(j)
  p.il = ILLER.includes(p.il) ? p.il : ""
  return p
}
// Motorun profili yerinde değiştirilir (motorun bütün işlevleri aynı nesneyi okur)
export const profilAta = (K: Motor, p: Profil) => {
  Object.assign(K.profil, p)
}

/* ---------- Hesap: Google ile giriş, profil seçimlerinin cihazlar arası eşitlenmesi (worker → /api/hesap) ----------
   Giriş yapılınca hesapta profil varsa o bu cihaza alınır, yoksa bu cihazdaki seçimler hesaba yazılır. Sonraki her değişiklik ~1,5 sn sonra
   gönderilir; açılışta hesaptaki profil bu cihazdakinden yeniyse alınır, eskiyse bu cihazdaki gönderilir (son değiştiren kazanır). */
export const HS = {
  id: "",
  jeton: lsGet("wk.oturum") || "",
  eposta: "",
  izin: false,
  t: +(lsGet("wk.ptar") || 0),
  zam: 0 as ReturnType<typeof setTimeout> | 0,
  durum: "",
  hazir: false,
}
export async function hsIstek(yol: string, govde?: unknown) {
  const r = await fetch("/api/hesap" + yol, {
    method: govde ? "POST" : "GET",
    body: govde ? JSON.stringify(govde) : undefined,
    headers: {
      "content-type": "application/json",
      ...(HS.jeton ? { authorization: "Bearer " + HS.jeton } : {}),
    },
  })
  const j = await r.json().catch(() => ({}))
  if (r.status === 401 && yol !== "/giris") hsBitir()
  if (!r.ok || !j.ok) throw new Error(j.hata || String(r.status))
  return j
}
export function hsBitir() {
  HS.jeton = ""
  HS.eposta = ""
  HS.izin = false
  HS.durum = ""
  lsSet("wk.oturum", "")
}
export function hsGonder(P: Profil, bildir: () => void) {
  if (HS.zam) clearTimeout(HS.zam)
  if (!HS.jeton) return
  HS.zam = setTimeout(
    () =>
      hsIstek("/profil", { profil: profilVeri(P), guncel: HS.t })
        .then(() => {
          HS.durum = "Seçimlerin hesabına kaydedildi."
          bildir()
        })
        .catch(() => {
          if (HS.jeton) {
            HS.durum = "Kaydedilemedi; bağlantı gelince yeniden denenecek."
            bildir()
          }
        }),
    1500,
  )
}
// Hesaptaki profil bu cihazdakinden yeniyse döndürülür (çağıran uygular)
export function hsUygun(j: { eposta?: string; izin?: boolean; profil?: unknown; guncel?: number }) {
  HS.eposta = j.eposta || ""
  HS.izin = !!j.izin
  if (!j.profil || !((j.guncel || 0) > HS.t)) return null
  HS.t = j.guncel!
  lsSet("wk.ptar", String(HS.t))
  return j.profil
}
export const hsDegisti = () => {
  HS.t = Date.now()
  lsSet("wk.ptar", String(HS.t))
}

/* ---------- Bildirimler (web push) ---------- */
export const PUSH_OK =
  typeof navigator !== "undefined" &&
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window
export const pushOn = () => lsGet("wk.bildirim") === "1"
export const pushAcik = () => PUSH_OK && pushOn() && Notification.permission === "granted"
const pushBody = (sub: PushSubscription, K: Motor) =>
  JSON.stringify({
    abonelik: sub.toJSON(),
    profil: {
      banka: K.profil.banka,
      ag: K.agler(),
      uyg: K.profil.uyg,
      arac: K.profil.arac,
      il: K.profil.il,
    },
  })
const pushPost = (yol: string, body: string) =>
  fetch("/api/bildirim/" + yol, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  })
export async function pushSub() {
  try {
    return await (await navigator.serviceWorker.ready).pushManager.getSubscription()
  } catch {
    return null
  }
}
export async function pushSync(K: Motor) {
  // profil değişince sunucudaki kayıt da güncellenir
  if (!PUSH_OK || !pushOn() || location.protocol !== "https:") return
  const s = await pushSub()
  if (s) pushPost("abone", pushBody(s, K)).catch(() => {})
}
export async function pushAbonelik() {
  if ((await Notification.requestPermission()) !== "granted") return null
  const reg = await navigator.serviceWorker.ready,
    eski = await reg.pushManager.getSubscription()
  if (eski) return eski
  const k = await (await fetch("/api/bildirim/anahtar")).json()
  if (!k.ok) throw new Error("anahtar")
  const raw = atob(k.anahtar.replace(/-/g, "+").replace(/_/g, "/")),
    key = Uint8Array.from(raw, c => c.charCodeAt(0))
  return reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: key,
  })
}
// Bildirimleri aç / kapat; sonuç iletisi (boşsa varsayılan yazı) döner
export async function pushDegistir(K: Motor): Promise<string> {
  try {
    if (pushOn()) {
      const s = await pushSub()
      if (s) {
        await pushPost("cik", JSON.stringify({ endpoint: s.endpoint })).catch(() => {})
        await s.unsubscribe().catch(() => {})
      }
      lsSet("wk.bildirim", "0")
      an("filtre", "bildirim kapat")
      return ""
    }
    if (K.profileEmpty() && !K.profil.arac)
      return "Önce yukarıdan kartını, şarj uygulamanı ya da aracını seç; bildirimler bu seçimlere göre gelir."
    const s = await pushAbonelik()
    if (!s) return "Bildirim izni verilmedi. Tarayıcı ayarlarından WattKaç için bildirimlere izin verebilirsin."
    const r = await (await pushPost("abone", pushBody(s, K))).json()
    if (!r.ok) throw new Error(r.hata || "kayıt")
    lsSet("wk.bildirim", "1")
    an("filtre", "bildirim aç")
    return ""
  } catch {
    return "Bildirimler açılamadı. Biraz sonra tekrar dene."
  }
}

/* ---------- Uygulama (PWA) ---------- */
export const IS_STANDALONE = () =>
  matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true
export const IS_IOS =
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)

/* ---------- Profil değişikliği: kaydet, hesaba gönder, bildirim kaydını güncelle (ana sitedeki profileChanged) ---------- */
export function profilDegisti(K: Motor, bildir: () => void, uzak = false) {
  if (!uzak) {
    hsDegisti()
    hsGonder(K.profil, bildir)
  }
  profilKaydet(K.profil)
  pushSync(K)
  bildir()
}

/* ---------- Uygulama ve ağ seçenekleri (ana sitedeki agUyg, uygChip, otoAglar, psAgSecili, psUygAlt) ---------- */
// Kendi uygulamasıyla başka ağlarda da şarj başlatılabilen ağlar (Trugo, ZES …): "Şarj uygulamalarım" altında gösterilir, seçimi ağ olarak (P.ag) saklanır
export const agUyg = (K: Motor) => [
  ...new Set(
    K.uygulamalar.filter(a => a.tur === "ag" && a.ag && (a.aglar || []).length > 1 && !K.appNet(a.ag)).map(a => a.ag!),
  ),
]
// "Şarj uygulamalarım" seçenekleri → [değer, ad, profil anahtarı]
export const uygChip = (K: Motor): [string, string, "uyg" | "ag"][] =>
  [
    ...K.uygSecenek().map(u => [u.id, u.name, "uyg"] as [string, string, "uyg"]),
    ...agUyg(K).map(n => [n, n, "ag"] as [string, string, "ag"]),
  ].toSorted((a, b) => tr(a[1], b[1]))
// Tek "Şarj uygulamaları" listesi: uygulamalar + kendi uygulaması olan her şarj ağı (ağ seçimi P.ag'de saklanır, kullanıcı ağ seçmez).
// Öne çıkanlar (kullanıcı kararı, 17 Aralık 2026): istasyon sayısına göre en çok kullanılan ağların uygulamaları ve çok ağlı uygulamalar
export const ONE_CIKAN = [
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
]
const oneSira = (ad: string) => {
  const f = fold(ad)
  return ONE_CIKAN.findIndex(x => f === fold(x) || f.startsWith(fold(x) + " "))
}
export function uygListesi(K: Motor): { v: string; ad: string; pk: "uyg" | "ag"; one: number }[] {
  const l = uygChip(K).map(([v, ad, pk]) => ({ v, ad, pk })),
    var_ = new Set(l.map(x => fold(x.ad)))
  for (const n of K.agTum())
    if (!var_.has(fold(n)) && !K.appNet(n)) {
      var_.add(fold(n))
      l.push({ v: n, ad: n, pk: "ag" })
    }
  return l.map(x => ({ ...x, one: oneSira(x.ad) })).toSorted((a, b) => tr(a.ad, b.ad))
}
// Uygulamalardan gelen ağlar: ağ adı → [uygulama etiketi; "" = ağın kendi uygulaması]
export function otoAglar(K: Motor) {
  const tum = K.agTum(),
    m = new Map<string, string[]>()
  for (const id of K.benimUyg()) {
    const a = K.uygBul(id)
    if (!a) continue
    for (const g of a.aglar || []) {
      const n = tum.find(x => K.agEsit(x, g.ag)) || g.ag,
        kendi = !!a.ag && K.agEsit(a.ag, g.ag)
      if (!kendi && K.profil.agx.some(x => K.agEsit(x, n))) continue
      if (!m.has(n)) m.set(n, [])
      m.get(n)!.push(kendi ? "" : a.ad + (g.akim ? " · yalnızca " + g.akim.toUpperCase() : ""))
    }
  }
  return m
}
export const agSecili = (K: Motor) => [...new Set([...otoAglar(K).keys(), ...K.profil.ag])].toSorted(tr)
// uygulamanın alt satırı: çalıştığı diğer ağlar
export function uygAlt(K: Motor, v: string, k: "uyg" | "ag") {
  const a = k === "ag" ? K.uygulamalar.find(x => x.ag && K.agEsit(x.ag, v)) : K.uygBul(v)
  if (!a) {
    const d = (K.veri.uygulamalar || []).find((x: { id: string }) => x.id === v)
    return d ? d.sub || "" : ""
  }
  const l = (a.aglar || [])
    .filter(x => !(a.ag && K.agEsit(a.ag, x.ag)))
    .map(x => x.ag + (x.akim ? ` (${x.akim.toUpperCase()})` : ""))
  return !l.length ? "" : l.length > 6 ? `${l.length} ağda şarj başlatılır` : (a.ag ? a.ag + " + " : "") + l.join(", ")
}
// Seçim penceresinde bir satıra dokunma (ana sitedeki psSec). Uygulamadan gelen ağ çıkarılırsa P.agx'e yazılır (uygulama seçili kalır);
// ağın kendi uygulaması seçiliyse o ağdaki tik uygulamayı da kaldırır.
export function secimDegistir(K: Motor, k: "banka" | "uyg" | "uag" | "ag", v: string) {
  const P = K.profil,
    tg = (a: string[], x: string) => {
      const i = a.indexOf(x)
      if (i >= 0) a.splice(i, 1)
      else a.push(x)
    }
  if (k === "banka") tg(P.banka, v)
  else if (k === "uyg") tg(P.uyg, v)
  else if (k === "uag") tg(P.ag, v)
  else {
    const o = otoAglar(K).get(v)
    if (o && o.includes("")) {
      if (P.ag.includes(v)) tg(P.ag, v)
      else {
        const u = K.appNet(v)
        if (u) tg(P.uyg, u.id)
      }
    } else if (o) {
      if (P.ag.includes(v)) tg(P.ag, v)
      P.agx.push(v)
    } else if (P.agx.includes(v)) tg(P.agx, v)
    else tg(P.ag, v)
  }
  if (k !== "ag") P.agx = P.agx.filter(n => !P.ag.includes(n))
}
