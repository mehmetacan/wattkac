// Anlaşılan isteğin sitedeki karşılığı: yerler aranır, şarj kilometreye çevrilir. Sonuç çalıştırılmadan önce gösterilir.
import { cevreBit } from "@/lib/cevre"
import { jsonAl } from "@/lib/veri"
import type { Kosul } from "@/lib/rotaIstegi"
import type { Tur } from "@/motor/plan/tipler"
import type { Arac } from "@/motor/veri"
import { ayarOku, kayitliArac } from "@/rota/ayar"
import { motor } from "../cekirdek/depo"
import type { Yer } from "../cekirdek/tipler"
import { yerCoz } from "../cekirdek/yer"
import type { AsistanIstegi } from "./istek"
import { menzilBul, sarjBul } from "./menzil"

export type Taslak = {
  tur: "rota" | "yolustu"
  /** Bulunan varış yerleri, en uygunu önce. */
  varislar: Yer[]
  /** Başlangıç; null ise bulunulan yer. */
  a: Yer | null
  arac: Arac | null
  /** Rota: başlangıç şarjı, %. */
  s0: number
  sv: number | null
  /** Yol üstü: gösterilecek en uzak istasyon, km; null varışa kadar. */
  menzil: number | null
  /** Menzilin nereden geldiği. */
  menzilNotu: string
  kosul: Kosul
  plan: Tur
  yapilamayan: string[]
}

const NEREYE = "Nereye gideceğini anlayamadım. Gideceğin yeri de ekle, ör. “Ankara'ya gidiyorum”."
const bulunamadi = (ad: string) => `“${ad}” bulunamadı. Yeri il ya da ilçesiyle birlikte yaz.`

const maske = (l: string[]) => l.reduce((m, ad) => m | (cevreBit(ad) ?? 0), 0)

async function aracAl() {
  if (!motor.K.profil.araclar.length) return null
  const j = (await jsonAl("/araclar.json")) as { araclar?: Arac[] } | null
  return kayitliArac({ motor: motor.K, araclar: j?.araclar ?? [] })
}

/** Yerler: varış zorunlu, başlangıç söylendiyse. Bulunamazsa gösterilecek hata. */
async function yerleriBul(i: AsistanIstegi) {
  if (!i.varis) return NEREYE
  const [varislar, bas] = await Promise.all([yerCoz(i.varis), i.baslangic ? yerCoz(i.baslangic) : null])
  if (!varislar.length) return bulunamadi(i.varis)
  if (bas && !bas.length) return bulunamadi(i.baslangic ?? "")
  return { varislar, a: bas?.[0] ?? null }
}

/** Çalıştırılmaya hazır taslak ya da kullanıcıya gösterilecek hata. */
export async function taslakKur(i: AsistanIstegi): Promise<Taslak | string> {
  const yer = await yerleriBul(i)
  if (typeof yer === "string") return yer
  const arac = await aracAl()
  const ay = ayarOku()
  const m = menzilBul(i, arac, ay)
  const kosul = { bir: maske(i.birDurakta), her: maske(i.herDurakta) }
  return {
    // Yol üstü hep bulunulan yerden başlar ve durak seçmez: başka başlangıç ya da yolda bir mola istendiyse rota planlanır
    tur: i.tur === "yolustu" && !yer.a && !kosul.bir ? "yolustu" : "rota",
    ...yer,
    arac,
    s0: sarjBul(i, arac, ay),
    sv: i.varisSarj,
    menzil: m.km,
    menzilNotu: m.not,
    kosul,
    plan: i.tercih ?? "ucuz",
    yapilamayan: i.yapilamayan,
  }
}
