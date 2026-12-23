// Asistan penceresi: cümle yazılır ya da söylenir, anlaşılanlar gösterilir, onaylanınca rota ya da yol üstü açılır.
import { useId, useState } from "react"
import { Loader2 } from "lucide-react"
import { U } from "@/components/simge"
import { Button } from "@/components/ui/button"
import { AltPencere } from "@/components/yerli"
import { an } from "@/lib/olay"
import { asistanSor } from "./istek"
import "./asistan.css"
import { useDinle } from "./useDinle"
import { Onay } from "./Onay"
import { taslakKur, type Taslak } from "./taslak"

const ORNEKLER = [
  "Ankara'ya rota planla, yolda Köfteci Yusuf'ta yemek istiyorum",
  "Şu an Ankara'ya gidiyorum, şarjım %10",
  "Bursa'ya gidiyorum, en fazla 50 km gidebilirim",
]
const EN_COK = 400
const ANLAMADIM = "Bunu anlayamadım. Nereye gideceğini ve varsa şarjını söyle; örneklerden birine dokunabilirsin."

/** Cümlenin çalıştırılmaya hazır karşılığı ya da gösterilecek hata. */
async function sor(metin: string) {
  const i = await asistanSor(metin)
  if (typeof i === "string") return i
  if (i.tur === "belirsiz" && !i.varis) return ANLAMADIM
  return taslakKur(i)
}

function useAsistan() {
  const [metin, setMetin] = useState("")
  const [hata, setHata] = useState("")
  const [bek, setBek] = useState(false)
  const [taslak, setTaslak] = useState<Taslak | null>(null)
  const gonder = async (m: string) => {
    if (bek) return
    if (m.trim().length < 3) return setHata("Ne istediğini yaz ya da mikrofona basıp söyle.")
    an("filtre", "asistan")
    setHata("")
    setBek(true)
    const t = await sor(m.trim()).finally(() => setBek(false))
    if (typeof t === "string") setHata(t)
    else setTaslak(t)
  }
  /** Söylenen cümle hemen gönderilir; eksik bir bilgi sorulduysa öncekinin sonuna eklenir. */
  const soyle = (m: string) => {
    if (!m) return
    const yeni = (hata && metin ? `${metin}. ${m}` : m).slice(0, EN_COK)
    setMetin(yeni)
    void gonder(yeni)
  }
  return { metin, setMetin, hata, bek, taslak, setTaslak, gonder, soyle }
}
type Hal = ReturnType<typeof useAsistan>

/** Mikrofon düğmesi: duraksamalarda dinlemeyi sürdürür, yeniden dokununca söylenen gönderilir. Tarayıcı ses tanımayı desteklemiyorsa çizilmez. */
function Mikrofon({ soyle, kapali }: { soyle: (m: string) => void; kapali: boolean }) {
  const ses = useDinle(soyle)
  if (!ses.var) return null
  return (
    <div className="grid justify-items-center gap-1">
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
      <p role="status" className="text-[13px] text-muted-foreground">
        {ses.ileti || "Dokun ve söyle"}
      </p>
    </div>
  )
}

const Ornekler = ({ sec }: { sec: (m: string) => void }) => (
  <ul aria-label="Örnekler" className="grid gap-2">
    {ORNEKLER.map(o => (
      <li key={o}>
        <button
          type="button"
          className="min-h-11 w-full rounded-xl bg-secondary px-3 py-2 text-left text-[13.5px] leading-snug"
          onClick={() => sec(o)}
        >
          “{o}”
        </button>
      </li>
    ))}
  </ul>
)

function Soru({ h, formId }: { h: Hal; formId: string }) {
  const id = useId()
  const gonder = (e: React.FormEvent) => {
    e.preventDefault()
    void h.gonder(h.metin)
  }
  return (
    <form id={formId} className="space-y-4" onSubmit={gonder} noValidate>
      <Mikrofon soyle={h.soyle} kapali={h.bek} />
      <div className="grid gap-1">
        <label htmlFor={id} className="text-[13.5px] font-medium">
          Ne istiyorsun?
        </label>
        <textarea
          id={id}
          className="as-metin"
          rows={2}
          maxLength={EN_COK}
          enterKeyHint="send"
          autoComplete="off"
          aria-describedby={`${id}-h`}
          aria-invalid={!!h.hata}
          placeholder="ör. Ankara'ya gidiyorum, şarjım %40, durduğum yerde restoran olsun"
          value={h.metin}
          onChange={e => h.setMetin(e.target.value)}
          onKeyDown={e => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return
            e.preventDefault()
            e.currentTarget.form?.requestSubmit()
          }}
        />
        <p id={`${id}-h`} role="alert" className="text-sm font-semibold text-warn empty:hidden">
          {h.hata}
        </p>
      </div>
      <Ornekler sec={h.setMetin} />
      <p className="text-xs leading-relaxed text-muted-foreground">
        Yazdığın cümle anlaşılması için Cloudflare'in yapay zekâsına gönderilir; konumun, aracın ve hesabın gönderilmez.
        Cümleye kişisel bilgi yazma. Araç kullanırken yanındaki kişi kullansın.
      </p>
    </form>
  )
}

export default function Asistan({ acik, kapat }: { acik: boolean; kapat: () => void }) {
  const h = useAsistan()
  const formId = useId()
  const bitir = () => {
    kapat()
    h.setTaslak(null)
  }
  const dugme = (
    <Button
      type="submit"
      form={formId}
      size="lg"
      className="h-12 w-full rounded-full text-[15px] font-bold"
      disabled={h.bek}
    >
      {h.bek && <Loader2 className="animate-spin" aria-hidden="true" />}
      {h.bek ? "Anlamaya çalışıyorum…" : "Gönder"}
    </Button>
  )
  return (
    <AltPencere acik={acik} kapat={bitir} baslik="Asistan" alt={h.taslak ? undefined : dugme}>
      {h.taslak ? <Onay t={h.taslak} duzelt={() => h.setTaslak(null)} bitir={bitir} /> : <Soru h={h} formId={formId} />}
    </AltPencere>
  )
}
