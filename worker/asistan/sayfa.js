// "Kampanyaları aç", "profilime git": sitenin bir sayfası isteniyor. Cümlenin tamamı bundan ibaretse sayfanın adresi verilir;
// başka bir şey de söylendiyse ("profilimdeki karta göre istasyona git") cümle komut motoruna kalır.
import { hazirla } from "./metin.js"

/** Metin sadeleşirken "aç" → "detayac" olur. */
const FIIL = "(?:detayac|acar|acsana|acin|acilsin|git|gidelim|gec|gecelim|gotur|don)"
const GOSTER = "(?:goster|gorelim|bak|bakalim)"
const tam = (ad, fiil) => new RegExp(`^ (?:bana |beni |lutfen )*${ad} ${fiil}(?: misin| lutfen)* $`)
const SAYFA = "(?: (?:sayfa|ekran|bolum)[a-z]*)"

const SAYFALAR = [
  ["/kampanya/", "Kampanyalar", "(?:sarj )?kampanyalar[a-z]*"],
  ["/profil/", "Profilim", "profil(?:im|imi|ime|i|e)?"],
  ["/rota/", "Rota planla", "rota(?: planla[a-z]*| plani[a-z]*)?"],
  ["/geri/", "Geri bildirim", "geri bildirim[a-z]*"],
].map(([yol, ad, soz]) => ({
  yol,
  ad,
  // "Kampanyaları göster" haritadaki kampanyalı istasyonlardır; "kampanyalar sayfasını göster" sayfanın kendisi
  kaliplar: [tam(`${soz}${SAYFA}?`, FIIL), tam(`${soz}${SAYFA}`, GOSTER), new RegExp(`^ ${soz}${SAYFA} $`)],
}))

/** İstenen sayfa: {yol, ad}; sayfa istenmiyorsa undefined. */
export function sayfaBul(metin) {
  const { s } = hazirla(metin)
  return SAYFALAR.find(x => x.kaliplar.some(r => r.test(s)))
}
