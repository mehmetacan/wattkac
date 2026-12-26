// Anlaşılan isteğin sitedeki karşılığı: yerler aranır, şarj kilometreye çevrilir. Çalıştırılması: yolculuk.ts.
import { cevreBit } from "@/lib/cevre"
import { jsonAl } from "@/lib/veri"
import type { Kosul, RotaIstegi } from "@/lib/rotaIstegi"
import type { Ayar, Tur } from "@/motor/plan/tipler"
import type { Arac } from "@/motor/veri"
import { ayarOku, kayitliArac } from "@/rota/ayar"
import { motor } from "../cekirdek/depo"
import type { Yer } from "../cekirdek/tipler"
import { yerCoz } from "../cekirdek/yer"
import type { Komut } from "./istek"
import { rotaDisi } from "./komutSuz"
import { menzilBul, planGucu, sarjBul } from "./menzil"

export type Taslak = {
  tur: "rota" | "yolustu"
  /** Bulunan varış yerleri, en uygunu önce. */
  varislar: Yer[]
  /** Başlangıç; null ise bulunulan yer. */
  a: Yer | null
  /** Rota: sırayla uğranacak yerler ve bu plan için söylenen tercihler. */
  ara: Yer[]
  ayar: RotaIstegi["ayar"]
  /** Yol üstü: gösterilecek en uzak istasyon, km; null varışa kadar. */
  menzil: number | null
  /** Menzilin nereden geldiği. */
  menzilNotu: string
  kosul: Kosul
  plan: Tur
  yapilamayan: string[]
  /** Rotada durulmayacak istasyonlar (istenmeyen ağ, yetersiz güç). */
  haric: string[]
  komut: Komut
}

const KAYITLI = new Set(["Ev", "İşyeri"])
export const bulunamadi = (ad: string) =>
  KAYITLI.has(ad)
    ? `${ad} kayıtlı değil. Haritada yerine basılı tutup kaydet ya da adresi söyle.`
    : `“${ad}” bulunamadı. Yeri il ya da ilçesiyle birlikte yaz.`

/** İstasyona varış şarjının üst sınırı, söylenen alt sınırın en az bu kadar üstündedir, %. */
const SI_PAYI = 15

export const maske = (l: string[]) => l.reduce((m, ad) => m | (cevreBit(ad) ?? 0), 0)

export async function aracAl() {
  if (!motor.K.profil.araclar.length) return null
  const j = (await jsonAl("/araclar.json")) as { araclar?: Arac[] } | null
  return kayitliArac({ motor: motor.K, araclar: j?.araclar ?? [] })
}

/** Yerler: varış zorunlu, başlangıç ve uğranacaklar söylendiyse. Bulunamazsa gösterilecek hata. */
async function yerleriBul(i: Komut, varis?: Yer) {
  const adlar = [i.varis ?? "", i.baslangic, ...i.ara]
  const l = await Promise.all(adlar.map(ad => (ad === null ? null : yerCoz(ad))))
  if (varis) l[0] = [varis]
  const yok = l.findIndex(x => x?.length === 0)
  if (yok >= 0) return bulunamadi(adlar[yok] ?? "")
  const [varislar, bas, ...ara] = l
  return { varislar: varislar ?? [], a: bas?.[0] ?? null, ara: ara.flatMap(x => x?.[0] ?? []) }
}

/** Söylenen tercihler; söylenmeyen alan yazılmaz. */
export function planAyari(i: Komut, arac: Arac | null, ay: Ayar): RotaIstegi["ayar"] {
  const guc = planGucu(i, ay)
  const { varisSarj: sv, sapmaKm: sap, istasyonSarj: si, hiz: hz } = i
  return {
    s0: sarjBul(i, arac, ay),
    ...(sv !== null && { sv }),
    ...(guc !== undefined && { guc }),
    ...(sap !== null && { sap, kesin: true }),
    ...(si !== null && { si, sx: Math.max(ay.sx, si + SI_PAYI) }),
    ...(hz !== null && { hz }),
  }
}

const kosulu = (i: Komut, ara: Yer[]): Kosul => ({
  bir: maske(i.birDurakta),
  her: maske(i.herDurakta),
  yer: ara[i.ara.indexOf(i.molaYeri ?? "")],
  ...(i.molaSaat !== null && { saat: i.molaSaat }),
})

/** Çalıştırılmaya hazır taslak ya da kullanıcıya gösterilecek hata. */
export async function taslakKur(i: Komut, varis?: Yer): Promise<Taslak | string> {
  const yer = await yerleriBul(i, varis)
  if (typeof yer === "string") return yer
  const arac = await aracAl()
  const ay = ayarOku()
  const m = menzilBul(i, arac, ay)
  const kosul = kosulu(i, yer.ara)
  const yolustu = i.niyet === "SEARCH_ALONG_ROUTE" && !kosul.bir
  return {
    // Yol üstü durak seçmez: yolda bir mola istendiyse rota planlanır
    tur: yolustu ? "yolustu" : "rota",
    ...yer,
    ayar: planAyari(i, arac, ay),
    menzil: m.km,
    menzilNotu: m.not,
    kosul,
    plan: i.tercih ?? "ucuz",
    yapilamayan:
      !yolustu && i.akim?.join() === "ac" ? [...i.yapilamayan, "yalnızca AC istasyonlarda durmak"] : i.yapilamayan,
    haric: yolustu ? [] : rotaDisi(i),
    komut: i,
  }
}
