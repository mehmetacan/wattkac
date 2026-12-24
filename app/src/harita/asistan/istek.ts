// Asistanın sunucu ucu (/api/asistan): cümle gider, alanlara ayrılmış istek gelir. Konum ve profil gönderilmez.
import { useEffect, useState } from "react"
import { oku, yaz } from "@/lib/depo"

/** Cümleden anlaşılanlar (worker/asistan/sema.js → komutTemizle); null ya da boş: söylenmedi. */
export type Komut = {
  niyet: string
  baslangic: string | null
  varis: string | null
  /** Çevresinde istasyon aranan yer. */
  yer: string | null
  /** Şu anki, doldurulacak ve varışta istenen şarj, %. */
  sarj: number | null
  hedefSarj: number | null
  varisSarj: number | null
  /** Şarj etmeden gidebileceğini söylediği yol. */
  menzilKm: number | null
  kwh: number | null
  akim: string[] | null
  guc: { enAz: number | null; enCok: number | null; dahil: boolean } | null
  /** Yalnızca istenen, istenmeyen ve olursa iyi olan ağlar; agEkle: seçililere eklenir. */
  ag: string[]
  agHaric: string[]
  agTercih: string[]
  agEkle: boolean
  musait: boolean
  yakinKm: number | null
  sapmaKm: number | null
  sapmaDk: number | null
  cevre: string[]
  birDurakta: string[]
  herDurakta: string[]
  banka: string[]
  kampanya: boolean
  sira: "yakin" | "ucuz" | "pahali" | "guc" | "kamp" | null
  tercih: "ucuz" | "hizli" | null
  /** "ikinciyi" → 2. */
  siraNo: number | null
  /** git: Google Haritalar açılsın; tek: liste değil, en uygun tek istasyon. */
  git: boolean
  tek: boolean
  /** Karşılanamayan istekler, kişinin sözcükleriyle. */
  yapilamayan: string[]
}

const UC = "/api/asistan"
const SURE_MS = 15_000
export const ULASILAMADI = "Asistana ulaşılamadı. Bağlantını kontrol edip tekrar dene."

/** ileti: gösterilecek ileti; soru: eksik bilgi sorusu (yanıtı aynı cümleye eklenir); yazi: hazır yanıt; olcut: neye göre arandığı. */
type Cozum = { komut?: Komut; ileti?: string; soru?: string; yazi?: string; olcut?: string }

/** Cümlenin komutu ya da neden çalıştırılamayacağı. yol: haritada yol üstü açık ("sadece hızlılar" ona uygulanır). */
export const asistanSor = (metin: string, yol: boolean): Promise<Cozum> =>
  fetch(UC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ metin, s: 2, yol }),
    signal: AbortSignal.timeout(SURE_MS),
  })
    .then(r => r.json())
    .catch(() => ({}))

const ANAHTAR = "wk.asistan"
/** Asistan sunucuda açık mı; açıksa oturumda bir kez sorulur. Kapalıysa ya da öğrenilemezse düğmesi çizilmez. */
export function useAsistanAcik() {
  const [acik, setAcik] = useState(() => oku(ANAHTAR, "session") === "1")
  useEffect(() => {
    if (oku(ANAHTAR, "session") === "1") return
    void fetch(UC)
      .then(r => (r.ok ? r.json() : null))
      .then((j: { acik?: boolean } | null) => {
        if (!j) return
        yaz(ANAHTAR, j.acik ? "1" : "0", "session")
        setAcik(!!j.acik)
      })
      .catch(() => undefined)
  }, [])
  return acik
}
