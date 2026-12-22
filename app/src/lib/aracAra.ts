// Araç seçme listesinin süzgeci: yazılan her sözcük aracın adında geçmeli.
import type { Arac } from "@/motor/veri"
import { fold } from "./metin"

export const aracAd = (a: Arac) => a.ad || `${a.marka} ${a.model}`

const sozcukler = (s: string) =>
  fold(s)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)

/** Her sözcük metindeki bir sözcüğün başı; bitişik yazılan ("id4", "t10x") boşluksuz metinde de aranır. */
function uyar(metin: string, q: string[]) {
  const k = sozcukler(metin)
  return q.every(s => k.some(w => w.startsWith(s)) || (s.length > 2 && k.join("").includes(s)))
}

const butunAd = (a: Arac) => `${a.ad ?? ""} ${a.marka} ${a.model}`

/** Adı (takma ad, marka, model) uyanlar; hiçbiri uymuyorsa sürüm adı da katılır ("T10X V2"). */
export function aracSuz(l: Arac[], q: string) {
  const s = sozcukler(q)
  if (!s.length) return l
  const adla = l.filter(a => uyar(butunAd(a), s))
  return adla.length ? adla : l.filter(a => uyar(`${butunAd(a)} ${a.surum}`, s))
}
