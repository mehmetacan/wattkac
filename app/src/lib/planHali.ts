// Rota planı ekranının asistana açtığı hâl ve işlemler: komutlar ekrandaki düğmelerle aynı işlevleri çağırır.
import type { Kosul } from "@/lib/rotaIstegi"
import type { Ayar, Durum, Plan, Tur, Yol } from "@/motor/plan/tipler"
import type { Fiyat, Istasyon, Yer } from "@/motor/veri"
import type { Motor } from "@/motor/kampanya"

export type PlanHali = {
  st: Istasyon[]
  fiyat: (s: Istasyon) => Fiyat | null
  K: Motor
  D: Durum
  plan: Plan | null
  tur: Tur
  ay: Ayar
  kosul: Kosul
  /** Açık durağın sırası; yoksa -1. */
  acik: number
  /** Yol takip ediliyorsa baştan kaç metre ilerlendi; değilse null. */
  ilk: number | null
  /** Yalnızca kendi ağları seçiliyse istasyon süzgeci. */
  suz: ((s: Istasyon) => boolean) | null
  /** Başka bir yol bu planın tercihleriyle; ekrandaki plan değişmez. */
  dene: (y: Yol, k: Kosul) => Durum | null
  /** Planı bu yola taşır; istenmeyen istasyonlar ve yeni yolda kalan duraklar korunur. */
  yolKoy: (y: Yol) => void
  /** Uğranacak yerler (form). */
  araKoy: (l: Yer[]) => void
  degistir: (eski: string, yeni: string) => void
  cikar: (id: string) => void
  durakEkle: (id: string) => void
  durakAc: (i: number) => void
  /** birak: önceki koşuldan kalan, artık istenmeyen dışlamalar. */
  haric: (l: string[], birak: string[]) => void
  turSec: (t: Tur) => void
  /** Yalnızca bu plan için; kayıtlı tercih değişmez. */
  ayar: (p: Partial<Ayar>) => void
  kosulSec: (f: (k: Kosul) => Kosul) => void
  /** Boş metin: kalan yol yeniden planlandı; değilse nedeni. */
  yoldayim: (sarj: number) => Promise<string>
  /** Değişiklikten önceki plan saklanır; geri: ona dönülür, yoksa false. */
  sakla: () => void
  geri: () => boolean
  not: (yazi: string) => void
}
