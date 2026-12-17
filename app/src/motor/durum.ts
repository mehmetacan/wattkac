// Anlık durum: istasyonun soketleri şu an müsait / dolu / arızalı mı? Ana sitedeki (site/index.html → DURUM_AG, listeDurumIste,
// ocpiHarita, durumOzet) kuralların karşılığı; harita sayfası taşınınca o da bunu kullanır.
//  · Sunucu üzerinden (/api/durum/<ağ>): ağın kendi sistemi (BIG Station, Acropol, Solinved, Ovolt, ASTOR) ve EPDK (Şarj@TR).
//  · Tarayıcıdan (electroop OCPI 2.2, giriş yok; electroop onayı 14 Kasım 2026): Otopriz, Neva, EPSIS, Lumicle, Ecojet, EKA.
// Sonuç istasyon başına 90 sn saklanır. EPDK'ya tek tek istek dakikada en çok 12 (api.wattkac.com sınırı dakikada 60).

export type DurumDeger = "bos" | "dolu" | "ariza" | null
export type DIst = {
  id: string
  brand: string
  pasif: boolean
  cih: (string | number)[] | null
  eid: string | null
}

type Ag = {
  birim: string
  yol?: "tarayici" | "sunucu"
  slug?: string
  marka?: string
  enCok?: number
  kaynak?: string
  dolu?: string
}
export const DURUM_AG: Record<string, Ag> = {
  bigstation: {
    birim: "cihazın",
    kaynak: "Anlık durum BIG Station sisteminden, üçüncü taraf bir hizmet aracılığıyla",
  },
  acropol: {
    birim: "soketin",
    kaynak: "Anlık durum Acropol Şarj'ın kendi haritasından",
  },
  solinved: { birim: "soketin", kaynak: "Anlık durum ağın kendi haritasından" },
  // Ovolt istasyon başına müsait/toplam soket sayısı verir; müsait olmayan soket şarjda ya da hizmet dışı olabilir
  ovolt: {
    birim: "istasyonun",
    kaynak: "Anlık durum Ovolt'un kendi haritasından (ovolt.com.tr)",
    dolu: "müsait değil",
  },
  astor: {
    birim: "soketin",
    kaynak: "Anlık durum Astor Şarj'ın kendi sisteminden",
    enCok: 40,
  },
  otopriz: { birim: "ünitenin", yol: "tarayici", slug: "otopriz" },
  neva: { birim: "ünitenin", yol: "tarayici", slug: "nevasarj" },
  epsis: { birim: "ünitenin", yol: "tarayici", slug: "epsis" },
  lumicle: { birim: "ünitenin", yol: "tarayici", slug: "lumicle" },
  ecojet: { birim: "ünitenin", yol: "tarayici", slug: "ecojet" },
  eka: {
    birim: "ünitenin",
    yol: "tarayici",
    slug: "ekaenerji",
    marka: "EKA Enerji",
  },
  epdk: { birim: "istasyonun", yol: "sunucu", enCok: 1 },
}
export const durumAg = (s: DIst) => {
  if (s.cih) {
    const k = Object.keys(DURUM_AG).find(
      k => k !== "epdk" && (DURUM_AG[k].marka ? s.brand === DURUM_AG[k].marka : s.id.startsWith(k)),
    )
    if (k) return k
  }
  return s.eid ? "epdk" : null
}

export type Ham = "bos" | "sarj" | "bilinmiyor" | { bos?: number; dolu?: number; ariza?: number }
export function durumOzet(vals: Ham[]): DurumDeger {
  let b = 0,
    d = 0,
    a = 0
  for (const x of vals) {
    if (x === "bos") b++
    else if (x === "sarj") d++
    else if (x && typeof x === "object") {
      b += x.bos || 0
      d += x.dolu || 0
      a += x.ariza || 0
    }
  }
  return b ? "bos" : d ? "dolu" : a ? "ariza" : null
}

const LD_SN = 90,
  LD_EPDK = 6
const LD = new Map<string, { v: DurumDeger; t: number }>(),
  BEK = new Set<string>(),
  EPDK_T: number[] = []
const dinle = new Set<() => void>()
let surum = 0
const yaz = (id: string, v: DurumDeger) => {
  LD.set(id, { v, t: Date.now() })
  surum++
  dinle.forEach(f => f())
}
export const durumDinle = (f: () => void) => {
  dinle.add(f)
  return () => {
    dinle.delete(f)
  }
}
/** Her yeni durum bilgisinde artar (useSyncExternalStore için). */
export const durumSurumu = () => surum
// Son bilinen durum; anlık durum yoksa ağın günlük listesindeki pasif bilgisi
export function durum(s: DIst): DurumDeger {
  const c = LD.get(s.id)
  return (c && Date.now() - c.t < LD_SN * 1000 && c.v) || (s.pasif ? "ariza" : null)
}

// electroop (OCPI 2.2): yanıt hemen "lokasyon kimliği → EVSE durumları"na indirgenir, ağ başına 60 sn bellekte kalır
const OCPI = new Map<string, { t: number; h: Map<string, Ham[]> }>()
const OCPI_DURUM: Record<string, Ham> = {
  AVAILABLE: "bos",
  CHARGING: "sarj",
  BLOCKED: "sarj",
}
async function ocpiHarita(slug: string, signal: AbortSignal) {
  const h = OCPI.get(slug)
  if (h && Date.now() - h.t < 60e3) return h.h
  const r = await fetch(`https://${slug}.mapcontentpartners.service.electroop.io/2.2/locations`, {
    signal,
    mode: "cors",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    headers: { accept: "application/json" },
  })
  if (!r.ok) throw new Error("HTTP " + r.status)
  const j = await r.json()
  if (!j || !Array.isArray(j.data)) throw new Error("biçim")
  const harita = new Map<string, Ham[]>()
  for (const x of j.data) {
    if (!x || typeof x !== "object" || x.id == null || !Array.isArray(x.evses)) continue
    const d = x.evses
      .filter((e: { status?: string }) => e && e.status !== "REMOVED")
      .map((e: { status: string }) => OCPI_DURUM[e.status] || "bilinmiyor")
    if (d.length) harita.set(String(x.id), d)
  }
  OCPI.set(slug, { t: Date.now(), h: harita })
  return harita
}
const jsonAl = (u: string) => fetch(u, { signal: AbortSignal.timeout(10000) }).then(r => (r.ok ? r.json() : null))

