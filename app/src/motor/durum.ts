// Anlık durum: istasyonun soketleri şu an müsait, dolu ya da arızalı mı.
//  · Sunucu üzerinden (/api/durum/<ağ>): ağın kendi sistemi (BIG Station, Acropol, Solinved, Ovolt, ASTOR) ve EPDK (Şarj@TR).
//  · Tarayıcıdan (electroop OCPI 2.2, giriş gerektirmez): Otopriz, Neva, EPSIS, Lumicle, Ecojet, EKA.
// Sonuç istasyon başına 90 sn saklanır. EPDK'ya tek tek istek dakikada en çok 12 (sunucunun sınırı dakikada 60).

export type DurumDeger = "bos" | "dolu" | "ariza" | null
export type DIst = {
  id: string
  brand: string
  pasif: boolean
  cih: (string | number)[] | null
  eid: string | null
}

type AgOrtak = {
  /** Sayılan birim ("3 soketin 2'si"). */
  birim: string
  /** Eşleşme kimlik önekiyle değil marka adıyla yapılırsa. */
  marka?: string
  /** Bir istekte en çok kaç cihaz sorulur (varsayılan 20). */
  enCok?: number
  /** Detayda gösterilen kaynak cümlesi. */
  kaynak?: string
  /** Müsait olmayan soketin adı (varsayılan "şarj ediyor"). */
  dolu?: string
}
type Ag = AgOrtak & ({ yol?: "sunucu" } | { yol: "tarayici"; slug: string })

export const DURUM_AG: Record<string, Ag> = {
  bigstation: {
    birim: "cihazın",
    kaynak: "Anlık durum BIG Station sisteminden, üçüncü taraf bir hizmet aracılığıyla",
  },
  acropol: { birim: "soketin", kaynak: "Anlık durum Acropol Şarj'ın kendi haritasından" },
  solinved: { birim: "soketin", kaynak: "Anlık durum ağın kendi haritasından" },
  // Ovolt istasyon başına müsait/toplam soket sayısı verir; müsait olmayan soket şarjda ya da hizmet dışı olabilir.
  ovolt: {
    birim: "istasyonun",
    kaynak: "Anlık durum Ovolt'un kendi haritasından (ovolt.com.tr)",
    dolu: "müsait değil",
  },
  astor: { birim: "soketin", kaynak: "Anlık durum Astor Şarj'ın kendi sisteminden", enCok: 40 },
  otopriz: { birim: "ünitenin", yol: "tarayici", slug: "otopriz" },
  neva: { birim: "ünitenin", yol: "tarayici", slug: "nevasarj" },
  epsis: { birim: "ünitenin", yol: "tarayici", slug: "epsis" },
  lumicle: { birim: "ünitenin", yol: "tarayici", slug: "lumicle" },
  ecojet: { birim: "ünitenin", yol: "tarayici", slug: "ecojet" },
  eka: { birim: "ünitenin", yol: "tarayici", slug: "ekaenerji", marka: "EKA Enerji" },
  epdk: { birim: "istasyonun", yol: "sunucu", enCok: 1 },
}

/** İstasyonun anlık durumu hangi kaynaktan alınır: cihaz kimliği olan ağ, yoksa EPDK kaydı. */
export function durumAg(s: DIst) {
  const ag = s.cih
    ? Object.keys(DURUM_AG).find(k => {
        const m = DURUM_AG[k].marka
        return k !== "epdk" && (m ? s.brand === m : s.id.startsWith(k))
      })
    : undefined
  return ag ?? (s.eid ? "epdk" : null)
}

export type Ham = "bos" | "sarj" | "bilinmiyor" | { bos?: number; dolu?: number; ariza?: number }

type Sayac = { bos: number; dolu: number; ariza: number }
function say(n: Sayac, x: Ham | null) {
  if (x === "bos") n.bos++
  else if (x === "sarj") n.dolu++
  else if (x && typeof x === "object") {
    n.bos += x.bos || 0
    n.dolu += x.dolu || 0
    n.ariza += x.ariza || 0
  }
}

