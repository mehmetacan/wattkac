// Asistan penceresi: cümle yazılır ya da söylenir ve yapılır; sonuç haritada, rota planında ya da Google Haritalar'da açılır.
import { useEffect, useEffectEvent, useId } from "react"
import { U } from "@/components/simge"
import { AltPencere } from "@/components/yerli"
import { ASISTAN_AD, asistanCumlesi } from "@/lib/asistanAc"
import type { PlanHali } from "@/lib/planHali"
import { useHesap } from "@/profil/hesapDeposu"
import "./asistan.css"
import { useDinle } from "./useDinle"
import { Asama } from "./Asama"
import { Ileti, Konusma } from "./Konusma"
import { Onay } from "./Onay"
import { Karsilama } from "./Faz"
import { GirisGerekli } from "./GirisGerekli"
import { cevapli } from "./sohbet"
import { EN_COK, useAsistan, type Devret, type Hal } from "./useAsistan"

/** Mikrofon düğmesi: duraksamalarda dinlemeyi sürdürür, yeniden dokununca söylenen gönderilir. Tarayıcı ses tanımayı desteklemiyorsa çizilmez. */
function Mikrofon({ soyle, kapali }: { soyle: (m: string) => void; kapali: boolean }) {
  const ses = useDinle(soyle)
  if (!ses.var) return null
  return (
    <div className="as-ses">
      <button
        type="button"
        className="as-mik"
        aria-label={ses.dinliyor ? "Bitir ve gönder" : "Sesle söyle"}
        aria-pressed={ses.dinliyor}
        disabled={kapali}
        onClick={ses.bas}
      >
        <U id="s-mik" />
      </button>
      <p role="status" className="text-center text-[15px] font-semibold">
        {ses.ileti || "Dokun ve söyle"}
      </p>
    </div>
  )
}

function Soru({ h, kapat, plan }: { h: Hal; kapat: () => void; plan: boolean }) {
  const id = useId()
  const gonder = (e: React.FormEvent) => {
    e.preventDefault()
    void h.gonder(h.metin)
  }
  /** Henüz yanıt verilmedi: karşılama görünür. */
  const bos = !h.l.some(cevapli)
  return (
    <form className="as-form" data-sohbet={!bos || undefined} onSubmit={gonder} noValidate>
      {bos ? <Karsilama plan={plan} bek={h.bek} soyle={h.soyle} /> : <Konusma h={h} kapat={kapat} />}
      {h.asama ? <Asama ne={h.asama} vazgec={h.vazgec} /> : <Mikrofon soyle={h.soyle} kapali={h.bek} />}
      <Ileti id={`${id}-h`} hata={h.uyari} />
      <div className="as-kutu">
        <textarea
          id={id}
          className="as-metin"
          rows={1}
          maxLength={EN_COK}
          enterKeyHint="send"
          autoComplete="off"
          aria-label="Ne istiyorsun?"
          aria-describedby={`${id}-h`}
          aria-invalid={!!h.uyari}
          placeholder={`ör. ${plan ? "İkinci durağı değiştir" : "Kartıma uygun istasyon"}`}
          value={h.metin}
          onChange={e => h.setMetin(e.target.value)}
          onKeyDown={e => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return
            e.preventDefault()
            e.currentTarget.form?.requestSubmit()
          }}
        />
        <button
          type="submit"
          className="as-gonder"
          aria-label={h.bek ? "Anlamaya çalışıyorum…" : "Gönder"}
          disabled={h.bek}
        >
          {h.bek ? <U id="c-bekle" className="animate-spin" /> : <U id="c-gonder" />}
        </button>
      </div>
    </form>
  )
}

type IcerikOz = { h: Hal; uye: boolean; plan?: PlanHali; bitir: () => void }
function Icerik({ h, uye, plan, bitir }: IcerikOz) {
  if (!uye) return <GirisGerekli plan={plan} />
  return h.taslak ? <Onay t={h.taslak} bitir={bitir} /> : <Soru h={h} kapat={bitir} plan={!!plan} />
}

const BILGI =
  "Cümlen sunucumuzda anlaşılır, gerekirse Cloudflare'in yapay zekâsına gönderilir; bağlam için önceki en çok 5 cümlen de gönderilir. Konumun ve aracın gönderilmez; hesabına yalnızca ne kadar kullandığın yazılır, ne söylediğin yazılmaz. Cümleye kişisel bilgi yazma. Araç kullanırken yanındaki kişi kullansın."

type Oz = {
  acik: boolean
  kapat: () => void
  plan?: PlanHali
  /** Harita dışındaki bölümde (Kampanyalar): cümle burada çalışmaz, haritadaki pencereye bırakılır. */
  devret?: Devret
}

export default function Asistan({ acik, kapat, plan, devret }: Oz) {
  const h = useAsistan(kapat, plan, devret)
  const uye = !!useHesap().jeton
  const bekleyen = useEffectEvent(() => {
    const m = asistanCumlesi()
    if (m) h.soyle(m)
  })
  // Plan ekranından haritaya bırakılan cümle, pencere haritada açılınca çalışır
  useEffect(() => {
    if (!acik || plan || devret) return
    const t = setTimeout(bekleyen)
    return () => clearTimeout(t)
  }, [acik, plan, devret])
  const bitir = () => {
    kapat()
    h.birak()
  }
  // Yeni söz ve yanıtı görünür kalır; pencere yeniden açılınca konuşmanın sonuna gelinir
  const son = h.l.at(-1)
  const sonHal = son && `${son.no} ${cevapli(son)}`
  useEffect(() => {
    if (!acik || !sonHal) return
    const git = () => document.querySelector("dialog[open] .as-son")?.scrollIntoView({ block: "start" })
    git()
    // Klavye açılınca pencere kısalır
    addEventListener("resize", git)
    return () => removeEventListener("resize", git)
  }, [acik, sonHal])
  return (
    <AltPencere acik={acik} kapat={bitir} baslik={`${ASISTAN_AD}, şarj asistanın`} bilgi={BILGI} cekilir>
      <Icerik {...{ h, uye, plan, bitir }} />
    </AltPencere>
  )
}
