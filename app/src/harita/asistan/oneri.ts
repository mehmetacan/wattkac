// Tek istasyon istendiğinde konuşmada gösterilen iki seçenek: haritada açılan ve ikincisi (olmayan bir uygulamayla daha
// ucuza geleni, yoksa sıradaki en uygunu). Bütün sayılar haritadaki hesaptan okunur.
import { sayi } from "@/lib/bicim"
import type { Indirim } from "@/motor/kampanya"
import { M } from "../cekirdek/depo"
import { gosterilenFiyat } from "../cekirdek/hesap"
import { kampAraci } from "../cekirdek/kampanya"
import type { HIst } from "../cekirdek/tipler"
import { istUzaklik } from "../cekirdek/yolHesap"
import { tamAd } from "./baska"
import type { Komut } from "./istek"
import { kartVar } from "./komutSuz"
import { fiyatli, type Firsat } from "./uygun"

export type Oneri = { id: string; baslik: string; bilgi: string; fiyat?: string; ek?: string }

const tl = (v: number) => `${sayi(v)} TL/kWh`
/** Aranan akım türü; istasyonun gücü DC'sinindir, AC arandıysa ikisi olanda yazılmaz. */
function guc({ mode, hasDc, kw }: HIst) {
  const ac = mode === "ac"
  return [ac ? "AC" : "DC", kw && !(ac && hasDc) && `${Math.round(kw)} kW`].filter(Boolean).join(" · ")
}

/** Kartlı fiyatın koşulu ve kartsız ödenecek fiyat: istasyon ekranında kartsız fiyat yazar. */
function kosul({ c }: Indirim, s: HIst, yukle: boolean) {
  const kartsiz = s.final === null ? "" : `Kartsız ${tl(s.final)}. `
  const uygulama = yukle ? `${c.kurum} uygulamasını yüklersen, ` : `${kampAraci(c)}, `
  return `${kartsiz}${uygulama}${c.big}: ${c.det}.`
}

function satir(s: HIst, f: Firsat | null): Oneri {
  const o = { id: s.id, baslik: tamAd(s), bilgi: `${istUzaklik(s)} · ${guc(s)}` }
  const d = f?.d ?? (M.sort === "kamp" ? s.deal : null)
  if (d) return { ...o, fiyat: `${d.c.kart || d.c.tip === "banka" ? "Kartınla " : ""}${tl(d.v)}`, ek: kosul(d, s, !!f) }
  const v = gosterilenFiyat(s)
  return v === null ? o : { ...o, fiyat: tl(v) }
}

/** İkinci seçenek: fırsat başka istasyondaysa o, değilse adayların sıradakisi. */
export function onerilerKur(s: HIst, adaylar: HIst[], f: Firsat | null): Oneri[] {
  const firsat = f && f.s !== s ? f : null
  const ikinci = firsat?.s ?? adaylar.find(x => x !== s)
  return [satir(s, null), ...(ikinci ? [satir(ikinci, firsat)] : [])]
}

const KARTSIZ = "Profilinde kart ya da uygulama seçili değil, indirimsiz fiyata bakıldı."
/** Neden bu istasyonun açıldığı ve ikinci seçeneğin farkı. */
export function oneriYazi(k: Komut, s: HIst, [, ikinci]: Oneri[], f: Firsat | null) {
  const neden = fiyatli() ? "Sana en uygunu" : "En yakını"
  const l = [`${neden} ${tamAd(s)}, ${istUzaklik(s)}.`]
  if (k.sira === "kamp" && !kartVar(k)) l.push(KARTSIZ)
  if (f?.s === s) l.push(`${f.d.c.kurum} uygulamasını yüklersen burada ${tl(f.d.v)} (${f.d.c.big}, ${f.d.c.det}).`)
  if (ikinci) l.push(f && f.s !== s ? `Daha ucuzu da var: ${ikinci.baslik}.` : `İkinci seçenek ${ikinci.baslik}.`)
  return l.join(" ")
}
