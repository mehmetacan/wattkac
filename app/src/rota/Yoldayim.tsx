// "Yoldayım": bulunduğun yerden, girilen şarjla aynı varışa yeniden planlama. Plan ekranının üstünde yazısız simge.
import { useState } from "react"
import { Loader2 } from "lucide-react"
import { U } from "@/components/simge"
import { Button } from "@/components/ui/button"
import { AltPencere, Aralik, acan } from "@/components/yerli"

const AD = "Yoldayım: kalan yolu yeniden planla"

/** calistir boş metin dönerse başarılıdır; değilse dönen metin hata olarak gösterilir. */
export function Yoldayim({ calistir }: { calistir: (sarj: number) => Promise<string> }) {
  const [acik, setAcik] = useState(false)
  const [sarj, setSarj] = useState(50)
  const [yuk, setYuk] = useState(false)
  const [hata, setHata] = useState("")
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
    <>
      {/* Telefonda üst satıra sığmaz: Tercihler düğmesinin altında durur */}
      <Button
        variant="secondary"
        size="icon"
        className="size-10 shrink-0 rounded-full bg-card shadow-md max-md:absolute max-md:top-full max-md:right-3 max-md:mt-2"
        aria-label={AD}
        title={AD}
        aria-haspopup="dialog"
        onClick={acan(() => setAcik(true))}
      >
        <U id="c-rota" />
      </Button>
      <AltPencere
        acik={acik}
        kapat={() => setAcik(false)}
        baslik="Yoldayım"
        aciklama="Bulunduğun yerden aynı varışa yeniden planlanır; geçtiğin ara duraklar çıkarılır, çıkış saati şimdi olur."
        alt={
          <Button size="lg" className="h-12 w-full rounded-full text-[15px] font-bold" disabled={yuk} onClick={planla}>
            {yuk && <Loader2 className="animate-spin" aria-hidden="true" />}
            {yuk ? "Hesaplanıyor…" : "Kalan yolu planla"}
          </Button>
        }
      >
        <div className="space-y-3">
          <Aralik ad="Şu anki şarjım" deger={sarj} degis={setSarj} min={5} max={100} adim={1} />
          <p role="alert" className="text-sm font-semibold text-warn empty:hidden">
            {hata}
          </p>
        </div>
      </AltPencere>
    </>
  )
}
