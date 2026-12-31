// Yolculuk: açık planın yolda takibi ile son planın saklanması birlikte yürür.
import { takipHesapla } from "@/motor/plan"
import { useSonRota, type Girdi } from "./useSonRota"
import { useTakip } from "./useTakip"

export function useYolculuk(o: Omit<Girdi, "takip">) {
  const { yol, D, plan } = o.P
  const izleme = useTakip(yol, o.ekran.plan)
  const { konum, acik, sec } = izleme
  const hal = D && plan && konum ? takipHesapla(D, plan, konum) : null
  // Varınca yolculuk süren sayılmaz: uygulama sonraki açılışta takibe dönmez
  const son = useSonRota({ ...o, takip: { acik: acik && !hal?.vardi, sec } })
  return { takip: { ...izleme, hal }, son, ilk: konum?.ilk ?? null }
}
