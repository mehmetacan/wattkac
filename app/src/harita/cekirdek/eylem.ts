// Filtre ve sıralama seçimleri.
import { an } from "@/lib/olay"
import { M, PAGE, bosFiltre, konumIletisi, listeBasi } from "./depo"
import { benimAdlar } from "./hesap"
import { kampBul, kampId } from "./kampanya"
import { bastan, odak, refresh } from "./suzme"
import type { Filtre, Siralama } from "./tipler"
import { writeHash } from "./veri"
import { konumCabuk } from "./konum"
import { aramaKapat } from "./yer"

/** Filtreyi günceller ve listeyi baştan hesaplar. */
function filtrele(degisim: Partial<Filtre>) {
  M.f = { ...M.f, ...degisim }
  bastan()
}
const degistir = (s: ReadonlySet<string>, v: string) => {
  const y = new Set(s)
  if (!y.delete(v)) y.add(v)
  return y
}

export function akimSec(v: string) {
  an("filtre", "akım: " + v)
  filtrele({ akim: degistir(M.f.akim, v) })
}
export function indSec(k: "kag" | "kbk" | "kuy") {
  an("filtre", k)
  filtrele({ [k]: !M.f[k] })
}
const BANA_ILETI_MS = 8000
/** "Bana özel": yalnızca profilde seçilen ağlar ve uygulamalar; profilde seçim yoksa oraya yönlendirilir. */
export function banaSec() {
  if (!M.f.bana && !benimAdlar().length) return konumIletisi(BANA_ILETI_MS, "bana")
  an("filtre", "bana özel")
  filtrele({ bana: !M.f.bana })
  if (M.f.bana) odak(false)
}
export function markaSec(b: string) {
  an("filtre", "marka")
  filtrele({ brands: degistir(M.f.brands, b) })
}
export function cevreSec(bit: number) {
  const cevre = M.f.cevre ^ bit
  if (cevre & bit) an("filtre", "yakında: " + bit)
  filtrele({ cevre })
}
export function zincirSec(id: string) {
  an("filtre", "zincir: " + id)
  filtrele({ zincir: degistir(M.f.zincir, id) })
}
export const zincirTemizle = () => filtrele({ zincir: new Set() })
export const tumSec = (tum: boolean) => filtrele({ tum })

export function uygSec(id: string) {
  an("filtre", "uygulama: " + id)
  filtrele({ uyg: degistir(M.f.uyg, id) })
}
export const cevreTemizle = () => filtrele({ cevre: 0, zincir: new Set() })
export const ekTemizle = () => filtrele({ ek: null })
export const uygTemizle = () => filtrele({ uyg: new Set(), brands: new Set() })

export function kampUygula(id: string, odakla = true) {
  const c = kampBul(id)
  M.f = { ...M.f, kamp: c ? kampId(c) : "" }
  M.shown = PAGE
  if (c) an("filtre", "kampanya: " + c.kurum)
  writeHash()
  if (!M.map) return
  M.sel = null
  M.group = null
  refresh()
  if (c && odakla) odak(false)
}

export function siralamaSec(v: Siralama) {
  an("siralama", v)
  M.sort = v
  refresh()
  listeBasi()
}

/** Bütün filtreler ve arama kaldırılır; açık yol, menzili ve sapma sınırıyla kalır. */
export function mTemizle() {
  M.f = bosFiltre()
  M.mq = ""
  aramaKapat()
  bastan()
  writeHash()
}

/** Boş sonuçtaki öneri: konum tazelenip yeniden hesaplanır, hâlâ geçerliyse süzgeç değişir; değilse yalnızca liste yenilenir. */
export async function oneriUygula() {
  const { yol, oneri } = M
  if (yol && !yol.bas) await konumCabuk()
  refresh()
  const o = M.oneri
  if (M.yol !== yol || !o?.f || o.dugme !== oneri?.dugme) return
  M.f = o.f
  bastan()
  writeHash()
}
