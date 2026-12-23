// Alternatif güzergâh balonunun yeri (saf hesap; çizimi lib/guzergahBalon.ts): güzergâhın öbürlerinden en çok
// ayrıldığı nokta, böylece ortak yol parçasında balonlar üst üste binmez.
// Rota planında balon ayrıca şarj duraklarını örtmeyecek en iyi yere kayar, gerekirse yana açılır (balonDiz).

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

/** Güzergâhın balon konabilecek noktaları: öbürlerinden en uzak olan önce; tek güzergâhta ya da hepsi aynıysa ortası önce. */
function adaylar(g: Cizgi, digerleri: Cizgi[]): Cizgi {
  const oteki = digerleri.flatMap(d => seyrelt(d, ORNEK))
  const nok = seyrelt(g, ORNEK)
  const orta = Math.floor(nok.length / 2)
  return nok
    .map((q, i) => ({
      q,
      d: oteki.length ? Math.min(...oteki.map(o => uzaklik2(q, o))) : 0,
      ortaya: Math.abs(i - orta),
    }))
    .toSorted((a, b) => b.d - a.d || a.ortaya - b.ortaya)
    .map(x => x.q)
}

/** Her güzergâhın balon adayları, en iyisi önce. */
export const balonAdaylari = (l: Guz[]) =>
  l.map((g, i) =>
    adaylar(
      g.p,
      l.filter((_, k) => k !== i).map(x => x.p),
    ),
  )

/** Her güzergâhın balon yeri (haritadaki işaretlere bakmadan). */
export const balonYerleri = (l: Guz[]) => balonAdaylari(l).map(a => a[0])

type Nokta = { x: number; y: number }
/** Dikdörtgen alan, px (y aşağı doğru artar). */
export type Kutu = { x0: number; x1: number; y0: number; y1: number }
/** Balonun örtmemesi gereken işaret: yeri ve o noktaya göre kapladığı alan. hafif: yer kalmazsa örtülebilir. */
export type Engel = { yer: [number, number]; alan: Kutu; hafif?: boolean }
/** Balon noktanın neresinde: üstünde (olağan), sağında, solunda, altında. */
export type Yon = "ust" | "sag" | "sol" | "alt"
type BalonYeri = { yer: [number, number]; yon: Yon }

/** Balonun gövdesinin, ucuna göre kapladığı alan (index.css → .gb; "10 sa 44 dk" sığacak kadar). */
const BALON: [Yon, Kutu][] = [
  ["ust", { x0: -48, x1: 48, y0: -56, y1: -9 }],
  ["sag", { x0: 9, x1: 107, y0: -23, y1: 23 }],
  ["sol", { x0: -107, x1: -9, y0: -23, y1: 23 }],
  ["alt", { x0: -48, x1: 48, y0: 9, y1: 56 }],
]

const tasi = (k: Kutu, n: Nokta): Kutu => ({ x0: n.x + k.x0, x1: n.x + k.x1, y0: n.y + k.y0, y1: n.y + k.y1 })
const biner = (a: Kutu, b: Kutu) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
const icinde = (a: Kutu, b: Kutu) => a.x0 >= b.x0 && a.x1 <= b.x1 && a.y0 >= b.y0 && a.y1 <= b.y1

/** Güzergâhlar ekrana sığdırılınca görünen alan: çizgilerin kutusu, ortası sabit kalarak en az ekran kadar. */
function gorunenAlan(l: Nokta[], ekran: Nokta): Kutu {
  const x = l.map(n => n.x)
  const y = l.map(n => n.y)
  const [x0, x1, y0, y1] = [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)]
  const dx = Math.max(0, ekran.x - (x1 - x0)) / 2
  const dy = Math.max(0, ekran.y - (y1 - y0)) / 2
  return { x0: x0 - dx, x1: x1 + dx, y0: y0 - dy, y1: y1 + dy }
}

type Olcu = {
  /** Noktanın o yakınlıktaki piksel yeri (yakınlaştırma değişince yeniden hesaplanır). */
  px: (yer: [number, number]) => Nokta
  /** Haritanın çubuk ve panel dışında kalan boyu. */
  ekran: Nokta
}

/** Uygun ilk aday ve yön; hiçbir yer uymuyorsa null. */
function ilkUygun(adayYerler: Cizgi, px: Olcu["px"], uyar: (k: Kutu) => boolean) {
  for (const yer of adayYerler) {
    const n = px(yer)
    const b = BALON.find(([, k]) => uyar(tasi(k, n)))
    if (b) return { b: { yer, yon: b[0] }, k: tasi(b[1], n) }
  }
  return null
}

/** Balonları verilen sırayla yerleştirir (engeller: dolu alanlar, alan: ekran); yer bulamayanın karşılığı null. */
function sirayla(l: Cizgi[], sira: number[], o: { engeller: Kutu[]; alan: Kutu; px: Olcu["px"] }) {
  const { alan, px } = o
  const dolu = [...o.engeller]
  const out: (BalonYeri | null)[] = l.map(() => null)
  for (const i of sira) {
    const u = ilkUygun(l[i], px, k => icinde(k, alan) && !dolu.some(d => biner(d, k)))
    if (!u) continue
    out[i] = u.b
    dolu.push(u.k)
  }
  return out
}

/**
 * Balonları işaretlerin ve birbirinin üstüne binmeyen, ekrandan taşmayan ilk adaya koyar; gerekirse balon noktanın
 * yanına ya da altına açılır. Yer bulamayan balon bir kez de öne alınarak denenir (öbürü yerini kapmış olabilir);
 * yine olmazsa hafif işaretler sayılmaz, o da olmazsa en iyi adayının üstünde kalır.
 */
export function balonDiz(l: Cizgi[], engeller: Engel[], { px, ekran }: Olcu): BalonYeri[] {
  if (!l.length) return []
  const alan = gorunenAlan(l.flat().map(px), ekran)
  const sira = l.map((_, i) => i)
  const dene = (e: Engel[]) => {
    const o = { engeller: e.map(x => tasi(x.alan, px(x.yer))), alan, px }
    const ilk = sirayla(l, sira, o)
    const bulamayan = sira.filter(i => !ilk[i])
    return bulamayan.length ? sirayla(l, [...bulamayan, ...sira.filter(i => ilk[i])], o) : ilk
  }
  const hepsi = dene(engeller)
  const son = hepsi.includes(null) ? dene(engeller.filter(e => !e.hafif)) : hepsi
  return son.map((b, i) => b ?? { yer: l[i][0], yon: "ust" })
}
