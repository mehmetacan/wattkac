// Motorun bütün hesaplarda kullandığı, veri dosyalarından bir kez kurulan bağlam.
import { trSira } from "@/lib/metin"
import { agDesenleri } from "./eslestirme"
import { tarifeDizini, type TarifeBul } from "./fiyat"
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
  /** Ağ adı → o ağda geçerli kampanyalar (her yerde geçerli olanlar hariç). */
  agKampanyalari: Record<string, Kamp[]>
  desenler: ReturnType<typeof agDesenleri>
}
export type Baglam = VeriBaglami & { profil: Profil }

const kurumlar = (l: { id: string; name: string }[] = []) =>
  l.map(b => ({ id: b.id, name: b.name })).toSorted((a, b) => trSira(a.name, b.name))

function agaGore(kampanyalar: Kamp[]) {
  const sonuc: Record<string, Kamp[]> = {}
  for (const c of kampanyalar) for (const s of c.st) if (s !== ALL) (sonuc[s] ??= []).push(c)
  return sonuc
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
  return {
    veri,
    kampanyalar,
    tarifeler,
    tarifeBul: tarifeDizini(tarifeler),
    uygulamalar: uyg?.uygulamalar || [],
    kampanyaAglari,
    bankalar: kurumlar(tumBankalar(veri)),
    uygulamaKurumlari: kurumlar(veri.uygulamalar),
    agKampanyalari: agaGore(kampanyalar),
    desenler: agDesenleri(kampanyaAglari, kampanyalar),
  }
}
