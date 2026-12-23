// Asistanın sunucu ucu (/api/asistan): cümle gider, alanlara ayrılmış istek gelir. Konum ve profil gönderilmez.
import { useEffect, useState } from "react"
import { oku, yaz } from "@/lib/depo"

/** Cümleden anlaşılanlar (worker/asistan.js → istegiTemizle). */
export type AsistanIstegi = {
  tur: "rota" | "yolustu" | "belirsiz"
  baslangic: string | null
  varis: string | null
  /** Şu anki ve varışta istenen şarj, %. */
  sarj: number | null
  varisSarj: number | null
  /** Şarj etmeden gidebileceğini söylediği yol. */
  menzilKm: number | null
  birDurakta: string[]
  herDurakta: string[]
  tercih: "ucuz" | "hizli" | null
  /** Karşılanamayan istekler, kişinin sözcükleriyle. */
  yapilamayan: string[]
}

const UC = "/api/asistan"
const SURE_MS = 15_000
const HATALAR: Record<string, string> = {
  sinir: "Çok sık sordun. Bir dakika sonra tekrar dene.",
  gunluk: "Asistan bugünlük sınırına ulaştı. Aramayı ve Rota planla'yı kullanabilirsin.",
  kapali: "Asistan şu an kapalı.",
}
const ULASILAMADI = "Asistana ulaşılamadı. Bağlantını kontrol edip tekrar dene."

type Yanit = { ok?: boolean; hata?: string; istek?: AsistanIstegi } | null

/** Cümlenin isteği ya da kullanıcıya gösterilecek hata. */
export async function asistanSor(metin: string): Promise<AsistanIstegi | string> {
  const j = (await fetch(UC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ metin }),
    signal: AbortSignal.timeout(SURE_MS),
  })
    .then(r => r.json())
    .catch(() => null)) as Yanit
  return j?.istek ?? HATALAR[j?.hata ?? ""] ?? ULASILAMADI
}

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
