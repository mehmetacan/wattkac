// Motorun bütün hesaplarda kullandığı, veri dosyalarından bir kez kurulan bağlam.
import { trSira } from "@/lib/metin"
import { agDesenleri } from "./eslestirme"
import { agAdlari, tarifeDizini, type TarifeBul } from "./fiyat"
import { ALL, kampanyalariDuzlestir, tumBankalar } from "./kural"
import type { Kamp, KampanyaDosyasi, Profil, Tarife, TarifeDosyasi, Uygulama, UygulamaDosyasi } from "./tipler"

type Kurum = { id: string; name: string }

export type VeriBaglami = {
  veri: KampanyaDosyasi
  kampanyalar: Kamp[]
  tarifeler: Record<string, Tarife>
  tarifeBul: TarifeBul
  /** uygulamalar.json: her uygulamanın şarj başlatabildiği ağlar. */
  uygulamalar: Uygulama[]
  /** Kendi kampanyası olan şarj ağlarının adları. */
  kampanyaAglari: string[]
  /** Profilde seçilebilen bütün bankalar (kampanyası olmayanlar da). */
  bankalar: Kurum[]
  /** Kampanyası olan uygulamalar. */
  uygulamaKurumlari: Kurum[]
  /** Ağın farklı yazımlarını tek ada çevirir; kampanyaların "st" adları da bu addadır. */
  agAdi: (ad: string) => string
  /** Ağda (yazımı fark etmez) geçerli kampanyalar; her yerde geçerli olanlar hariç. */
  agKampanyalari: (ad: string) => Kamp[]
  desenler: ReturnType<typeof agDesenleri>
}
export type Baglam = VeriBaglami & { profil: Profil }

const kurumlar = (l: { id: string; name: string }[] = []) =>
  l.map(b => ({ id: b.id, name: b.name })).toSorted((a, b) => trSira(a.name, b.name))

const BOS: Kamp[] = []
function agaGore(kampanyalar: Kamp[], agAdi: (ad: string) => string) {
  const sonuc = new Map<string, Kamp[]>()
  for (const c of kampanyalar) for (const s of c.st) if (s !== ALL) sonuc.set(s, [...(sonuc.get(s) ?? BOS), c])
  return (ad: string) => sonuc.get(agAdi(ad)) ?? BOS
}

export function veriBaglami(
  kamp: KampanyaDosyasi | null,
  tar: TarifeDosyasi | null,
  uyg: UygulamaDosyasi | null,
): VeriBaglami {
  const veri = kamp || { bankalar: [], istasyonlar: [], uygulamalar: [] }
  const kampanyalar = kampanyalariDuzlestir(veri)
  const tarifeler = tar?.aglar || {}
  const kampanyaAglari = (veri.istasyonlar || []).map(s => s.name)
  // Desenler kampanyadaki yazımla kurulur (istasyon işçisiyle aynı); adlar ondan sonra tekleştirilir
  const desenler = agDesenleri(kampanyaAglari, kampanyalar)
  const agAdi = agAdlari(tarifeler)
  for (const c of kampanyalar) c.st = [...new Set(c.st.map(agAdi))]
  return {
    veri,
    kampanyalar,
    tarifeler,
    tarifeBul: tarifeDizini(tarifeler),
    uygulamalar: uyg?.uygulamalar || [],
    kampanyaAglari,
    bankalar: kurumlar(tumBankalar(veri)),
    uygulamaKurumlari: kurumlar(veri.uygulamalar),
    agAdi,
    agKampanyalari: agaGore(kampanyalar, agAdi),
    desenler,
  }
}
