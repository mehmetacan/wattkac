// Süzgeç pencerelerinin satırları: şarj uygulamaları ve (kendi uygulaması listede olmayan) şarj ağları tek listede;
// restoran ve kafe zincirleri.
import { ZINCIR, ZINCIR_KAFE, ZINCIR_UST } from "@/lib/cevre"
import { markaStili } from "@/lib/marka"
import { fold, pretty, trSira } from "@/lib/metin"
import { M, motor, veri } from "../cekirdek/depo"
import { markaSec, uygSec } from "../cekirdek/eylem"

export type UygSatiri = {
  /** Uygulama kimliği ya da ağın haritadaki adı. */
  id: string
  ad: string
  n: number
  secili: boolean
  /** Birçok ağda geçen uygulama (ör. Rotawatt); ağın uygulamasında null. */
  renk: string | null
  sec: (id: string) => void
}

const uygulamalar = (): UygSatiri[] =>
  motor.K.uygulamalar.map(a => ({
    id: a.id,
    ad: a.ad,
    n: M.uygCnt.get(a.id) || 0,
    secili: M.f.uyg.has(a.id),
    renk: a.tur === "coklu" ? null : markaStili(a.ag || "")[0],
    sec: uygSec,
  }))

/** Ağın kendi uygulaması listede var mı (varsa ağ ayrıca yazılmaz). */
const uygulamali = (b: string) => motor.K.uygulamalar.some(a => a.ag && !a.ortuk && motor.K.agEsit(a.ag, b))

function aglar(): UygSatiri[] {
  const sayim = new Map(M.brands)
  for (const b of M.f.brands) if (!sayim.has(b)) sayim.set(b, 0)
  return [...sayim]
    .filter(([b]) => !uygulamali(b))
    .map(([b, n]) => ({
      id: b,
      ad: pretty(b),
      n,
      secili: M.f.brands.has(b),
      renk: markaStili(b)[0],
      sec: markaSec,
    }))
}

/** Önce çok ağlı uygulamalar, sonra ağlar; haritadaki alanda istasyonu olmayan yalnızca seçiliyse görünür. */
export function uygSatirlari(): UygSatiri[] {
  const q = fold(M.mbq.trim())
  return [...uygulamalar(), ...aglar()]
    .filter(u => (u.n > 0 || u.secili) && fold(u.ad).includes(q))
    .toSorted((a, b) => +(b.renk === null) - +(a.renk === null) || b.n - a.n || trSira(a.ad, b.ad))
}

/** Seçili uygulama ve ağların adları. */
export const seciliAdlar = () => [
  ...[...M.f.uyg].map(id => motor.K.uygBul(id)?.ad || id),
  ...[...M.f.brands].map(b => pretty(b)),
]
/** "ZES", ikiden çok seçimde "ZES +2"; `ilk` kadar ad yazılır. */
export function kisaAdlar(l: string[], ilk: number) {
  const ek = l.length - ilk
  return l.slice(0, ilk).join(", ") + (ek > 0 ? ` +${ek}` : "")
}

export type ZincirSatiri = { id: string; simge: string; ad: string; n: number; secili: boolean }

/** Kısayolu olmayan zincirler, haritadaki alanda en çok istasyona yakın olan önce. */
export function zincirGruplari() {
  const l = veri.zincirler
    .filter(id => ZINCIR[id] && !ZINCIR_UST.has(id))
    .map((id): ZincirSatiri => {
      const [simge, ad] = ZINCIR[id]
      return { id, simge, ad, n: M.zincirCnt.get(id) || 0, secili: M.f.zincir.has(id) }
    })
    .toSorted((a, b) => b.n - a.n || trSira(a.ad, b.ad))
  return { restoran: l.filter(z => !ZINCIR_KAFE.has(z.id)), kafe: l.filter(z => ZINCIR_KAFE.has(z.id)) }
}
/** Seçili zincirlerin adları. */
export const zincirAdlari = () => [...M.f.zincir].map(id => ZINCIR[id][1])
