// Faz'la konuşma: pencere kapanınca silinmez, haritadaki ve plandaki pencere aynı konuşmayı gösterir. Yalnızca bellekte
// durur; uygulama kapanınca gider.
import { useSyncExternalStore } from "react"
import type { PlanHali } from "@/lib/planHali"
import type { Sonuc } from "./calistir"

/** Yanıtın verildiği ekran: yol null ise harita. Ekran değiştiyse yanıtın düğmeleri artık geçerli değildir. */
type Ekran = { yol: PlanHali["D"]["y"] | null; dur: string }
export const ekranKur = (p?: PlanHali): Ekran => ({
  yol: p?.D.y ?? null,
  dur: p?.plan?.dur.map(z => z.x.s.id).join() ?? "",
})

export type Mesaj = {
  no: number
  /** Kişinin sözü; tam: sorulan soruyla birleşen bütün cümle. */
  sen: string
  tam: string
  ekran: Ekran
  /** Yanıt: sonuç ya da ileti; ikisi de yoksa bekleniyor. */
  r?: Sonuc
  hata?: string
  /** Eksik bilgi soruldu; sıradaki söz bunun yanıtıdır. */
  soru?: boolean
  secenek?: string[]
}

/** Gösterilen en çok konuşma. */
const EN_COK = 30
/** Yeni cümle anlaşılırken okunan önceki cümleler. */
const BAGLAM = 5

let l: Mesaj[] = []
let no = 0
const dinleyen = new Set<() => void>()
const abone = (f: () => void) => {
  dinleyen.add(f)
  return () => {
    dinleyen.delete(f)
  }
}
function koy(yeni: Mesaj[]) {
  l = yeni
  for (const f of dinleyen) f()
}

export const useSohbet = () => useSyncExternalStore(abone, () => l)
export function mesajEkle(m: Omit<Mesaj, "no">) {
  no++
  koy([...l, { ...m, no }].slice(-EN_COK))
  return no
}
export const mesajYaz = (n: number, m: Partial<Mesaj>) => koy(l.map(x => (x.no === n ? { ...x, ...m } : x)))
/** Konuşma başkasına kalmasın diye oturum kapanınca silinir. */
export const sohbetiSil = () => l.length > 0 && koy([])
/** Yanıtı gelmeden vazgeçilen söz konuşmada kalmaz. */
export const bekleyeniSil = () => l.some(m => !cevapli(m)) && koy(l.filter(cevapli))
export const cevapli = (m: Mesaj) => !!m.r || m.hata !== undefined

export const canliMi = (m: Mesaj, { yol, dur }: Ekran) => m.ekran.yol === yol && m.ekran.dur === dur

/** Son yanıttaki, plana eklenebilecek istasyonlar. */
export function sonYolda(p: PlanHali) {
  const m = l.findLast(cevapli)
  return (m && canliMi(m, ekranKur(p)) && m.r?.yolda) || []
}

/** Son sözler, eskiden yeniye; yanıtı beklenen soru cümlenin kendisinde olduğundan tekrarlanmaz. */
export const oncekiSozler = () =>
  l
    .filter(m => cevapli(m) && !m.soru)
    .slice(-BAGLAM)
    .map(m => m.tam)
