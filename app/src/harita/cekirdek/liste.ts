// Alt penceredeki liste: gösterilen istasyonlar, en ucuz işareti ve anlık durum istekleri.
import { durumIste } from "@/motor/durum"
import { M, PAGE, degisti, motor } from "./depo"
import { gosterilenFiyat, prep } from "./hesap"
import type { HIst } from "./tipler"

function enUcuz(liste: HIst[]) {
  if (liste.length < 2) return null
  let en: number | null = null
  let id: string | null = null
  for (const s of liste) {
    const v = gosterilenFiyat(s)
    if (typeof v === "number" && v > 0 && (en === null || v < en)) {
      en = v
      id = s.id
    }
  }
  return id
}

/** Listede görünen istasyonlar: açılan işaret grubu ya da sayfadaki satırlar. */
export function listeOgeleri(): HIst[] {
  if (M.group) {
    const l = M.group.map(id => M.byId.get(id)).filter((s): s is HIst => !!s)
    if (l.length) return l
  }
  return M.view.slice(0, M.shown)
}

/** Liste değişince: en ucuz istasyon işaretlenir, görünen satırların anlık durumu istenir. */
export function listeHazirla() {
  if (M.group && !M.group.some(id => M.byId.has(id))) M.group = null
  if (M.group) {
    const l = listeOgeleri().map(prep)
    M.ucuzId = enUcuz(l)
    M.hesap++
    durumIste(l)
    return
  }
  const P = motor.K.profil
  if (M.sort === "kamp" && !P.banka.length && !P.uyg.length) M.sort = "ucuz"
  M.ucuzId = enUcuz(M.view)
  durumIste(M.view.slice(0, M.shown))
}

export function dahaFazla() {
  M.shown += PAGE
  listeHazirla()
  degisti()
}
