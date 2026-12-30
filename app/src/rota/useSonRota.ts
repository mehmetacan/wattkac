// Son planın saklanması ve kaldığı yerden açılması: yol, tercihler, koşullar ve seçilen duraklar bu cihazda durur.
import { useEffect, useEffectEvent, useRef, useState } from "react"
import { birikimliUzunluk } from "@/lib/konum"
import { rotaIstegiOku } from "@/lib/rotaIstegi"
import { sonRotaOku, sonRotaSil, sonRotaYaz, surenYolculuk, type SakliYol, type SonRota } from "@/lib/sonRota"
import { yolIstasyonlari, type Ayar, type Yol } from "@/motor/plan"
import type { Kosul } from "@/lib/rotaIstegi"
import type { Arac, Veri } from "@/motor/veri"
import { aracBul } from "./ayar"
import { baglantidakiVaris } from "./konum"
import type { Guzergah } from "./RotaFormu"
import type { usePlan } from "./usePlan"

const YAZ_MS = 400

/** İstasyon eşlemesi ve uzunluklar saklanmaz; açılırken güncel veriyle yeniden kurulur. */
const sakliYol = ({ p, km, dk, t, nok, ara, pr, alt, ai }: Yol): SakliYol => ({ p, km, dk, t, nok, ara, pr, alt, ai })
function yolAc(y: SakliYol, veri: Veri): Yol {
  const kum = birikimliUzunluk(y.p)
  return { ...y, kum, m: yolIstasyonlari(y.p, kum, veri.st), L: kum[kum.length - 1] }
}

export type Girdi = {
  veri: Veri | null
  arac: Arac | null
  aracSec: (a: Arac) => void
  P: ReturnType<typeof usePlan>
  g: Guzergah
  ay: Ayar
  gecici: (p: Partial<Ayar>) => void
  kosul: Kosul
  kosulSec: (k: Kosul) => void
  /** Plan ekranı. */
  ekran: { plan: boolean; ac: () => void }
  takip: { acik: boolean; sec: (a: boolean) => void }
}

/** Plan ekranda ve durulmuşken her değişiklikte saklanır. */
function useSakla({ arac, P, g, ay, kosul, ekran, takip }: Girdi) {
  const { yol, plan, sapBek, secim, tur } = P
  const { a } = g
  const yolda = takip.acik
  useEffect(() => {
    if (!ekran.plan || !yol || !plan || !arac || sapBek) return
    const t = setTimeout(() => {
      const duraklar = { zorla: [...secim.zorla], haric: [...secim.haric] }
      sonRotaYaz({ takip: yolda, arac: arac.id, a, ay, tur, kosul, ...duraklar, yol: sakliYol(yol) })
    }, YAZ_MS)
    return () => clearTimeout(t)
  }, [ekran.plan, yol, plan, sapBek, arac, secim, tur, a, ay, kosul, yolda])
}

/** Sayfa haritadan bir varışla ya da asistandan bir istekle açılmadıysa saklı plan önerilir. */
const ilkKayit = () => (rotaIstegiOku() || baglantidakiVaris() ? null : sonRotaOku())

export function useSonRota(o: Girdi) {
  const { veri, arac, aracSec, P, g, gecici, kosulSec, ekran, takip } = o
  const [kayit, setKayit] = useState(ilkKayit)
  useSakla(o)
  const ac = (r: SonRota) => {
    if (!veri) return
    const { nok } = r.yol
    const x = aracBul(veri, r.arac) ?? arac
    if (!x) return
    aracSec(x)
    g.setA(r.a)
    g.setB(nok[nok.length - 1])
    g.ara.koy(nok.slice(1, -1))
    // Yola çıkılmadıysa geçmişte kalan çıkış saati şimdi olur; süren yolculukta saatler korunur
    gecici({ ...r.ay, t0: r.takip ? r.ay.t0 : Math.max(r.ay.t0, Date.now()) })
    kosulSec(r.kosul)
    P.eylem.turSec(r.tur)
    P.eylem.yolKoy(yolAc(r.yol, veri))
    P.eylem.secimKoy({ zorla: new Set(r.zorla), haric: new Set(r.haric) })
    takip.sec(r.takip)
    setKayit(null)
    ekran.ac()
  }
  // Takip açıkken uygulamadan çıkıldıysa dokunmadan kaldığı yerden sürer
  const suren = useRef(kayit !== null && surenYolculuk() !== null)
  const surdur = useEffectEvent(() => {
    if (kayit) ac(kayit)
  })
  useEffect(() => {
    if (!veri || !suren.current) return
    suren.current = false
    surdur()
  }, [veri])
  return {
    hazir: veri !== null,
    kayit: ekran.plan ? null : kayit,
    devam: () => {
      if (kayit) ac({ ...kayit, takip: false })
    },
    sil: () => {
      sonRotaSil()
      setKayit(null)
    },
  }
}