/** Cihaz durumlarından istasyonun durumu: bir müsait soket yeterli; yoksa dolu, o da yoksa arızalı. */
function durumOzet(vals: Ham[]): DurumDeger {
  const n = { bos: 0, dolu: 0, ariza: 0 }
  for (const x of vals) say(n, x)
  if (n.bos) return "bos"
  if (n.dolu) return "dolu"
  return n.ariza ? "ariza" : null
}

export const SAKLA_MS = 90_000
/** Ekranda açık duran bilgi, süresi dolmadan bu yaşta yeniden istenir. */
export const YENILE_MS = 70_000
/** EPDK toplu ucu olmazsa listenin ilk kaç istasyonu tek tek sorulur. */
const EPDK_TEK = 6
const EPDK_DAKIKA = 12
const EPDK_TOPLU = 40
const OCPI_SAKLA_MS = 60_000

const LD = new Map<string, { v: DurumDeger; t: number }>()
const BEK = new Set<string>()
const EPDK_T: number[] = []
const dinle = new Set<() => void>()
let surum = 0

function haberVer() {
  surum++
  for (const f of dinle) f()
}
function yaz(id: string, v: DurumDeger) {
  LD.set(id, { v, t: Date.now() })
  haberVer()
}

export function durumDinle(f: () => void) {
  dinle.add(f)
  return () => {
    dinle.delete(f)
  }
}

/** Her yeni durum bilgisinde artar (useSyncExternalStore için). */
export const durumSurumu = () => surum

function taze(id: string, simdi: number, enYas = SAKLA_MS) {
  const c = LD.get(id)
  return c && simdi - c.t < enYas ? c : null
}

/** Son bilinen durum; anlık durum yoksa ağın günlük listesindeki pasif bilgisi. */
export function durum(s: DIst): DurumDeger {
  return taze(s.id, Date.now())?.v || (s.pasif ? "ariza" : null)
}

const OCPI = new Map<string, { t: number; h: Map<string, Ham[]> }>()
const OCPI_DURUM: Record<string, Ham> = { AVAILABLE: "bos", CHARGING: "sarj", BLOCKED: "sarj" }

/** Sorulup yanıtı henüz gelmeyen var mı. */
export const durumBekleniyor = (l: DIst[]) => l.some(s => BEK.has(s.id))

type OcpiYer = { id?: unknown; evses?: { status?: string }[] }

/** Lokasyonun kaldırılmamış EVSE durumları. */
function evseDurumlari(x: OcpiYer): Ham[] {
  if (!Array.isArray(x.evses)) return []
  return x.evses.flatMap(e => (e && e.status !== "REMOVED" ? [OCPI_DURUM[e.status ?? ""] || "bilinmiyor"] : []))
}

function yerHaritasi(l: (OcpiYer | null)[]) {
  const harita = new Map<string, Ham[]>()
  for (const x of l) {
    const d = x && x.id != null ? evseDurumlari(x) : []
    if (x && d.length) harita.set(String(x.id), d)
  }
  return harita
}

/** electroop (OCPI 2.2) yanıtı "lokasyon kimliği → EVSE durumları"na indirgenir, ağ başına 60 sn saklanır. */
async function ocpiHarita(slug: string, signal: AbortSignal) {
  const h = OCPI.get(slug)
  if (h && Date.now() - h.t < OCPI_SAKLA_MS) return h.h
  const r = await fetch(`https://${slug}.mapcontentpartners.service.electroop.io/2.2/locations`, {
    signal,
    mode: "cors",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    headers: { accept: "application/json" },
  })
  if (!r.ok) throw new Error("HTTP " + r.status)
  const j = (await r.json()) as { data?: unknown } | null
  if (!j || !Array.isArray(j.data)) throw new Error("biçim")
  const harita = yerHaritasi(j.data as (OcpiYer | null)[])
  OCPI.set(slug, { t: Date.now(), h: harita })
  return harita
}

type Yanit = { ok?: boolean; cihazlar?: Record<string, Ham> } | null
const jsonAl = (u: string): Promise<Yanit> =>
  fetch(u, { signal: AbortSignal.timeout(10_000) }).then(r => (r.ok ? r.json() : null))
