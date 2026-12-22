// Hesap: giriş ve profil seçimlerinin cihazlar arası eşitlenmesi (worker → /api/hesap).
// Son değiştiren kazanır: her cihaz son değişiklik zamanını ("wk.ptar") tutar, sunucudaki kayıt daha yeniyse o alınır.
import { useSyncExternalStore } from "react"
import type { Profil } from "@/motor/kampanya"
import { jsonOku, jsonYaz, oku, yaz } from "@/lib/depo"
import { profilVeri } from "./kayit"

export type Hesap = {
  /** Google istemci kimliği; boşsa giriş sunulmaz. */
  id: string
  /** E-posta koduyla giriş açık mı. */
  posta: boolean
  jeton: string
  eposta: string
  /** Google'daki ad ve profil resmi; yalnızca bu cihazda tutulur. */
  ad: string
  foto: string
  /** Kişinin eklediği fotoğraf (data: adresi); hesapta saklanır. */
  resim: string
  /** Kampanya e-postasına izin. */
  izin: boolean
  /** Bu cihazdaki profilin son değişiklik zamanı (ms). */
  t: number
  /** Eşitleme başarısızsa kullanıcıya gösterilen uyarı. */
  durum: string
}

const OTURUM = "wk.oturum"
const ZAMAN = "wk.ptar"
const KISI = "wk.kisi"
const GECIKME_MS = 1500

let hs: Hesap = {
  id: "",
  posta: false,
  jeton: oku(OTURUM) || "",
  eposta: "",
  ad: "",
  foto: "",
  resim: "",
  izin: false,
  t: Number(oku(ZAMAN) || 0),
  durum: "",
  ...(jsonOku(KISI) as { ad: string; foto: string } | null),
}
const dinleyen = new Set<() => void>()

/** Hesap durumunu değiştirir, jeton ve zamanı saklar, dinleyenleri uyarır. */
export function hesapGuncelle(d: Partial<Hesap>) {
  hs = { ...hs, ...d }
  if (d.jeton !== undefined) yaz(OTURUM, d.jeton)
  if (d.t !== undefined) yaz(ZAMAN, String(d.t))
  if (d.resim !== undefined) jsonYaz(KISI, { ad: hs.ad, foto: hs.foto, resim: hs.resim })
  for (const f of dinleyen) f()
}
export const hesap = () => hs
const abone = (f: () => void) => {
  dinleyen.add(f)
  return () => {
    dinleyen.delete(f)
  }
}
export const useHesap = () => useSyncExternalStore(abone, hesap)

/** /api/hesap isteği; oturum düşerse çıkış yapılır, başarısızsa hata fırlatır. */
export async function hsIstek(yol: string, govde?: unknown) {
  const r = await fetch("/api/hesap" + yol, {
    method: govde ? "POST" : "GET",
    body: govde ? JSON.stringify(govde) : undefined,
    headers: {
      "content-type": "application/json",
      ...(hs.jeton ? { authorization: "Bearer " + hs.jeton } : {}),
    },
  })
  const j = await r.json().catch(() => ({}))
  if (r.status === 401 && yol !== "/giris") hsBitir()
  if (!r.ok || !j.ok) throw new Error(j.hata || String(r.status))
  return j
}

export const hsBitir = () =>
  hesapGuncelle({ jeton: "", eposta: "", ad: "", foto: "", resim: "", izin: false, durum: "" })

let zamanlayici: ReturnType<typeof setTimeout> | undefined
/** Profili kısa bir gecikmeyle hesaba gönderir (art arda değişikliklerde yalnızca sonuncusu). */
export function hsGonder(P: Profil) {
  clearTimeout(zamanlayici)
  if (!hs.jeton) return
  zamanlayici = setTimeout(() => {
    hsIstek("/profil", { profil: profilVeri(P), guncel: hs.t })
      .then(() => hesapGuncelle({ durum: "" }))
      .catch(() => {
        if (hs.jeton) hesapGuncelle({ durum: "Kaydedilemedi; bağlantı gelince yeniden denenecek." })
      })
  }, GECIKME_MS)
}

type Yanit = { eposta?: string; resim?: string; izin?: boolean; profil?: unknown; guncel?: number }
/** Hesap bilgisini alır; hesaptaki profil bu cihazdakinden yeniyse onu döndürür (çağıran uygular). */
export function hsUygun(j: Yanit) {
  const guncel = j.guncel || 0
  const yeni = !!j.profil && guncel > hs.t
  hesapGuncelle({ eposta: j.eposta || "", resim: j.resim || "", izin: !!j.izin, ...(yeni ? { t: guncel } : {}) })
  return yeni ? j.profil : null
}

/** Bu cihazdaki profil şimdi değişti. */
export const hsDegisti = () => hesapGuncelle({ t: Date.now() })

/** Sunucudan açık olan giriş yollarını alır. */
export async function hesapAyari() {
  try {
    const j = await (await fetch("/api/hesap/ayar")).json()
    hesapGuncelle({ id: j.google || "", posta: !!j.eposta })
  } catch {
    /* Giriş sunulmaz; sayfa hesapsız çalışır. */
  }
}
