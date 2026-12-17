// İstasyon detayındaki açıklama metinleri: bilgi kaynağı, ağ indirimi cümlesi, "halka açık olmayabilir" sınaması.
import { AY } from "@/lib/bicim"
import { fold, pretty } from "@/lib/metin"
import type { Indirim, Kamp } from "@/motor/kampanya"
import { veri } from "../cekirdek/depo"
import type { HIst } from "../cekirdek/tipler"

/** İstasyon bilgisinin alındığı ağ sitesi. */
const AG_SITE: Record<string, string> = {
  Otopriz: "otopriz.com.tr",
  "Neva Şarj": "nevasarj.com",
  EPSIS: "epsis.net",
  "EPSIS Emobility": "epsis.net",
  Lumicle: "lumicle.com.tr",
  Ecojet: "electroop.io",
  Şarjon: "sarjon.com.tr",
  Solinved: "solinvedcharge.com",
  "D-Charge": "dcharge.com.tr",
  "Aksa Şarj": "aksasarj.com.tr",
  "En Yakıt": "enyakit.com.tr",
  "MKS Şarj": "mkssarj.com",
  Oncharge: "oncharge.com.tr",
  "AOS Technology": "aostechnology.com.tr",
  otoWATT: "aydemplus.com.tr",
  "K-Şarj": "ksarj.com",
  "ASTOR Şarj": "astorsarj.com.tr",
  "5 Şarj": "5sarj.com",
  "EKA Enerji": "ekaenerjiteknoloji.com.tr",
}
/** Listesi elle güncellenen ağlar: istasyon dosyasındaki kaynak anahtarı. */
const KOPYA_AG: Record<string, string> = { "EKA Enerji": "eka" }

/** Elle güncellenen kopyanın tarihi: ", son: 3 Aralık 2026". */
function kopyaTarih(ag: string) {
  const t = veri.statik?.resmi_kaynaklar?.[ag]?.cekildi
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t || "")
  return m ? `, son: ${+m[3]} ${AY[+m[2] - 1]} ${m[1]}` : ""
}
function agSite(s: HIst) {
  const site = AG_SITE[s.brand]
  if (!site) return ""
  const kopya = KOPYA_AG[s.brand]
  return ` (${site}${kopya ? `; elle güncellenen kopya${kopyaTarih(kopya)}` : ""})`
}

function epdkMetni(s: HIst) {
  const soket = s.rk
    ? `Soket bilgisi EPDK'nın resmi şarj istasyonu kaydından, günde bir kez güncellenir; konum ağın kendi haritasından${agSite(s)}.`
    : "Konum ve soket bilgisi EPDK'nın resmi şarj istasyonu kaydından, günde bir kez güncellenir."
  const liste = s.rl ? ` İstasyon ağın kendi listesinde${s.rk ? "" : agSite(s)} de yer alıyor.` : ""
  return soket + liste
}

/** Kimliğe göre özel kaynaklar: [kimlik deseni, yalnızca resmi kayıtta mı, metin]. */
const OZEL_KAYNAK: [RegExp, boolean, () => string][] = [
  [
    /^bigstation/,
    false,
    () => "İstasyon bilgisi BIG Station sisteminden, üçüncü taraf bir hizmet aracılığıyla günde bir kez alınır.",
  ],
  [
    /^cv\d/,
    false,
    () => "İstasyon bilgisi CV Charging'in resmi istasyon listesinden (cv-charging.com), günde bir kez alınır.",
  ],
  [
    /^acropol\d/,
    false,
    () =>
      "İstasyon bilgisi Acropol Şarj'ın kendi haritasından (acropolsarj.com), günde bir kez alınır. Konut sitelerindeki cihazlar gösterilmez.",
  ],
  [
    /^5sarj\d/,
    false,
    () =>
      `İstasyon bilgisi 5 Şarj'ın kendi haritasından (5sarj.com) alınır; elle güncellenen kopya${kopyaTarih("5sarj")}. Soket gücü EPDK kaydından tamamlanır.`,
  ],
  [
    /^epsis/,
    true,
    () =>
      "İstasyon bilgisi EPSIS'in kendi haritasından (epsis.net); istasyon listesi günde bir kez güncellenir. Konut sitelerindeki cihazlar gösterilmez.",
  ],
  [
    /^otopriz/,
    true,
    () =>
      "İstasyon ve anlık durum bilgisi Otopriz'in kendi haritasından (electroop). Konut sitelerindeki cihazlar gösterilmez.",
  ],
]

/** İstasyon bilgisinin nereden geldiği. */
export function kaynakMetni(s: HIst) {
  const ozel = OZEL_KAYNAK.find(([re, resmi]) => re.test(s.id) && (!resmi || s.official))
  if (ozel) return ozel[2]()
  if (s.official) return `İstasyon bilgisi ağın kendi resmi haritasından${agSite(s)}, günde bir kez güncellenir.`
  if (s.epdk) return epdkMetni(s)
  const tesis = s.tesis ? ` Konum: ${s.tesis} (OpenStreetMap).` : ""
  return `Konum ve teknik bilgiler EPDK kaydı, OpenStreetMap ve Open Charge Map'ten gelir; eksik ya da eski olabilir.${tesis}`
}

/** Kampanyanın kısa koşulu ya da başlığı. */
export const kisaAd = (c: Kamp) => c.kisa || c.big || ""

/** Ağ indiriminin açıklaması: "Otopriz: seçili istasyonlarda %30 indirim". */
export function netCumle(n: Indirim) {
  const c = n.c
  if (c.arac?.length) return `${c.arac.join(" / ")} araç sahiplerine özel`
  let k = kisaAd(c)
  // Kısaltma değilse (ör. "AVM'lerde" değil "Seçili istasyonlarda") cümle içinde küçük harfle başlar
  if (c.kisa && !/^\p{Lu}{2}/u.test(k)) k = k.charAt(0).toLocaleLowerCase("tr") + k.slice(1)
  return `${pretty(c.kurum)}: ${c.kisa ? k + " " : ""}%${Math.round(n.r * 100)} indirim`
}

const OZEL_RE =
  /\bapartman|\bapt\b|\bsitesi\b|\bkonutlari\b|\bkonutlar\b|\bevleri\b|\brezidans|\bresidence\b|\blojman|\bvillalari\b|\bvillas?\b/
const ACIK_RE =
  /\bcarsi|\bpazar|\bmeydan|\bavm\b|\bis merkezi|\bplaza\b|\bbelediye|\bhotel\b|\botel\b|\bsanayi|\bsan\. sitesi|\bticaret merkezi|\bmall\b|\bstadyum|\bhastane/
/** Adı konut sitesi ya da apartman gibi görünen istasyon halka açık olmayabilir. */
export const ozelOlabilir = (s: HIst) => {
  const n = fold(s.name || "")
  return OZEL_RE.test(n) && !ACIK_RE.test(n)
}

/** Geri bildirim sayfasına istasyon bilgisiyle bağlantı. */
export const hataLink = (s: HIst) =>
  "/geri/#" +
  new URLSearchParams({
    fbs: s.id,
    fbc: [pretty(s.brand) || "", s.name, s.addr].filter(Boolean).join(" · "),
    fbl: s.lat.toFixed(5) + "," + s.lon.toFixed(5),
  })