const kodla = (l: (string | number)[]) => l.map(x => encodeURIComponent(String(x))).join(",")
const cihazlari = (s: DIst) => s.cih || []

/** Grubun beklemesi biter; her istasyona f'nin sonucu (f yoksa "bilinmiyor") yazılır. */
function bitir(ss: DIst[], f: ((s: DIst) => DurumDeger) | null) {
  for (const s of ss) {
    BEK.delete(s.id)
    yaz(s.id, f ? f(s) : null)
  }
}

function tarayicidan(slug: string, ss: DIst[]) {
  ocpiHarita(slug, AbortSignal.timeout(6000))
    .then(h => bitir(ss, s => durumOzet(cihazlari(s).flatMap(id => h.get(String(id)) || []))))
    .catch(() => bitir(ss, null))
}

/** Bir listede ağ başına en çok istek; aşan istasyonlar sorulmamış kalır. */
const ISTEK_EN_COK = 8
type Parca = { ss: DIst[]; ids: Set<string | number> }

/** İstasyonlar istek başına en çok enCok cihazlık parçalara ayrılır; bir istasyonun cihazları bölünmez. */
function parcala(ss: DIst[], enCok: number) {
  const l: Parca[] = []
  for (const s of ss) {
    const p = l.at(-1)
    const birlikte = new Set([...(p?.ids ?? []), ...cihazlari(s)])
    if (p && birlikte.size <= enCok) {
      p.ss.push(s)
      p.ids = birlikte
    } else l.push({ ss: [s], ids: new Set(cihazlari(s)) })
  }
  return l
}

/** Parçalar sırayla sorulur: ilki sunucunun önbelleğini doldurur, kalanlar kaynağa gitmez. Hatada kalanlar sorulmaz. */
async function sirayla(ag: string, enCok: number, l: Parca[]): Promise<void> {
  const p = l.shift()
  if (!p) return
  const c = await cihazDurumlari(ag, [...p.ids].slice(0, enCok))
  if (!c)
    return bitir(
      [p, ...l].flatMap(x => x.ss),
      null,
    )
  bitir(p.ss, s => durumOzet(cihazlari(s).flatMap(id => c[id] ?? [])))
  return sirayla(ag, enCok, l)
}
function sunucudan(ag: string, enCok: number, ss: DIst[]) {
  const l = parcala(ss, enCok)
  for (const s of l.splice(ISTEK_EN_COK).flatMap(p => p.ss)) BEK.delete(s.id)
  void sirayla(ag, enCok, l)
}
const cihazDurumlari = (ag: string, ids: (string | number)[]) =>
  jsonAl(`/api/durum/${ag}?c=` + kodla(ids)).then(
    j => (j?.ok ? j.cihazlar || {} : null),
    () => null,
  )

/** EPDK tek tek: listenin ilk 6'sı, son bir dakikada 12 istek olmadıkça. Sorulmayan "bilinmiyor" yazılır: hemen yinelenmez. */
function epdkTekTek(ss: DIst[]) {
  for (const s of ss) BEK.delete(s.id)
  const t = Date.now()
  while (EPDK_T.length && t - EPDK_T[0] > 60_000) EPDK_T.shift()
  const n = Math.min(EPDK_TEK, EPDK_DAKIKA - EPDK_T.length)
  bitir(ss.slice(n), null)
  for (const s of ss.slice(0, n)) {
    EPDK_T.push(t)
    BEK.add(s.id)
    jsonAl(`/api/durum/epdk?c=${encodeURIComponent(s.eid ?? "")}`)
      .then(j => bitir([s], () => (j?.ok ? durumOzet(Object.values(j.cihazlar || {})) : null)))
      .catch(() => bitir([s], null))
  }
}

/** EPDK: önce toplu uç (40 istasyona kadar tek istek), olmazsa tek tek. */
function epdkden(ss: DIst[]) {
  jsonAl(`/api/durum/epdkt?c=` + kodla([...new Set(ss.map(s => s.eid ?? ""))]))
    .then(j => {
      const c = j?.ok ? j.cihazlar || {} : null
      if (c) bitir(ss, s => durumOzet(s.eid && c[s.eid] ? [c[s.eid]] : []))
      else epdkTekTek(ss)
    })
    .catch(() => epdkTekTek(ss))
}

