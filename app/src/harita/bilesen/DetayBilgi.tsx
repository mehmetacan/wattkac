// İstasyon detayının sonundaki "Bilgi kaynağı": fiyatın, istasyon bilgisinin ve anlık durumun nereden geldiği.
import type { ReactNode } from "react"
import { sayi, tarih } from "@/lib/bicim"
import { safeUrl } from "@/lib/metin"
import { DURUM_AG } from "@/motor/durum"
import type { Fiyat, Kamp } from "@/motor/kampanya"
import { motor } from "../cekirdek/depo"
import type { HIst } from "../cekirdek/tipler"
import { kaynakMetni } from "./detayMetin"

type Tarife = ReturnType<typeof motor.K.tarOf>

/** Tarifenin geçerlilik ve kontrol tarihleri tek cümlede. */
const tarifeTarihleri = (t: Tarife) =>
  [
    t?.gecerlilik ? `${tarih(t.gecerlilik)} tarihli` : "",
    t?.kontrol ? `${tarih(t.kontrol)} tarihinde kontrol edildi` : "",
  ]
    .filter(Boolean)
    .join(", ")

/** Ağın liste fiyatının açıklaması: aralık, saatli tarife, tarih ve resmi sayfa. */
function listeFiyati(s: HIst, p: Fiyat): ReactNode[] {
  const t = motor.K.tarOf(s.brand)
  const l: ReactNode[] = [
    p.range
      ? `Ağ konuma göre ${sayi(p.min ?? p.v)}–${sayi(p.max)} TL arası fiyat uyguluyor; bu istasyonun fiyatı bilinmediği için en yüksek fiyat gösteriliyor.`
      : "Ağın liste fiyatı.",
  ]
  if (p.tou) l.push("Bu istasyonda saate göre tarife var; şu an geçerli fiyat gösteriliyor.")
  const tarihler = tarifeTarihleri(t)
  if (tarihler) l.push(tarihler + ".")
  if (t?.kaynak)
    l.push(
      <a href={safeUrl(t.kaynak)} target="_blank" rel="noopener nofollow">
        Resmi fiyat sayfası ↗
      </a>,
    )
  return l
}

function fiyatKaynagi(s: HIst): ReactNode[] {
  const p = s.price
  if (!p) return []
  if (!p.own) return listeFiyati(s, p)
  if (s.id.startsWith("bigstation")) return ["Bu istasyonun fiyatı BIG Station sisteminden."]
  return [`Bu istasyonun fiyatı, ağın resmi sayfasından${s.prn ? " (" + s.prn + ")" : ""}.`]
}

function durumKaynagi(ag: string) {
  const d = DURUM_AG[ag]
  if (ag === "epdk") return "Anlık durum EPDK Şarj@TR verisinden alınır; birkaç dakika gecikebilir."
  if (d.yol === "tarayici")
    return "Anlık durum, tarayıcınızın doğrudan ağın altyapı sağlayıcısından (electroop) aldığı veridir; 1 dakikaya kadar gecikebilir."
  return d.kaynak ? `${d.kaynak}; 1 dakikaya kadar gecikebilir.` : "Anlık durum 1 dakikaya kadar gecikebilir."
}

const YAKIN_KAYNAK =
  "Yakındaki yerler OpenStreetMap'ten (istasyona yaklaşık 250 m; AVM 400 m) ve akaryakıt istasyonundaysa şirketin resmi istasyon listesinden (Petrol Ofisi / BP, Aytemiz); Starbucks ve Köfteci Yusuf zincirin resmi şube listesinden; öteki restoran / kafe zincirleri OpenStreetMap'teki adından. Adı dinlenme tesisi olan istasyonda market ve restoran varsayılır. Eksik ya da eski olabilir, açık olduklarını garanti etmez."
const NET_KAYNAK =
  'İndirimli fiyat yalnızca kampanyanın geçerli olduğu kesin bilinen istasyonlarda yazılır. Ağın kampanyaları birbiriyle birleşmez. Kart indirimi ağ indiriminin üzerine hesaplanır; kart kampanyası "başka indirimle birleşmez" diyorsa liste fiyatına.'
const UYG_KAYNAK =
  "Uygulama indirimi yalnızca şarj o uygulamadan başlatılınca geçerlidir; ağın kendi indirimiyle birleştiği bilinmediği için liste fiyatına uygulanır. Belli günlerde geçerli kampanya haritada yalnızca o gün hesaplanır."
const ORTAK_KAYNAK =
  "Şarj başlatılabilen uygulamalar ağların ve uygulamaların resmi duyurularından. Ortak kullanımda fiyatı istasyonun işletmecisi belirler; her uygulamada istasyonun kendi fiyatı gösterilir."

type Oz = { s: HIst; here: Kamp[]; uygSayisi: number; ag: string | null }
export function DetayBilgi({ s, here, uygSayisi, ag }: Oz) {
  const fiyat = fiyatKaynagi(s).map((x, i) => ({ x, id: "f" + i }))
  return (
    <details className="bkay">
      <summary>Bilgi kaynağı ›</summary>
      {fiyat.map(f => (
        <p key={f.id}>{f.x}</p>
      ))}
      <p>{kaynakMetni(s)}</p>
      {uygSayisi > 1 && <p>{ORTAK_KAYNAK}</p>}
      {ag && <p>{durumKaynagi(ag)}</p>}
      {!!s.y && <p>{YAKIN_KAYNAK}</p>}
      {s.net && <p>{NET_KAYNAK}</p>}
      {here.some(c => c.tip === "uygulama") && <p>{UYG_KAYNAK}</p>}
    </details>
  )
}
