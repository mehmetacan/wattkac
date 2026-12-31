// Yol: /api/rota parçaları birleştirilir; istasyonların yol üzerindeki yeri ve yola uzaklığı bulunur.
import { birikimliUzunluk, cizgiNoktasi, cizgiyeYakinlar, izdusum } from "@/lib/konum"
import type { Istasyon, Yer } from "../veri"
import type { Yol } from "./tipler"

/** Yola en çok bu kadar uzak istasyonlar aday olabilir, m. */
const YOL_EN_COK = 5300
/** Bulunulan yer yoldan bu kadar uzaksa yolda sayılmaz, m. */
const YOLDA_EN_UZAK = 3000

type Secenek = { p: [number, number][]; km: number; dk: number; t?: number[] }
type RotaParcasi = Secenek & { ok: boolean; alt?: Secenek[] }
type Cizgili = { kum: number[]; p: [number, number][] }

async function rotaParcasi(a: Yer, b: Yer): Promise<RotaParcasi | null> {
  const u = `/api/rota?a=${a.lat.toFixed(4)},${a.lon.toFixed(4)}&b=${b.lat.toFixed(4)},${b.lon.toFixed(4)}`
  const j = (await fetch(u)
    .then(r => (r.ok ? r.json() : null))
    .catch(() => null)) as RotaParcasi | null
  return j?.ok && Array.isArray(j.p) && j.p.length >= 2 ? j : null
}

/** Ardışık parçalar tek çizgi olur (ortak uç bir kez); süreler varsa birikerek eklenir. */
function birlestir(parca: Secenek[]) {
  const p: [number, number][] = []
  const ara: number[] = []
  const t: number[] | null = parca.every(j => Array.isArray(j.t) && j.t.length === j.p.length) ? [] : null
  let km = 0
  let dk = 0
  let sn = 0
  parca.forEach((j, i) => {
    if (i) ara.push(p.length - 1)
    p.push(...(i ? j.p.slice(1) : j.p))
    if (t && j.t) {
      t.push(...(i ? j.t.slice(1) : j.t).map(x => x + sn))
      sn = t[t.length - 1]
    }
    km += j.km
    dk += j.dk
  })
  return { p, ara, t, km, dk }
}

/** Yolun çevresindeki istasyonlar: kimlik → [yol üzerindeki yeri, yola uzaklığı], m. */
export const yolIstasyonlari = (p: Yol["p"], kum: number[], st: Istasyon[]) => cizgiyeYakinlar(p, kum, st, YOL_EN_COK)

/** Parçalardan yol: çizgi, uzunluklar ve istasyonların yola uzaklığı. */
function yolKur(parca: Secenek[], nok: Yer[], st: Istasyon[]): Omit<Yol, "pr"> {
  const { p, ara, t, km, dk } = birlestir(parca)
  const kum = birikimliUzunluk(p)
  const m = yolIstasyonlari(p, kum, st)
  return { p, km, dk, t, nok, ara, kum, m, L: kum[kum.length - 1] }
}

/** Ara durak yoksa rota hizmetinin verdiği farklı güzergâhlar (birden çoksa). */
const secenekler = (parca: RotaParcasi[]) =>
  parca.length === 1 && (parca[0].alt?.length ?? 0) > 1
    ? (parca[0].alt ?? []).filter(a => Array.isArray(a.p) && a.p.length >= 2)
    : undefined

/** Noktalar arası yolu kurar; bir parça alınamazsa null. Ara durak yoksa alternatif güzergâhlar da eklenir (ilki seçili). */
export async function yolAl(nok: Yer[], st: Istasyon[]): Promise<Omit<Yol, "pr"> | null> {
  const parca = await Promise.all(nok.slice(1).map((b, i) => rotaParcasi(nok[i], b)))
  if (!parca.every((j): j is RotaParcasi => !!j)) return null
  const alt = secenekler(parca)
  return { ...yolKur(parca, nok, st), ...(alt ? { alt, ai: 0 } : {}) }
}

/** Aynı noktalar arasında başka bir güzergâh seçilir (yükseklik profili sonra eklenir). */
export function guzergahYol(y: Omit<Yol, "pr">, i: number, st: Istasyon[]): Omit<Yol, "pr"> | null {
  const a = y.alt?.[i]
  if (!a) return null
  return { ...yolKur([a], y.nok, st), alt: y.alt, ai: i }
}

/** Yol boyunca m metredeki nokta. */
export function yolNokta(y: Cizgili, m: number): [number, number] {
  const [lat, lon] = cizgiNoktasi(y.p, y.kum, m)
  return [lat, lon]
}

/** Yol boyunca m metredeki nokta ve oradaki gidiş yönü (derece). */
export const yolYonlu = (y: Cizgili, m: number) => cizgiNoktasi(y.p, y.kum, m)

/** Bulunulan yerin yol üzerindeki karşılığı (baştan kaç m ilerlendi); yoldan 3 km'den uzaktaysa null. */
export function ilerle(y: Cizgili, me: { lat: number; lon: number }): number | null {
  const [boy, uzak] = izdusum(y.p, y.kum, me)
  return uzak > YOLDA_EN_UZAK ? null : boy
}
