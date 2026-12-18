// "Yoldayım": bulunduğun yerden, girilen şarjla aynı varışa yeniden planlama.
import { useId, useState } from "react"
import { Loader2, LocateFixed } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Aralik } from "@/components/yerli"

/** calistir boş metin dönerse başarılıdır; değilse dönen metin hata olarak gösterilir. */
export function Yoldayim({ calistir }: { calistir: (sarj: number) => Promise<string> }) {
  const [acik, setAcik] = useState(false)
  const [sarj, setSarj] = useState(50)
  const [yuk, setYuk] = useState(false)
  const [hata, setHata] = useState("")
  const id = useId()
  const planla = async () => {
    setYuk(true)
    setHata("")
    try {
      const h = await calistir(sarj)
      setHata(h)
      if (!h) setAcik(false)
    } finally {
      setYuk(false)
    }
  }
  return (
    <div className="pb-3">
      <Button
        variant="outline"
        size="lg"
        className="h-11 w-full rounded-full"
        aria-expanded={acik}
        aria-controls={id}
        onClick={() => setAcik(!acik)}
      >
        <LocateFixed aria-hidden="true" />
        Yoldayım: kalan yolu yeniden planla
      </Button>
      <div id={id} hidden={!acik} className="mt-3 space-y-3 rounded-2xl bg-secondary p-3">
        <Aralik ad="Şu anki şarjım" deger={sarj} degis={setSarj} min={5} max={100} adim={1} />
        <p className="text-xs text-muted-foreground">
          Bulunduğun yerden aynı varışa yeniden planlanır; geçtiğin ara duraklar çıkarılır, çıkış saati şimdi olur.
        </p>
        <p role="alert" className="text-sm font-semibold text-warn empty:hidden">
          {hata}
        </p>
        <Button className="h-11 w-full rounded-full font-bold" disabled={yuk} onClick={planla}>
          {yuk && <Loader2 className="animate-spin" aria-hidden="true" />}
          {yuk ? "Hesaplanıyor…" : "Kalan yolu planla"}
        </Button>
      </div>
    </div>
  )
}
