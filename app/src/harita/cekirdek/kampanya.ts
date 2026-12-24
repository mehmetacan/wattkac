// Haritadaki kampanya filtresi: kampanya kimlikleri, kampanyanın geçerli olduğu istasyonlar ve kısa açıklamalar.
import { tarih } from "@/lib/bicim"
import { fold, pretty, reEsc } from "@/lib/metin"
import {
  ALL,
  akimOk,
  gunOk,
  gunTxt,
  gunlu,
  kampIdleri,
  kampKey,
  seciliKamp,
  todayIst,
  type Kamp,
  type Uygulama,
} from "@/motor/kampanya"
import { M, motor, veri } from "./depo"
import type { HIst } from "./tipler"

let KID = new WeakMap<Kamp, string>()
/** Bağlantılardaki (#kamp=…) kampanya kimlikleri motor kurulunca yeniden hesaplanır. */
export const kampIdler = () => {
  KID = kampIdleri(motor.K.kampanyalar)
}
export const kampId = (c: Kamp) => KID.get(c) || ""

/** Kimliğe göre kampanya; yalnızca kurum kimliği verilirse kurumun tek kampanyası. */
export function kampBul(id: string) {
  if (!id) return null
  const K = motor.K
  const c = K.kampanyalar.find(x => kampId(x) === id)
  if (c) return c
  const l = K.kampanyalar.filter(x => x.kid === id)
  return l.length === 1 ? l[0] : null
}
export const kampSecili = () => kampBul(M.f.kamp)

const KAMP_UYG = new WeakMap<Kamp, Uygulama[]>()
/** Kampanyanın geçerli ağları arasında adı geçen uygulamalar ("Rotawatt uygulaması"). */
function kampUyg(c: Kamp) {
  let l = KAMP_UYG.get(c)
  if (!l) {
    const adlar = c.st.filter(x => /uygulama/i.test(x)).map(fold)
    l = motor.K.uygulamalar.filter(a => a.ad && adlar.some(x => new RegExp("\\b" + reEsc(fold(a.ad)) + "\\b").test(x)))
    KAMP_UYG.set(c, l)
  }
  return l
}

/** Ağın resmi "kampanyaya dahil istasyonlar" listesi var mı (istasyonlar.json → secili_aglar). */
const kampListeli = (c: Kamp) => seciliKamp(c) && !!veri.statik?.secili_aglar?.includes(kampKey(c))

/** Ağın kendi kampanyası bu istasyonun akımında ve (resmi listesi varsa) listesinde geçerli mi. */
const agKampanyasiGecer = (c: Kamp, s: HIst) => akimOk(c, s) && (!kampListeli(c) || s.sk.includes(kampKey(c)))

/** Kampanya bu istasyonda geçerli mi. Gün, başlangıç ve doğrulama bakılmaz: filtre istasyonları her gün gösterir. */
export function kampSt(c: Kamp, s: HIst) {
  if (c.st.includes(ALL)) return true
  const K = motor.K
  if (K.agKampanyalari[s.brand]?.includes(c)) return c.tip !== "ag" || agKampanyasiGecer(c, s)
  if (s.shellTrugo && c.tip !== "ag" && K.agKampanyalari["Shell Recharge"]?.includes(c)) return true
  return kampUyg(c).some(a => (a.aglar || []).some(x => K.agEsit(x.ag, s.brand) && K.desenOk(x.ad_desen, s)))
}

/** Kampanyanın kısa değeri: "%20 indirim" → "%20", "75 TL bonus" → "75 TL". */
export function kisaDeger(c: Kamp) {
  const b = String(c.big || "")
  const p = /%\s*(\d+(?:[.,]\d+)?)/.exec(b)
  if (p) return "%" + p[1]
  const m = /(\d[\d.,]*)\s*(TL|mil)(?![\p{L}])/iu.exec(b)
  return m ? `${m[1]} ${m[2]}` : b
}
/** Kart ya da uygulama kampanyasından nasıl yararlanılacağı: "Shell Recharge uygulaması + Garanti BBVA kartınla". */
export const kampAraci = (c: Kamp) => {
  if (c.tip !== "uygulama") return `${c.kurum} kartınla`
  return c.kart ? `${c.kurum} uygulaması + ${motor.K.bankName(c.kart)} kartınla` : `${c.kurum} uygulamasıyla`
}
export const kampAd = (c: Kamp) => `${pretty(c.kurum)} ${kisaDeger(c)}`

function zamanNotu(c: Kamp) {
  const n: string[] = []
  if (gunlu(c)) n.push(`${gunTxt(c)} · bugün ${gunOk(c) ? "geçerli" : "geçerli değil"}`)
  if (c.bas && c.bas > todayIst()) n.push(c.bit === c.bas ? `Yalnızca ${tarih(c.bas)}` : `${tarih(c.bas)} başlıyor`)
  return n
}
/** Kampanyanın türüne özgü koşul: kartlı uygulamada uygulama + kart, ağ kampanyasında kısa koşul etiketi. */
function kosulNotu(c: Kamp) {
  if (c.tip === "uygulama" && c.kart) return `${pretty(c.kurum)} uygulaması + ${motor.K.bankName(c.kart)} kartı`
  if (c.tip === "ag" && c.kisa && !gunlu(c) && !c.arac?.length) return c.kisa
  return null
}
function kapsamNotu(c: Kamp) {
  const n: string[] = []
  if (c.st.includes(ALL)) n.push("Tüm istasyonlarda geçerli")
  if (c.arac?.length) n.push(`Yalnızca ${c.arac.join(" / ")} araçlara`)
  const k = kosulNotu(c)
  if (k) n.push(k)
  return n
}
/** Filtre çipinde kampanyanın koşulları. */
export function kampNot(c: Kamp) {
  const n = zamanNotu(c)
  if (c.kontrol) n.push("Doğrulanıyor · indirim haritada uygulanmaz")
  n.push(...kapsamNotu(c))
  if (seciliKamp(c) && !kampListeli(c)) n.push("Resmi istasyon listesi yok · ağın tüm istasyonları")
  return n
}
