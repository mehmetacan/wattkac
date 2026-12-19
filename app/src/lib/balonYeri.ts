// Alternatif güzergâh balonunun yeri (saf hesap; çizimi lib/guzergahBalon.ts): güzergâhın öbürlerinden en çok
// ayrıldığı nokta, böylece ortak yol parçasında balonlar üst üste binmez.

type Cizgi = [number, number][]
export type Guz = { p: Cizgi; km: number; dk: number }

/** Bir güzergâhta en çok bu kadar nokta denenir (uzun yolda hesap kısa kalsın). */
const ORNEK = 120

function seyrelt(p: Cizgi, n: number): Cizgi {
  if (p.length <= n) return p
  const adim = (p.length - 1) / (n - 1)
  return Array.from({ length: n }, (_, i) => p[Math.round(i * adim)])
}

/** Yaklaşık uzaklığın karesi (eşdikdörtgen izdüşüm; yalnızca karşılaştırma için). */
function uzaklik2(a: [number, number], b: [number, number]) {
  const k = Math.cos(((a[0] + b[0]) / 2) * (Math.PI / 180))
  const dy = a[0] - b[0]
  const dx = (a[1] - b[1]) * k
  return dy * dy + dx * dx
}

/** Güzergâhın öbürlerinden en uzak noktası; tek güzergâhta ya da hepsi aynıysa ortası. */
export function balonYeri(g: Cizgi, digerleri: Cizgi[]): [number, number] {
  const orta = g[Math.floor(g.length / 2)]
  if (!digerleri.length) return orta
  const oteki = digerleri.flatMap(d => seyrelt(d, ORNEK))
  let en: [number, number] = orta
  let enD = 0
  for (const q of seyrelt(g, ORNEK)) {
    const d = Math.min(...oteki.map(o => uzaklik2(q, o)))
    if (d > enD) {
      enD = d
      en = q
    }
  }
  return en
}

/** Her güzergâhın balon yeri. */
export const balonYerleri = (l: Guz[]) =>
  l.map((g, i) =>
    balonYeri(
      g.p,
      l.filter((_, k) => k !== i).map(x => x.p),
    ),
  )
