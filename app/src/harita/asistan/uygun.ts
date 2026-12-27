// "Bana uygun" aramanın iki açıklaması: uyan yoksa hangi koşulun bırakıldığı ve kişide olmayan bir uygulamayla
// daha ucuza gelecek istasyon (asıl öneri değil, ayrıca sunulur).
import { sayi, uzaklik } from "@/lib/bicim"
import { mesafe } from "@/lib/konum"
import { pretty } from "@/lib/metin"
import type { Indirim } from "@/motor/kampanya"
import { M, motor } from "../cekirdek/depo"
import { ekAd } from "../cekirdek/ek"
import { gosterilenFiyat, referans } from "../cekirdek/hesap"
import { kampAraci } from "../cekirdek/kampanya"
import { seciliAdlar } from "../cekirdek/oneri"
import { bastan } from "../cekirdek/suzme"
import type { Ek, Filtre, HIst } from "../cekirdek/tipler"
import { istUzaklik } from "../cekirdek/yolHesap"
import { tamAd } from "./baska"
import type { Komut } from "./istek"
import { kartVar } from "./komutSuz"

/** Haritada açık seçimlerin adları. */
const acikAd = (f: Filtre) => [...seciliAdlar(f), f.bana && "Bana özel"].filter(Boolean).join(", ")
/** Sonuç çıkmadıysa haritada açık kalan seçimler de yazılır. */
export function acikSecim() {
  const ad = acikAd(M.f)
  return ad && !M.yol ? ` Haritada seçili: ${ad}.` : ""
}

function dene(f: Filtre) {
  M.f = f
  bastan()
  return M.filtered.length > 0
}

/** Uygulama, ağ ve "Bana özel" seçimi cümlede söylenmediyse bırakılabilir. */
const birakilir = (k: Komut) => !k.ag.length && !k.agTercih.length && !k.uygulama.length && !k.profil
const secimsiz = (f: Filtre): Filtre => ({ ...f, uyg: new Set(), brands: new Set(), bana: false })

/** Kişinin söylemediği, en yakın istasyona kadar açılmış sınır. */
let acilan: Ek | null = null
/** Açılmış sınır sonraki cümleye kalmaz. */
export function sinirBirak() {
  if (!acilan || M.f.ek !== acilan) return
  const ek = { ...acilan, yakin: null }
  M.f = { ...M.f, ek: ekAd(ek) ? ek : null }
}

/** Uzaklık sınırı, uyan en yakın istasyona kadar açılır. */
function sinirAc(f: Filtre) {
  const { ek } = f
  if (!ek?.yakin || !dene({ ...f, ek: { ...ek, yakin: null } })) return ""
  const o = referans()
  const m = Math.min(...M.filtered.map(s => mesafe(o, s)))
  acilan = { ...ek, yakin: Math.ceil(m) }
  dene({ ...f, ek: acilan })
  return `${uzaklik(ek.yakin)} içinde uyan yok; en yakını seçildi.`
}

/** Seçim bırakılınca söylenen uzaklıkta, o da yoksa en yakında uyan var mı. */
function secimBirak(f: Filtre) {
  const ad = acikAd(f)
  if (!ad) return ""
  const y = secimsiz(f)
  const not = `Haritada seçili ${ad} için uyan yok, öbür ağlara bakıldı.`
  if (dene(y)) return not
  const uzak = sinirAc(y)
  return uzak && `${not} ${uzak}`
}

/**
 * Tek istasyon istendi ama uyan yok: önce haritada açık kalmış seçim, sonra uzaklık sınırı bırakılır ve söylenir.
 * Şarjın yettiği uzaklık aşılmaz; Google Haritalar'a geçilecekse hiçbiri bırakılmaz.
 */
export function gevset(k: Komut) {
  if (M.yol || !k.tek || k.git || k.yeter || M.filtered.length) return ""
  const { f } = M
  const not = (birakilir(k) && secimBirak(f)) || sinirAc(f)
  if (!not) dene(f)
  return not
}

/** Gidiş dönüş yolunun yaklaşık bedeli: 1 km uzaklık, 30 kWh'lik şarjın kWh'ine 0,15 TL ekler. */
const KM_BEDELI = 0.15
export const yollu = (s: HIst, v = gosterilenFiyat(s) ?? Infinity) => v + (s.d / 1000) * KM_BEDELI

/** Bundan az ucuzsa uygulama yüklemeye değmez. */
const EN_AZ_KAZANC = 0.95
type Firsat = { s: HIst; d: Indirim }

/** Adaylar içinde, kişide olmayan bir uygulamayla seçilenden belirgin ucuza gelen istasyon. */
export function firsatBul(secilen: HIst, l: HIst[]): Firsat | null {
  const v = gosterilenFiyat(secilen)
  if (M.sort !== "kamp" || v === null) return null
  let en: Firsat | null = null
  for (const s of l) {
    const d = motor.K.appDeal(s, M.f.uyg)
    if (!d || d.v > v * EN_AZ_KAZANC || yollu(s, d.v) >= yollu(secilen, v)) continue
    if (!en || yollu(s, d.v) < yollu(en.s, en.d.v)) en = { s, d }
  }
  return en
}

/** "Daha ucuzu: Shell Recharge uygulamasını yüklersen Shell Akdeniz Sanayi Sitesi, 960 m: 8,50 TL/kWh (…)". */
export function firsatYazi({ s, d }: Firsat, secilen: HIst) {
  // Uygulama ağın kendisininse ağ adı ikinci kez yazılmaz
  const yalin = motor.K.agEsit(d.c.kurum, s.brand) ? pretty(s.name) : tamAd(s)
  const nerede = s === secilen ? "burada" : `${yalin}, ${istUzaklik(s)}:`
  const kart = d.c.kart ? "kartınla " : ""
  return `\nDaha ucuzu: ${d.c.kurum} uygulamasını yüklersen ${nerede} ${kart}${sayi(d.v)} TL/kWh (${d.c.big}, ${d.c.det}).`
}

/** Fiyata göre mi sıralanıyor. */
export const fiyatli = () => M.sort === "ucuz" || M.sort === "kamp"

/** Fiyata göre seçilen istasyonun neden seçildiği: fiyat, uzaklık ve kartlıysa koşulu. */
export function neden(k: Komut, s: HIst) {
  const v = gosterilenFiyat(s)
  if (!fiyatli() || v === null) return ""
  const yer = `${tamAd(s)}, ${istUzaklik(s)}: `
  const c = M.sort === "kamp" && s.deal?.c
  if (c)
    return `${yer}kartınla ${sayi(v)} TL/kWh (liste fiyatı ${sayi(s.price?.v ?? v)}). ${kampAraci(c)}, ${c.big}: ${c.det}.`
  const yok =
    k.sira === "kamp" && !kartVar(k) ? " Profilinde kart ya da uygulama seçili değil, indirimsiz fiyata bakıldı." : ""
  return `${yer}${sayi(v)} TL/kWh.${yok}`
}
