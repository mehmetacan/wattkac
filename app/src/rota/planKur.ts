// Planı kuran işlemler: "Planla", güzergâh seçimi ve yolda yeniden planlama ("Yoldayım").
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react"
import { KOSULSUZ, rotaIstegiOku, rotaIstegiSil } from "@/lib/rotaIstegi"
import { guzergahYol, ilerle, profil, yolAl, type Ayar, type Yol } from "@/motor/plan"
import type { Arac, Veri, Yer } from "@/motor/veri"
import { konumAl } from "./konum"
import type { KosulOz } from "./Kosullar"
import type { Guzergah } from "./RotaFormu"

/** Noktalardan yol ve yükseklik profili; alınamazsa kullanıcıya gösterilecek hata. */
async function yolHazirla(nok: Yer[], veri: Veri): Promise<Yol | string> {
  const y0 = await yolAl(nok, veri.st)
  if (!y0) return "Rota alınamadı. Bağlantını kontrol edip yeniden dene."
  return { ...y0, pr: await profil(y0) }
}

const eksikYazisi = (b: Yer | null, arac: Arac | null) => {
  if (!b) return "Nereye gideceğini seç."
  return arac ? "" : "Aracını seç."
}

type Kurucu = {
  veri: Veri | null
  arac: Arac | null
  g: Guzergah
  yolKoy: (y: Yol) => void
  ac: () => void
}

/** "Planla": başlangıç boşsa konum alınır, yol kurulur ve plan ekranı açılır. */
export function usePlanla({ veri, arac, g, yolKoy, ac }: Kurucu) {
  const [mesaj, setMesaj] = useState("")
  const [yuk, setYuk] = useState(false)
  const kur = async (b: Yer, v: Veri) => {
    const bas = g.a ?? (await konumAl())
    if (typeof bas === "string") return bas
    const y = await yolHazirla([{ ad: "Konumum", ...bas }, ...g.ara.l.flatMap(o => o.y ?? []), b], v)
    if (typeof y === "string") return y
    yolKoy(y)
    ac()
    return ""
  }
  const calis = async () => {
    if (!veri) return
    const eksik = eksikYazisi(g.b, arac)
    setMesaj(eksik)
    if (eksik || !g.b) return
    setYuk(true)
    setMesaj(await kur(g.b, veri).finally(() => setYuk(false)))
  }
  // Asistandan gelindiyse plan kendiliğinden kurulur (bir kez)
  const otomatik = useRef(rotaIstegiOku() !== null)
  const basla = useEffectEvent(calis)
  useEffect(() => {
    rotaIstegiSil()
    if (!veri || !otomatik.current) return
    // Araç kayıtlı değilse istenir; seçilince plan yine kendiliğinden kurulur
    otomatik.current = !arac
    void basla()
  }, [veri, arac])
  const planla = (e: React.FormEvent) => {
    e.preventDefault()
    void calis()
  }
  return { mesaj, yuk, planla }
}

/** Haritada başka güzergâh seçilince plan o yolla yeniden kurulur (yükseklik profili alınana kadar eski plan kalır). */
export function useGuzergahSec(veri: Veri | null, yol: Yol | null, yolKoy: (y: Yol) => void) {
  const bek = useRef(false)
  return useCallback(
    async (i: number) => {
      if (!veri || !yol || yol.ai === i || bek.current) return
      const y0 = guzergahYol(yol, i, veri.st)
      if (!y0) return
      bek.current = true
      try {
        yolKoy({ ...y0, pr: await profil(y0) })
      } finally {
        bek.current = false
      }
    },
    [veri, yol, yolKoy],
  )
}

type YoldaOz = {
  veri: Veri | null
  yol: Yol | null
  g: Guzergah
  yolKoy: (y: Yol, koru?: boolean) => void
  set: (p: Partial<Ayar>) => void
  notTemizle: () => void
} & KosulOz

/** "Yoldayım": bulunduğun yerden, girilen şarjla aynı varışa; geçilen ara duraklar çıkar, çıkış şimdi olur. */
export function useYoldayim({ veri, yol, g, yolKoy, set, kosul, kosulSec, notTemizle }: YoldaOz) {
  return async (sarj: number) => {
    if (!veri || !yol) return ""
    const me = await konumAl(true)
    if (typeof me === "string") return "Konumun alınamadı; kalan yol için konum izni gerekiyor."
    const gecti = ilerle(yol, me) ?? 0
    const kalan = yol.nok.slice(1, -1).filter((_, i) => yol.kum[yol.ara[i]] > gecti + 2000)
    const y = await yolHazirla([{ ad: "Konumum", ...me }, ...kalan, yol.nok[yol.nok.length - 1]], veri)
    if (typeof y === "string") return y
    yolKoy(y, true)
    notTemizle()
    g.setA(null)
    g.ara.koy(kalan)
    // Mola yeri geride kaldıysa ya da saati geçtiyse mola verilmiş sayılır
    const simdi = new Date()
    const saatGecti = (kosul.saat ?? Infinity) < simdi.getHours() * 60 + simdi.getMinutes()
    if (saatGecti || (kosul.yer && !kalan.includes(kosul.yer))) kosulSec({ ...KOSULSUZ, her: kosul.her })
    set({ s0: Math.max(5, sarj), t0: Date.now() })
    return ""
  }
}
