// Profilim → Araçlarım: araclar.json kayıtları ve profile yazılan araç kopyası.
import { ARACLAR } from "@/motor/kampanya"
import type { ProfilArac } from "@/motor/kampanya"
import { kisaOndalik } from "@/lib/bicim"

/** Profilde en çok kaç araç tutulur. */
export const ARAC_EN_COK = 6

/** araclar.json'daki bir sürüm. */
export type AracKayit = {
  id: string
  marka: string
  model: string
  surum?: string
  kwh: number
  wh: number
  ac?: number
  dc?: number
  /** Kaynak: "resmi", "oed" (OpenEV Data) ya da "db" (dolubatarya.com). */
  k: string
  u?: string
  /** Hızlı şarj süresi (dk) ve aralığı (ör. "10-80"). */
  dk?: number
  dka?: string
  brut?: boolean
  menzil: number
  yil: [number, number]
  dongu?: string
}

let liste: Promise<{ araclar: AracKayit[] }> | null = null
/** Araç listesini bir kez indirir; hata olursa sonraki çağrı yeniden dener. */
export const aracVeri = (): Promise<{ araclar: AracKayit[] }> =>
  (liste ??= fetch("/araclar.json")
    .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .catch((e: unknown) => {
      liste = null
      throw e
    }))

/** Profile yazılan kopya: rota planlamanın kullandığı değerler. */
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

const MARKA_ES: Record<string, string> = { "MG Motor": "MG", Škoda: "Skoda" }
/** araclar.json markasını kampanya eşleşmesindeki markaya çevirir; listede yoksa "Diğer". */
export const aracMarka = (m: string) => {
  const x = MARKA_ES[m] || m
  return ARACLAR.includes(x) ? x : "Diğer"
}
/** Takma adı ya da "Marka Model". */
export const aracAd = (a: ProfilArac) => a.ad || `${a.marka} ${a.model}`

const yilYaz = (y: [number, number]) => (y[0] === y[1] ? `${y[0]}` : `${y[0]}–${y[1]}`)
/** Sürüm seçeneğinin yazısı: "Long Range · 75 kWh · 520 km · 2024–2026". */
export const surumYazisi = (x: AracKayit) =>
  `${x.surum || "Standart"} · ${kisaOndalik(x.kwh)} kWh · ${x.menzil} km · ${yilYaz(x.yil)}`