// Listedeki istasyonların anlık durumunu iste (önbellekte tazesi olan ve beklenen atlanır); gelince dinleyenlere haber verilir
export function durumIste(items: DIst[]) {
  const simdi = Date.now(),
    gruplar: Record<string, DIst[]> = {}
  let epdk = 0
  for (const s of items) {
    const c = LD.get(s.id)
    if ((c && simdi - c.t < LD_SN * 1000) || BEK.has(s.id)) continue
    const ag = durumAg(s)
    if (!ag || (ag === "epdk" && ++epdk > 40)) continue
    ;(gruplar[ag] ||= []).push(s)
  }
  for (const [ag, ss] of Object.entries(gruplar)) {
    ss.forEach(s => BEK.add(s.id))
    const a = DURUM_AG[ag],
      bitir = (f: ((s: DIst) => DurumDeger) | null) =>
        ss.forEach(s => {
          BEK.delete(s.id)
          yaz(s.id, f ? f(s) : null)
        })
    if (a.yol === "tarayici") {
      ocpiHarita(a.slug!, AbortSignal.timeout(6000))
        .then(h => bitir(s => durumOzet((s.cih || []).flatMap(id => h.get(String(id)) || []))))
        .catch(() => bitir(null))
    } else if (ag === "epdk") {
      // Önce toplu uç (40 istasyona kadar tek istek); olmazsa istasyon başına, listenin ilk 6'sı, dakikada en çok 12 istek
      jsonAl(`/api/durum/epdkt?c=` + ss.map(s => encodeURIComponent(s.eid!)).join(","))
        .then(j => {
          if (!j || !j.ok) throw 0
          bitir(s => durumOzet([j.cihazlar[s.eid!]].filter(Boolean)))
        })
        .catch(() => {
          ss.forEach(s => BEK.delete(s.id))
          const t = Date.now()
          while (EPDK_T.length && t - EPDK_T[0] > 60000) EPDK_T.shift()
          for (const s of ss.slice(0, LD_EPDK)) {
            if (EPDK_T.length >= 12) break
            EPDK_T.push(t)
            BEK.add(s.id)
            jsonAl(`/api/durum/epdk?c=${encodeURIComponent(s.eid!)}`)
              .then(j => {
                BEK.delete(s.id)
                yaz(s.id, j && j.ok ? durumOzet(Object.values(j.cihazlar || {})) : null)
              })
              .catch(() => {
                BEK.delete(s.id)
                yaz(s.id, null)
              })
          }
        })
    } else {
      const ids = [...new Set(ss.flatMap(s => s.cih || []))].slice(0, a.enCok || 20)
      jsonAl(`/api/durum/${ag}?c=` + ids.map(x => encodeURIComponent(String(x))).join(","))
        .then(j => bitir(j && j.ok ? s => durumOzet((s.cih || []).map(id => j.cihazlar[id]).filter(Boolean)) : null))
        .catch(() => bitir(null))
    }
  }
}

export const DURUM_YAZI: Record<string, string> = {
  dolu: "Şu an tüm soketler dolu",
  ariza: "Şu an arızalı ya da bakımda görünüyor",
  bos: "Şu an müsait soket var",
}

/* İstasyon detayı: BİR istek (yoklama yok). Sonuç {cihazlar} ya da null (alınamadı); listedeki durum da güncellenir.
   Tarayıcı yolunda 6 sn zaman aşımı; iptal edilirse (detay kapandı) null. */
export type Detay = { cihazlar: Record<string, Ham> } | null
export async function durumDetay(s: DIst, signal: AbortSignal): Promise<Detay> {
  const ag = durumAg(s)
  if (!ag) return null
  const a = DURUM_AG[ag]
  let d: Detay = null
  try {
    if (a.yol === "tarayici") {
      // AbortSignal.any eski Safari'de yok: zaman aşımı ve iptal tek denetleyicide
      const ac = new AbortController(),
        t = setTimeout(() => ac.abort(), 6000)
      signal.addEventListener("abort", () => ac.abort(), { once: true })
      const h = await ocpiHarita(a.slug!, ac.signal).finally(() => clearTimeout(t)),
        l: Ham[] = []
      for (const id of s.cih || []) for (const v of h.get(String(id)) || []) l.push(v)
      d = { cihazlar: Object.fromEntries(l.map((v, i) => [String(i), v])) }
    } else {
      const r = await fetch(
        `/api/durum/${ag}?c=` +
          (ag === "epdk" ? [s.eid!] : (s.cih || []).map(String))
            .slice(0, a.enCok || 20)
            .map(encodeURIComponent)
            .join(","),
        { signal },
      )
      const j = r.ok ? await r.json() : null
      d = j && j.ok && j.cihazlar ? { cihazlar: j.cihazlar } : null
    }
  } catch {
    d = null
  }
  if (d && !signal.aborted) yaz(s.id, durumOzet(Object.values(d.cihazlar)))
  return d
}