/** Sorulacak istasyonlar ağa göre; tazesi olan ve beklenen atlanır, EPDK'den en çok 40. */
function grupla(items: DIst[], enYas: number) {
  const simdi = Date.now()
  const gruplar = new Map<string, DIst[]>()
  let epdk = 0
  for (const s of items) {
    const ag = taze(s.id, simdi, enYas) || BEK.has(s.id) ? null : durumAg(s)
    if (!ag || (ag === "epdk" && ++epdk > EPDK_TOPLU)) continue
    const l = gruplar.get(ag)
    if (l) l.push(s)
    else gruplar.set(ag, [s])
  }
  return gruplar
}

/** Listedeki istasyonların anlık durumunu ister; gelince dinleyenlere haber verilir. */
export function durumIste(items: DIst[], enYas = SAKLA_MS) {
  for (const [ag, ss] of grupla(items, enYas)) {
    for (const s of ss) BEK.add(s.id)
    const a = DURUM_AG[ag]
    if (a.yol === "tarayici") tarayicidan(a.slug, ss)
    else if (ag === "epdk") epdkden(ss)
    else sunucudan(ag, a.enCok || 20, ss)
  }
}

/** Bütün listesi tarayıcıya inen ağ (100 KB'tan büyük); kendiliğinden yenilenmez. */
export const listesiIniyor = (ag: string | null) => !!ag && DURUM_AG[ag].yol === "tarayici"

/** Ekranda açık duran istasyonlar: eskimek üzere olan yeniden istenir, yenilenemeyip süresi dolan ekrandan kalkar. */
export function durumYenile(items: DIst[]) {
  durumIste(
    items.filter(s => !listesiIniyor(durumAg(s))),
    YENILE_MS,
  )
  const simdi = Date.now()
  if (items.some(s => LD.has(s.id) && !taze(s.id, simdi))) haberVer()
}

export const DURUM_YAZI: Record<string, string> = {
  dolu: "Şu an tüm soketler dolu",
  ariza: "Şu an arızalı ya da bakımda görünüyor",
  bos: "Şu an müsait soket var",
}

export type Detay = { cihazlar: Record<string, Ham> } | null

/** Tarayıcıdan: 6 sn zaman aşımı ve iptal tek denetleyicide (AbortSignal.any eski Safari'de yok). */
async function tarayiciDetay(s: DIst, slug: string, signal: AbortSignal): Promise<Detay> {
  const ac = new AbortController()
  const t = setTimeout(() => ac.abort(), 6000)
  signal.addEventListener("abort", () => ac.abort(), { once: true })
  const h = await ocpiHarita(slug, ac.signal).finally(() => clearTimeout(t))
  const l = cihazlari(s).flatMap(id => h.get(String(id)) || [])
  return { cihazlar: Object.fromEntries(l.map((v, i) => [String(i), v])) }
}

async function sunucuDetay(s: DIst, ag: string, signal: AbortSignal): Promise<Detay> {
  const ids = ag === "epdk" ? [s.eid ?? ""] : cihazlari(s)
  const r = await fetch(`/api/durum/${ag}?c=` + kodla(ids.slice(0, DURUM_AG[ag].enCok || 20)), { signal })
  const j = (r.ok ? await r.json() : null) as Yanit
  return j?.ok && j.cihazlar ? { cihazlar: j.cihazlar } : null
}

/** İstasyon detayı için tek istek: {cihazlar} ya da null; listedeki durum da güncellenir. İptalde null. */
export async function durumDetay(s: DIst, signal: AbortSignal): Promise<Detay> {
  const ag = durumAg(s)
  if (!ag) return null
  const a = DURUM_AG[ag]
  const d = await (a.yol === "tarayici" ? tarayiciDetay(s, a.slug, signal) : sunucuDetay(s, ag, signal)).catch(
    () => null,
  )
  if (d && !signal.aborted) yaz(s.id, durumOzet(Object.values(d.cihazlar)))
  return d
}
