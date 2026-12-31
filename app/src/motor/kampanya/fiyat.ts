// Ağ tarifeleri (tarifeler.json) ve istasyonun kWh fiyatı.
import { tarKey } from "@/lib/metin"
import type { SaatliFiyat } from "../istasyon"
import { dakikaIst } from "./kural"
import type { Akim, AkimTarifesi, Fiyat, KIst, Tarife } from "./tipler"

export type TarifeBul = (ag: string) => Tarife | null

/** Ağ adına (ya da tarifedeki farklı yazımlara) göre tarife arayan işlev. */
export function tarifeDizini(tarifeler: Record<string, Tarife>): TarifeBul {
  const dizin = new Map<string, Tarife>()
  for (const [ad, t] of Object.entries(tarifeler)) for (const a of [ad, ...(t.adlar || [])]) dizin.set(tarKey(a), t)
  return ag => (ag ? tarifeler[ag] || dizin.get(tarKey(ag)) || null : null)
}

/**
 * Ağın tek adı: tarifedeki farklı yazımlar ("En Yakıt", "MİGGO") tarifedeki ada, kaydı olmayan ağ kendi adına gider.
 * Kampanya, harita ve profil aynı ağı farklı yazabildiğinden adlar bununla karşılaştırılır.
 */
export function agAdlari(tarifeler: Record<string, Tarife>) {
  const dizin = new Map<string, string>()
  for (const [ad, t] of Object.entries(tarifeler)) for (const a of [ad, ...(t.adlar || [])]) dizin.set(tarKey(a), ad)
  return (ad: string) => dizin.get(tarKey(ad)) ?? ad
}

const dakika = (t: string) => {
  const [s, d] = t.split(":").map(Number)
  return s * 60 + d
}
/** Şu an geçerli saat aralığı; aralık gece yarısını aşabilir. Hiçbiri tutmazsa ilki. */
function simdikiAralik(l: SaatliFiyat[]) {
  const m = dakikaIst()
  const icinde = (z: SaatliFiyat) => {
    const a = dakika(z.bas)
    const b = dakika(z.bit)
    return a <= b ? m >= a && m < b : m >= a || m < b
  }
  return l.find(icinde) || l[0]
}

type Nesne = Exclude<AkimTarifesi, number | null | undefined>

/** İstasyona özel saatli fiyat varsa ağın tarifesinin yerine geçer. */
function istasyonaGore(p: AkimTarifesi | undefined, k: Akim, st?: KIst): AkimTarifesi | undefined {
  const ozel = st?.ts?.[k]
  if (!ozel?.length) return p
  return {
    ...(typeof p === "object" ? p : {}),
    saatli: ozel,
    saatli_liste: null,
  }
}

/** Saatli tarife bu istasyonda geçerli mi: listeye bağlıysa istasyon o listede olmalı. */
const saatliGecerli = (p: Nesne, st?: KIst) =>
  !!p.saatli?.length && (!p.saatli_liste || !!st?.tz?.includes(p.saatli_liste))

/** Saatli tarifede şu anki aralığın fiyatı. */
function saatliFiyat(saatli: SaatliFiyat[], k: Akim): Fiyat {
  const cur = simdikiAralik(saatli)
  return { v: cur.v, max: cur.v, min: cur.v, kind: k, range: false, tou: saatli, touNow: cur }
}

/** Sabit fiyat ya da min–max aralığı; aralıkta gösterilen fiyat üst değerdir. */
function aralikFiyati(p: number | Nesne, k: Akim): Fiyat | null {
  const min = typeof p === "number" ? p : p.min
  const max = typeof p === "number" ? p : (p.max ?? p.min)
  return typeof min === "number" && typeof max === "number" ? { v: max, max, min, kind: k, range: max > min } : null
}

function akimFiyati(x: Tarife, k: Akim, st?: KIst): Fiyat | null {
  const p = istasyonaGore(x[k], k, st)
  if (p === null || p === undefined) return null
  if (typeof p === "object" && p.saatli && saatliGecerli(p, st)) return saatliFiyat(p.saatli, k)
  return aralikFiyati(p, k)
}

/** Ağın liste fiyatı; akım türü verilmezse pahalı olanı (aralıkta üst değer gösterilir). */
export function priceFor(tarifeBul: TarifeBul, ag: string, mode: Akim | null, st?: KIst): Fiyat | null {
  const x = tarifeBul(ag)
  if (!x) return null
  if (mode) return akimFiyati(x, mode, st)
  const a = akimFiyati(x, "ac", st)
  const d = akimFiyati(x, "dc", st)
  if (a && d) return d.v >= a.v ? d : a
  return a || d
}

/** İstasyonun kendi fiyatı hangi akımda: önce AC. */
function kendiAkimi(own: KIst["pr"]): Akim | null {
  if (own?.ac != null) return "ac"
  return own?.dc != null ? "dc" : null
}

/** İstasyonun kendi (ağın resmi haritasındaki) fiyatı varsa o, yoksa ağın liste fiyatı. */
export function stationPrice(tarifeBul: TarifeBul, s: KIst, mode: Akim | null): Fiyat | null {
  const own = s.pr
  const k = mode ?? kendiAkimi(own)
  const v = k ? own?.[k] : undefined
  if (k && typeof v === "number") return { v, max: v, kind: k, own: true }
  return priceFor(tarifeBul, s.brand, mode, s)
}
