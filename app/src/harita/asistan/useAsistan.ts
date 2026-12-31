// Asistan penceresinin hâli: yazılan cümle, süren iş ve konuşma.
import { useEffect, useRef, useState } from "react"
import { fazIsi } from "@/lib/asistanAc"
import { an } from "@/lib/olay"
import type { PlanHali } from "@/lib/planHali"
import { cevapla } from "./cevapla"
import { bekleyeniSil, canliMi, ekranKur, mesajEkle, mesajYaz, oncekiSozler, useSohbet } from "./sohbet"
import type { Taslak } from "./taslak"

export const EN_COK = 400

/** Yanıt geldiğinde pencere ve plan hâlâ soruldukları gibi mi. */
function useGecerlilik(plan?: PlanHali) {
  /** Pencere kapanınca artar: geç gelen yanıt haritayı değiştirmez. */
  const tur = useRef(0)
  /** Güncel plan örneği: asenkron sorgu sürerken rota/plan değişirse geç gelen yanıt eski plana yazılmaz. */
  const planRef = useRef(plan)
  useEffect(() => {
    planRef.current = plan
  }, [plan])
  const gecerliKur = () => {
    const t = tur.current
    const basPlan = plan?.plan
    const basYol = plan?.D.y
    return () => t === tur.current && (!plan || (planRef.current?.D.y === basYol && planRef.current?.plan === basPlan))
  }
  /** Pencere kapandı ya da istekten vazgeçildi mi (planın değişmesi bundan ayrıdır). */
  const vazgecildiKur = () => {
    const t = tur.current
    return () => t !== tur.current
  }
  const iptal = () => {
    tur.current++
  }
  return { gecerliKur, vazgecildiKur, iptal }
}

/** Süren iş: cümle anlaşılıyor ("anla") ya da komut çalışıyor ("yap"). Vazgeçilen işin geç gelen bildirimi yok sayılır. */
function useAsama() {
  const [asama, setAsama] = useState<"anla" | "yap" | null>(null)
  const no = useRef(0)
  const faz = useRef<ReturnType<typeof fazIsi>>(undefined)
  const basla = () => {
    const is = ++no.current
    const yaz = (a: typeof asama) => is === no.current && setAsama(a)
    yaz("anla")
    const fazBitti = fazIsi()
    faz.current = fazBitti
    const bitti = (sonucVar: boolean) => {
      yaz(null)
      fazBitti(sonucVar)
    }
    return { anlasildi: () => void yaz("yap"), bitti }
  }
  const birak = () => {
    no.current++
    faz.current?.(false)
    setAsama(null)
  }
  return { asama, basla, birak }
}

/** Harita dışındaki bölümde cümlenin bırakıldığı yer. */
export type Devret = (metin: string) => void

type Cevap = Awaited<ReturnType<typeof cevapla>>
/** Yanıtın konuşmaya yazılacak bölümü. */
function kayit({ r, soru, secenek }: Cevap) {
  if (typeof r === "string") return { hata: r, soru: !!soru, secenek }
  return { r: "tur" in r ? { yazi: "Bu ada birden çok yer uyuyor, hangisine gideceğini sordum." } : r }
}

export function useAsistan(kapat: () => void, plan?: PlanHali, devret?: Devret) {
  const l = useSohbet()
  const [metin, setMetin] = useState("")
  /** Gönderilmeyen cümlenin uyarısı. */
  const [uyari, setUyari] = useState("")
  const { asama, basla, birak: isiBirak } = useAsama()
  const bek = asama !== null
  const [taslak, setTaslak] = useState<Taslak | null>(null)
  const { gecerliKur, vazgecildiKur, iptal } = useGecerlilik(plan)
  const son = l.at(-1)
  const canli = !!son && !devret && canliMi(son, ekranKur(plan))
  const isle = ({ r, soru }: Cevap, m: string) => {
    // Anlaşılamayan cümle düzeltilsin diye kutuya döner
    if (typeof r === "string") return soru || setMetin(o => o || m)
    if ("tur" in r) return setTaslak(r)
    if (r.kapat) kapat()
  }
  const gonder = async (ham: string) => {
    if (bek) return
    const m = ham.trim()
    const tam = [canli && son.soru && son.tam, m].filter(Boolean).join(" · ").slice(0, EN_COK)
    if (!m || tam.length < 3) return setUyari("Ne istediğini yaz ya da mikrofona basıp söyle.")
    setUyari("")
    setMetin("")
    if (devret) return devret(m)
    an("filtre", "asistan")
    const { anlasildi, bitti } = basla()
    const once = oncekiSozler()
    const no = mesajEkle({ sen: m, tam, ekran: ekranKur(plan) })
    const vazgecildi = vazgecildiKur()
    const c = await cevapla({ metin: tam, once, gecerli: gecerliKur(), plan, anlasildi })
    bitti(typeof c.r !== "string")
    if (vazgecildi()) return
    mesajYaz(no, kayit(c))
    isle(c, m)
  }
  /** Söylenen cümle hemen gönderilir. */
  const soyle = (m: string) => {
    if (m) void gonder(m)
  }
  /** Süren işten vazgeçilir; geç gelen yanıt haritayı değiştirmez, cümle kutuya döner. */
  const vazgec = () => {
    iptal()
    isiBirak()
    if (bek && son) setMetin(o => o || son.sen)
    bekleyeniSil()
  }
  /** Pencere kapanınca konuşma kalır. */
  const birak = () => {
    vazgec()
    setTaslak(null)
    setUyari("")
  }
  return { l, canli, metin, setMetin, uyari, bek, asama, taslak, gonder, soyle, vazgec, birak }
}
export type Hal = ReturnType<typeof useAsistan>
