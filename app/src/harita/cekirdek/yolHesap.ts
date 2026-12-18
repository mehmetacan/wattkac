// Yol üstü hesapları: istasyonların yola uzaklığı, bulunulan yerin yoldaki konumu, sapma sınırı.
import { birikimliUzunluk, cizgiNoktasi, cizgiyeYakinlar, izdusum } from "@/lib/konum"
import { M } from "./depo"
import type { HIst, Yol } from "./tipler"

/** Seçilebilen sapma sınırları, metre. */
export const YOL_KOR = [250, 500, 1000, 2000, 5000, 10000]
/** Yolun bir yanına izin verilen en büyük dik uzaklık (sınırın yarısı ve pay). */
const yanUzaklik = (kor: number) => kor / 2 + 300
const YOL_EN_COK = yanUzaklik(Math.max(...YOL_KOR))
/** Yoldan bu kadar uzaklaşınca "yoldan çıkıldı" sayılır. */
const DISARI_M = 3000

/** Sapması hesaplanmaya aday: yola dik uzaklığı sınırın içinde. */
export const yolAday = (r: [number, number], kor: number) => r[1] <= yanUzaklik(kor)

/** Bulunulan yerin yol üzerindeki karşılığı: ilk = baştan kaç metre ilerlendi, disari = yoldan uzakta. */
export function yolIlerle(yol: Yol) {
  if (!M.me) return
  const [boy, uzak] = izdusum(yol.p, yol.kum, M.me)
  yol.disari = uzak > DISARI_M
  if (!yol.disari) yol.ilk = boy
  else yol.ilk ??= 0
}

/** Yolun bütün istasyonlara uzaklığı (yol kurulunca bir kez). */
export function yolHazirla(yol: Yol) {
  yol.kum = birikimliUzunluk(yol.p)
  yol.m = cizgiyeYakinlar(yol.p, yol.kum, M.all, YOL_EN_COK)
  yol.sap = new Map()
  yolIlerle(yol)
}

/** Yol boyunca `m` metredeki nokta: [enlem, boylam, yön]. */
export const yolNokta = (yol: Yol, m: number) => cizgiNoktasi(yol.p, yol.kum, m)

/** Kalan yol, km. */
export const yolKalan = (y: Yol) => Math.max(0, (y.kum[y.kum.length - 1] - (y.ilk || 0)) / 1000)

/**
 * İstasyon yol üstü listesine girer mi: sapması sınırı geçmiyor, geride kalmamış ve menzil içinde.
 * Sapma alınamadıysa ya da düz hatta yola dik uzaklığın iki katı yaklaşık sapma sayılır.
 */
export function yolIcinde(y: Yol, s: HIst) {
  const r = y.m.get(s.id)
  if (!r || !yolAday(r, y.kor)) return false
  const ileri = r[0] - (y.ilk || 0)
  if (ileri < -1000 || (y.menzil && ileri > y.menzil * 1000)) return false
  const sp = y.duz ? false : y.sap.get(s.id)
  if (Array.isArray(sp)) return sp[0] <= y.kor
  return sp === false && r[1] * 2 <= y.kor
}
