// Rota planı ekranının asistana açtığı hâl ve işlemler: komutlar ekrandaki düğmelerle aynı işlevleri çağırır.
import type { Kosul } from "@/lib/rotaIstegi"
import type { Ayar, Durum, Plan, Tur } from "@/motor/plan/tipler"
import type { Istasyon } from "@/motor/veri"
import type { Motor } from "@/motor/kampanya"

export type PlanHali = {
  st: Istasyon[]
  K: Motor
  D: Durum
  plan: Plan | null
  tur: Tur
  ay: Ayar
  kosul: Kosul
  /** Açık durağın sırası; yoksa -1. */
  acik: number
  degistir: (eski: string, yeni: string) => void
  cikar: (id: string) => void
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
